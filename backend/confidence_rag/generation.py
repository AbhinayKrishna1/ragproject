"""Grounded answer generation with a hosted LLM (OpenAI-compatible API).

The generator only sees the retrieved passages, must cite them as [n], and is
told to reply with a fixed sentinel when the passages do not answer the
question. Its output is *unverified*: claim-level checking is a later stage.
"""

import os
import re
import ssl
import threading
import time
from collections.abc import Callable, Sequence
from pathlib import Path
from dataclasses import dataclass, field
from typing import Any, Protocol

import httpx

try:
    import truststore

    # Use the OS trust store so corporate TLS-inspection proxies (and macOS python.org builds
    # that ship without CA certificates) work.
    TLS_VERIFY: ssl.SSLContext | bool = truststore.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
except ImportError:
    try:
        import certifi

        TLS_VERIFY = ssl.create_default_context(cafile=certifi.where())
    except ImportError:
        TLS_VERIFY = True

INSUFFICIENT = "INSUFFICIENT_EVIDENCE"
PROMPT_VERSION = "answer-v1"
LLM_ONLY_PROMPT_VERSION = "llm-only-v1"
CITATION = re.compile(r"\[(\d+)\]")

SYSTEM_PROMPT = f"""You answer questions using ONLY the numbered evidence passages provided.
Rules:
- Use only facts stated in the passages. Do not use outside knowledge.
- After every sentence, cite the passage numbers that support it, like [1] or [2][3].
- Be concise: at most 5 sentences.
- If the passages do not contain the answer, reply with exactly: {INSUFFICIENT}"""

LLM_ONLY_SYSTEM_PROMPT = """Answer the question concisely from your own knowledge in at most 5 sentences."""


class GenerationError(Exception):
    pass


@dataclass
class Answer:
    status: str  # generated | insufficient_evidence | unavailable | disabled
    model: str | None = None
    text: str = ""
    citations: list[int] = field(default_factory=list)
    error: str | None = None

    def to_dict(self) -> dict[str, Any]:
        return {
            "status": self.status,
            "model": self.model,
            "text": self.text,
            "citations": self.citations,
            "error": self.error,
        }


class Generator(Protocol):
    model: str

    def status(self) -> dict[str, Any]: ...

    def complete(self, system: str, prompt: str, max_tokens: int = 2048) -> str: ...


def build_prompt(question: str, evidence: list[dict[str, Any]]) -> str:
    passages = "\n\n".join(
        f"[{index}] ({item['source_name']}, p. {item['page_number']})\n{item['text']}"
        for index, item in enumerate(evidence, start=1)
    )
    return f"Evidence passages:\n\n{passages}\n\nQuestion: {question}\nAnswer:"


def parse_answer(raw: str, evidence_count: int, model: str) -> Answer:
    text = raw.strip()
    if not text or INSUFFICIENT in text:
        return Answer(status="insufficient_evidence", model=model)
    # Keep only citations that point at real passages; drop hallucinated indices.
    cited = sorted({int(number) for number in CITATION.findall(text) if 1 <= int(number) <= evidence_count})
    return Answer(status="generated", model=model, text=text, citations=cited)


def generate_answer(generator: "Generator | None", question: str, evidence: list[dict[str, Any]]) -> Answer:
    if generator is None:
        return Answer(status="disabled")
    if not evidence:
        return Answer(status="insufficient_evidence", model=generator.model)
    try:
        raw = generator.complete(SYSTEM_PROMPT, build_prompt(question, evidence))
    except GenerationError as error:
        return Answer(status="unavailable", model=generator.model, error=str(error))
    return parse_answer(raw, len(evidence), generator.model)


def generate_llm_only(generator: "Generator | None", question: str) -> Answer:
    """Baseline without retrieval (proposal 6.10): no evidence, no citations."""
    if generator is None:
        return Answer(status="disabled")
    try:
        raw = generator.complete(LLM_ONLY_SYSTEM_PROMPT, f"Question: {question}\nAnswer:")
    except GenerationError as error:
        return Answer(status="unavailable", model=generator.model, error=str(error))
    text = raw.strip()
    return Answer(status="generated" if text else "insufficient_evidence", model=generator.model, text=text)


PROVIDERS = {
    "openai": ("https://api.openai.com/v1", "gpt-4o-mini"),
    "gemini": ("https://generativelanguage.googleapis.com/v1beta/openai", "gemini-3.5-flash-lite"),
    "groq": ("https://api.groq.com/openai/v1", "llama-3.1-8b-instant"),
    "openrouter": ("https://openrouter.ai/api/v1", "openai/gpt-4o-mini"),
}

