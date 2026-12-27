"""Atomic claim extraction (proposal 6.5).

``llm``: structured LLM output (constrained JSON schema) that splits the draft answer
into independently verifiable propositions.
``sentence``: deterministic sentence-level units. Used when no LLM is available and as
the "no claim extraction" ablation.
"""

import json
import re
from dataclasses import asdict, dataclass, field
from typing import Any

from confidence_rag.generation import CITATION, GenerationError, Generator

CLAIM_PROMPT_VERSION = "claims-v1"
CLAIM_SYSTEM_PROMPT = """You split an answer into atomic factual claims.
Rules:
- Each claim states exactly ONE verifiable fact and must be understandable on its own
  (replace pronouns with the entity they refer to).
- Keep the wording close to the answer. Do not add, infer or correct facts.
- Skip greetings, opinions, hedges, advice and statements about the documents themselves.
- Keep the passage numbers cited for the fact, e.g. [1].
Return ONLY JSON: {"claims": [{"text": "...", "citations": [1]}]}"""

SENTENCE_END = re.compile(r"(?<=[.!?])\s+(?=[A-Z0-9\"'(])")
NON_FACTUAL = re.compile(
    r"^(i hope|hope this|let me know|feel free|please note that the documents?|"
    r"in summary|overall,? the|i (think|believe|feel)|it is (important|worth) (to note|noting))",
    re.IGNORECASE,
)
LEADING_HEDGE = re.compile(
    r"^(according to (the )?(provided )?(documents?|passages?|evidence|sources?)( provided)?,?\s*|"
    r"based on (the )?(provided )?(documents?|passages?|evidence)( provided)?,?\s*)",
    re.IGNORECASE,
)
_STOPWORDS = frozenset({
    "the", "and", "for", "with", "that", "this", "from", "are", "was", "were", "have",
    "has", "had", "will", "would", "can", "could", "should", "may", "might", "must",
    "into", "than", "then", "also", "only", "each", "both", "any", "all", "per",
    "not", "but", "about", "under", "over", "between", "such", "their", "there",
    "which", "when", "where", "who", "how", "more", "most", "other", "some",
})
_TOKEN = re.compile(r"[a-z0-9]+(?:\.[a-z0-9]+)?")


@dataclass
class Claim:
    id: str
    text: str
    citations: list[int] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def _clean(text: str) -> str:
    text = CITATION.sub("", text)
    text = LEADING_HEDGE.sub("", text.strip())
    text = re.sub(r"\s+", " ", text).strip(" -•*")
    text = re.sub(r"\s+([.,;:])", r"\1", text)
    return text[:1].upper() + text[1:] if text else text


def _finalize(raw_claims: list[tuple[str, list[int]]], evidence_count: int) -> list[Claim]:
    claims: list[Claim] = []
    seen: set[str] = set()
    for text, citations in raw_claims:
        text = _clean(text)
        key = re.sub(r"[^a-z0-9]+", " ", text.lower()).strip()
        if len(key.split()) < 3 or key in seen or NON_FACTUAL.match(text):
            continue
        seen.add(key)
        valid = sorted({c for c in citations if 1 <= c <= evidence_count})
        claims.append(Claim(id=f"c{len(claims) + 1}", text=text, citations=valid))
    return claims


def sentence_claims(answer: str, evidence_count: int) -> list[Claim]:
    units = []
    for line in answer.splitlines():
        for sentence in SENTENCE_END.split(line.strip()):
            if sentence.strip():
                units.append((sentence, [int(n) for n in CITATION.findall(sentence)]))
    return _finalize(units, evidence_count)


def _content_tokens(text: str) -> set[str]:
    return {
        tok
        for tok in _TOKEN.findall(text.lower())
        if (any(ch.isdigit() for ch in tok) or len(tok) >= 3) and tok not in _STOPWORDS
    }


def ensure_completeness(answer: str, claims: list[Claim], evidence_count: int) -> list[Claim]:
    """Recover any factual answer sentence omitted by structured LLM claim extraction."""
    covered_keys = {re.sub(r"[^a-z0-9]+", " ", c.text.lower()).strip() for c in claims}
    covered_tokens: set[str] = set()
    for c in claims:
        covered_tokens.update(_content_tokens(c.text))
    completed = list(claims)
    for candidate in sentence_claims(answer, evidence_count):
        key = re.sub(r"[^a-z0-9]+", " ", candidate.text.lower()).strip()
        tokens = _content_tokens(candidate.text)
        if key in covered_keys or not tokens:
            continue
        overlap_ratio = len(tokens & covered_tokens) / len(tokens)
        if overlap_ratio < 0.5:
            completed.append(candidate)
            covered_keys.add(key)
            covered_tokens.update(tokens)
    return [Claim(id=f"c{i}", text=c.text, citations=c.citations) for i, c in enumerate(completed, start=1)]


def parse_claims_json(raw: str, evidence_count: int) -> list[Claim]:
    match = re.search(r"\{.*\}", raw, re.DOTALL)
    if not match:
        raise ValueError("No JSON object in claim extractor output")
    payload = json.loads(match.group(0))
    items = payload.get("claims") if isinstance(payload, dict) else None
    if not isinstance(items, list):
        raise ValueError("Claim extractor output has no 'claims' list")
    units = []
    for item in items:
        if isinstance(item, str):
            units.append((item, [int(n) for n in CITATION.findall(item)]))
        elif isinstance(item, dict) and isinstance(item.get("text"), str):
            citations = item.get("citations") or []
            units.append((item["text"], [int(c) for c in citations if isinstance(c, int | float | str) and str(c).isdigit()]))
    return _finalize(units, evidence_count)


def extract_claims(
    answer: str, evidence_count: int, generator: Generator | None, method: str = "llm"
) -> tuple[list[Claim], str]:
    """Returns the claims and the method actually used (llm, sentence, or sentence-fallback)."""
    if method == "llm" and generator is not None:
        try:
            raw = generator.complete(CLAIM_SYSTEM_PROMPT, f"Answer:\n{answer}\n\nJSON:", max_tokens=2048)
            claims = parse_claims_json(raw, evidence_count)
            if claims:
                return ensure_completeness(answer, claims, evidence_count), "llm"
        except (GenerationError, ValueError):
            pass
        return sentence_claims(answer, evidence_count), "sentence-fallback"
    return sentence_claims(answer, evidence_count), "sentence"
