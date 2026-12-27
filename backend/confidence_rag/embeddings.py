"""Sentence embeddings for semantic retrieval (proposal 6.3).

Two interchangeable back-ends:
- ``local``: any sentence-transformers model folder on disk, run with transformers.
- ``api``: an OpenAI-compatible ``/embeddings`` endpoint (OpenAI, Gemini, ...).
"""

import json
import math
import os
import threading
from pathlib import Path
from typing import Any, Protocol

import httpx

from confidence_rag.generation import TLS_VERIFY


class EmbeddingError(Exception):
    pass


class Embedder(Protocol):
    name: str

    def embed(self, texts: list[str]) -> list[list[float]]: ...


def _normalize(vector: list[float]) -> list[float]:
    norm = math.sqrt(sum(value * value for value in vector)) or 1.0
    return [value / norm for value in vector]


def select_torch_device() -> str:
    """Pick cuda, mps, or cpu (overridable via TORCH_DEVICE)."""
    override = os.environ.get("TORCH_DEVICE", "").strip().lower()
    if override:
        return override
    import torch

    if torch.cuda.is_available():
        return "cuda"
    mps = getattr(torch.backends, "mps", None)
    if mps is not None and mps.is_available():
        return "mps"
    return "cpu"


class LocalTransformerEmbedder:
    """Loads a sentence-transformers style folder (e.g. all-MiniLM-L6-v2) from disk."""

    def __init__(self, model_path: Path, batch_size: int = 32) -> None:
        self.model_path = Path(model_path).expanduser()
        self.name = f"local:{self.model_path.name}"
        self.batch_size = batch_size
        self._lock = threading.Lock()
        self._model: Any = None
        self._tokenizer: Any = None
        self._pooling = "mean"
        self._device: str = "cpu"

    def _load(self) -> None:
        if self._model is not None:
            return
        if not (self.model_path / "config.json").is_file():
            raise EmbeddingError(f"No model found at {self.model_path}")
        try:
            from transformers import AutoModel, AutoTokenizer
        except ImportError as error:
            raise EmbeddingError("transformers is not installed") from error
        pooling_config = self.model_path / "1_Pooling" / "config.json"
        if pooling_config.is_file():
            config = json.loads(pooling_config.read_text())
            if config.get("pooling_mode_cls_token"):
                self._pooling = "cls"
        self._device = select_torch_device()
        self._tokenizer = AutoTokenizer.from_pretrained(self.model_path)
        self._model = AutoModel.from_pretrained(self.model_path).to(self._device).eval()

    def embed(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        import torch

        with self._lock:
            self._load()
            vectors: list[list[float]] = []
            for start in range(0, len(texts), self.batch_size):
                batch = self._tokenizer(
                    texts[start : start + self.batch_size],
                    padding=True,
                    truncation=True,
                    max_length=512,
                    return_tensors="pt",
                )
                batch = {k: v.to(self._device) for k, v in batch.items()}
                with torch.no_grad():
                    hidden = self._model(**batch).last_hidden_state
                if self._pooling == "cls":
                    pooled = hidden[:, 0]
                else:
                    mask = batch["attention_mask"].unsqueeze(-1).float()
                    pooled = (hidden * mask).sum(1) / mask.sum(1).clamp(min=1e-9)
                pooled = torch.nn.functional.normalize(pooled, dim=-1)
                vectors.extend(pooled.cpu().tolist())
            return vectors


class ApiEmbedder:
    """Calls an OpenAI-compatible embeddings endpoint."""

    def __init__(self, base_url: str, api_key: str, model: str, timeout: float = 60.0) -> None:
        self.base_url = base_url.rstrip("/")
        self.api_key = api_key
        self.model = model
        self.name = f"api:{model}"
        self.timeout = timeout

    def embed(self, texts: list[str]) -> list[list[float]]:
        vectors: list[list[float]] = []
        for start in range(0, len(texts), 64):
            try:
                response = httpx.post(
                    f"{self.base_url}/embeddings",
                    json={"model": self.model, "input": texts[start : start + 64]},
                    headers={"Authorization": f"Bearer {self.api_key}"},
                    timeout=self.timeout,
                    verify=TLS_VERIFY,
                )
            except httpx.HTTPError as error:
                raise EmbeddingError(f"Could not reach the embeddings API ({type(error).__name__}).") from error
            if response.status_code != 200:
                raise EmbeddingError(f"Embeddings API returned HTTP {response.status_code}.")
            try:
                data = sorted(response.json()["data"], key=lambda item: item["index"])
                vectors.extend(_normalize(item["embedding"]) for item in data)
            except (ValueError, KeyError, TypeError) as error:
                raise EmbeddingError("Unexpected response from the embeddings API.") from error
        return vectors


def embedder_from_env() -> Embedder | None:
    from confidence_rag.generation import PROVIDERS

    provider = os.environ.get("EMBEDDING_PROVIDER", "local").strip().lower()
    if provider == "local":
        path = os.environ.get("EMBEDDING_MODEL_PATH", "").strip()
        return LocalTransformerEmbedder(Path(path)) if path and Path(path).expanduser().is_dir() else None
    if provider == "api":
        api_key = os.environ.get("LLM_API_KEY", "").strip()
        model = os.environ.get("EMBEDDING_MODEL", "").strip()
        if not api_key or not model:
            return None
        llm_provider = os.environ.get("LLM_PROVIDER", "openai").strip().lower()
        default_url = PROVIDERS.get(llm_provider, PROVIDERS["openai"])[0]
        return ApiEmbedder(os.environ.get("LLM_BASE_URL") or default_url, api_key, model)
    return None