DEFAULT_FALLBACK_MODELS: dict[str, tuple[str, ...]] = {
    "gemini": (
        "gemini-3.5-flash-lite",
        "gemini-3.1-flash-lite",
        "gemini-2.5-flash",
        "gemini-2.5-flash-lite",
        "gemini-2.0-flash",
        "gemini-3.5-flash",
    ),
}

_QUOTA_MARKERS = (
    "exceeded your current quota",
    "billing details",
    "per_day",
    "perday",
    "requests_per_day",
    "limit: 0",
)
_REASONING_MARKERS = ("reasoning_effort", "thinking", "unknown name", "invalid argument")


def _is_quota_exhausted(detail: str) -> bool:
    lowered = detail.lower()
    return any(marker in lowered for marker in _QUOTA_MARKERS)


def _retry_delay(response: httpx.Response, detail: str, attempt: int, max_delay: float) -> float | None:
    if response.status_code == 429 and _is_quota_exhausted(detail):
        return None
    retry_after = response.headers.get("Retry-After")
    if retry_after is not None:
        try:
            delay = float(retry_after)
            if delay >= 0:
                return None if delay > max_delay else max(0.2, delay)
        except ValueError:
            pass
    match = re.search(r"retry in (\d+(?:\.\d+)?)s", detail, re.IGNORECASE)
    if match:
        delay = float(match.group(1))
        return None if delay > max_delay else max(0.2, delay)
    return min(max_delay, 1.0 * (2**attempt))


def _is_unsupported_reasoning_param(response: httpx.Response, detail: str) -> bool:
    if response.status_code != 400:
        return False
    lowered = detail.lower()
    return any(marker in lowered for marker in _REASONING_MARKERS)


class OpenAICompatibleGenerator:
    """Calls any provider that implements the OpenAI chat-completions API."""

    RETRYABLE_STATUS_CODES = frozenset({429, 500, 502, 503, 504})

    def __init__(
        self,
        provider: str,
        api_key: str,
        base_url: str,
        model: str,
        timeout: float = 60.0,
        *,
        fallback_models: Sequence[str] = (),
        max_retries: int = 2,
        max_retry_delay: float = 4.0,
        cooldown_seconds: float = 300.0,
        sleep: Callable[[float], None] = time.sleep,
        clock: Callable[[], float] = time.monotonic,
    ):
        self.provider = provider
        self.api_key = api_key
        self.base_url = base_url.rstrip("/")
        seen: list[str] = []
        for candidate in (model, *fallback_models):
            name = candidate.strip()
            if name and name not in seen:
                seen.append(name)
        self.models = seen or [model]
        self.model = self.models[0]
        self.timeout = timeout
        self.max_retries = max_retries
        self.max_retry_delay = max_retry_delay
        self.cooldown_seconds = cooldown_seconds
        self._sleep = sleep
        self._clock = clock
        self._lock = threading.Lock()
        self._cooldowns: dict[str, float] = {}
        self._no_reasoning_models: set[str] = set()

    def status(self) -> dict[str, Any]:
        return {
            "provider": self.provider,
            "model": self.model,
            "available": bool(self.api_key),
            "fallback_models": [m for m in self.models if m != self.model],
        }

    def _ordered_candidates(self) -> list[str]:
        now = self._clock()
        with self._lock:
            expired = [name for name, until in self._cooldowns.items() if until <= now]
            for name in expired:
                del self._cooldowns[name]
            ready = [m for m in self.models if m not in self._cooldowns]
            cooled = sorted((m for m in self.models if m in self._cooldowns), key=lambda m: self._cooldowns[m])
            return ready + cooled

    def complete(self, system: str, prompt: str, max_tokens: int = 2048) -> str:
        candidates = self._ordered_candidates()
        errors: list[tuple[str, int, str]] = []
        for candidate in candidates:
            with self._lock:
                use_reasoning = self.provider == "gemini" and candidate not in self._no_reasoning_models
            body: dict[str, Any] = {
                "model": candidate,
                "messages": [{"role": "system", "content": system}, {"role": "user", "content": prompt}],
                # Deterministic decoding so experiments are as reproducible as the provider allows.
                "temperature": 0,
                "max_tokens": max_tokens,
            }
            if use_reasoning:
                body["reasoning_effort"] = "low"  # thinking tokens otherwise eat the output budget

            attempt = 0
            retried_reasoning = False
            while attempt <= self.max_retries:
                try:
                    response = httpx.post(
                        f"{self.base_url}/chat/completions",
                        json=body,
                        headers={"Authorization": f"Bearer {self.api_key}"},
                        timeout=self.timeout,
                        verify=TLS_VERIFY,
                    )
                except httpx.TimeoutException as error:
                    if attempt < self.max_retries:
                        self._sleep(min(self.max_retry_delay, 1.0 * (2**attempt)))
                        attempt += 1
                        continue
                    raise GenerationError(f"Could not reach {self.provider} ({type(error).__name__}).") from error
                except httpx.HTTPError as error:
                    raise GenerationError(f"Could not reach {self.provider} ({type(error).__name__}).") from error

                if response.status_code == 200:
                    try:
                        content = response.json()["choices"][0]["message"]["content"] or ""
                    except (ValueError, KeyError, IndexError, TypeError) as error:
                        raise GenerationError(f"Unexpected response from {self.provider}.") from error
                    with self._lock:
                        self._cooldowns.pop(candidate, None)
                        self.model = candidate
                    return content

                detail = _error_detail(response)
                if (
                    self.provider == "gemini"
                    and "reasoning_effort" in body
                    and not retried_reasoning
                    and _is_unsupported_reasoning_param(response, detail)
                ):
                    with self._lock:
                        self._no_reasoning_models.add(candidate)
                    body = {k: v for k, v in body.items() if k != "reasoning_effort"}
                    retried_reasoning = True
                    continue

                if response.status_code in {401, 403}:
                    raise GenerationError(f"{self.provider} returned HTTP {response.status_code}: {detail}")

                if response.status_code == 404 and len(candidates) > 1:
                    with self._lock:
                        self._cooldowns[candidate] = self._clock() + 3600.0
                    errors.append((candidate, 404, detail))
                    break

                if response.status_code not in self.RETRYABLE_STATUS_CODES:
                    if len(candidates) > 1:
                        errors.append((candidate, response.status_code, detail))
                        break
                    raise GenerationError(f"{self.provider} returned HTTP {response.status_code}: {detail}")

                delay = _retry_delay(response, detail, attempt, self.max_retry_delay) if attempt < self.max_retries else None
                if delay is not None and attempt < self.max_retries:
                    self._sleep(delay)
                    attempt += 1
                    continue

                cooldown = (
                    self.cooldown_seconds
                    if response.status_code == 429 and _is_quota_exhausted(detail)
                    else min(60.0, self.cooldown_seconds)
                )
                with self._lock:
                    self._cooldowns[candidate] = self._clock() + cooldown
                errors.append((candidate, response.status_code, detail))
                break

        last_status, last_detail = errors[-1][1], errors[-1][2]
        if len(errors) == 1:
            raise GenerationError(f"{self.provider} returned HTTP {last_status}: {last_detail}")
        tried = ", ".join(m for m, _, _ in errors)
        raise GenerationError(f"{self.provider} returned HTTP {last_status} (tried {tried}): {last_detail}")


def _error_detail(response: httpx.Response) -> str:
    try:
        payload = response.json()
    except ValueError:
        return re.sub(r"\s+", " ", response.text).strip()[:500]
    if isinstance(payload, list) and payload:
        payload = payload[0]
    error = payload.get("error", payload) if isinstance(payload, dict) else payload
    message = error.get("message") if isinstance(error, dict) else error
    return re.sub(r"\s+", " ", str(message)).strip()[:500]


def load_env_file(path: Path) -> None:
    """Minimal .env loader: KEY=VALUE lines; real environment variables win."""
    if not path.is_file():
        return
    for line in path.read_text().splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        os.environ.setdefault(key.strip(), value.strip().strip("\"'"))


def generator_from_env() -> OpenAICompatibleGenerator | None:
    provider = os.environ.get("LLM_PROVIDER", "openai").strip().lower()
    api_key = os.environ.get("LLM_API_KEY", "").strip()
    if provider in {"off", "none", ""} or not api_key:
        return None
    default_url, default_model = PROVIDERS.get(provider, PROVIDERS["openai"])
    raw_fallbacks = os.environ.get("LLM_FALLBACK_MODELS")
    if raw_fallbacks is not None:
        fallbacks: Sequence[str] = [item.strip() for item in raw_fallbacks.split(",") if item.strip()]
    else:
        fallbacks = DEFAULT_FALLBACK_MODELS.get(provider, ())
    return OpenAICompatibleGenerator(
        provider=provider,
        api_key=api_key,
        base_url=os.environ.get("LLM_BASE_URL") or default_url,
        model=os.environ.get("LLM_MODEL") or default_model,
        fallback_models=fallbacks,
    )
