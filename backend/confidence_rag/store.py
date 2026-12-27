from __future__ import annotations

import json
import logging
import re
import shutil
import threading
from pathlib import Path
from typing import Any

from confidence_rag.answering import best_evidence_sentence
from confidence_rag.embeddings import Embedder, EmbeddingError
from confidence_rag.ingest import (
    DEFAULT_CHUNK_WORDS,
    DEFAULT_OVERLAP_WORDS,
    content_id,
    extract_pdf_chunks,
)
from confidence_rag.models import SearchResult, SourceChunk
from confidence_rag.retrieval import BM25Index
from confidence_rag.vector_index import QdrantIndex, reciprocal_rank_fusion

logger = logging.getLogger(__name__)
RETRIEVAL_MODES = ("bm25", "dense", "hybrid")
DATE = re.compile(r"\d{4}-\d{2}-\d{2}")


class StoreError(Exception):
    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message


def cosine(left: list[float], right: list[float]) -> float:
    return sum(a * b for a, b in zip(left, right, strict=True))


class DocumentStore:
    """Thread-safe persistent library of uploaded PDFs, their chunks, metadata, and vectors."""

    def __init__(
        self,
        storage_dir: Path,
        embedder: Embedder | None = None,
        *,
        chunk_words: int = DEFAULT_CHUNK_WORDS,
        overlap_words: int = DEFAULT_OVERLAP_WORDS,
    ) -> None:
        self._storage_dir = Path(storage_dir)
        self._storage_dir.mkdir(parents=True, exist_ok=True)
        self._pdfs_dir = self._storage_dir / "pdfs"
        self._library_path = self._storage_dir / "library.json"
        self._chunk_words = chunk_words
        self._overlap_words = overlap_words
        self._lock = threading.Lock()
        self._documents: dict[str, dict[str, Any]] = {}
        self._chunks: dict[str, list[SourceChunk]] = {}
        self._directories: dict[str, Path] = {}
        self._vectors: dict[str, list[float]] = {}
        self.embedder = embedder
        self.embedding_error: str | None = None
        self._index = QdrantIndex(embedder, location=str(self._storage_dir / "qdrant")) if embedder else None
        self._load()

    def close(self) -> None:
        if self._index:
            self._index.close()

    def _save(self) -> None:
        payload = {
            "documents": self._documents,
            "chunks": {doc_id: [c.to_dict() for c in chunks] for doc_id, chunks in self._chunks.items()},
            "vectors": self._vectors,
        }
        tmp = self._storage_dir / "library.json.tmp"
        tmp.write_text(json.dumps(payload), encoding="utf-8")
        tmp.replace(self._library_path)

    def _load(self) -> None:
        if not self._library_path.is_file():
            return
        try:
            payload = json.loads(self._library_path.read_text(encoding="utf-8"))
        except (OSError, ValueError) as error:
            logger.warning("Could not load persisted library %s: %s", self._library_path, error)
            return
        self._documents = payload.get("documents", {})
        self._chunks = {
            doc_id: [SourceChunk.from_dict(item) for item in items]
            for doc_id, items in payload.get("chunks", {}).items()
            if doc_id in self._documents
        }
        self._directories = {doc_id: self._pdfs_dir / doc_id for doc_id in self._documents}
        self._vectors = payload.get("vectors", {})

        if self._index and self._chunks:
            dirty = False
            for doc_id, chunks in self._chunks.items():
                doc = self._documents[doc_id]
                meta = {"owner": doc.get("owner"), "org_scope": doc.get("org_scope")}
                cached = [self._vectors.get(c.chunk_id) for c in chunks]
                if all(v is not None for v in cached):
                    if not self._index._ready:
                        self._index.add(chunks, metadata=meta, vectors=cached)  # type: ignore[arg-type]
                else:
                    try:
                        vectors = self._index.add(chunks, metadata=meta)
                        self._vectors.update(vectors)
                        doc["embedded"] = bool(vectors)
                        doc["status"] = "indexed" if vectors else "indexed_bm25"
                        dirty = True
                    except EmbeddingError as error:
                        self.embedding_error = f"Embedding failed, using BM25 only: {error}"
                        logger.warning(self.embedding_error)
            if dirty:
                self._save()

    def status(self) -> dict[str, Any]:
        return {
            "embedder": self.embedder.name if self.embedder else None,
            "vector_store": "qdrant (persistent)" if self._index else None,
            "available_modes": list(RETRIEVAL_MODES) if self._index and not self.embedding_error else ["bm25"],
            "error": self.embedding_error
            or (None if self.embedder else "No embedding model configured; using BM25 only."),
        }

    def add(
        self,
        filename: str,
        content: bytes,
        *,
        version: str | None = None,
        effective_date: str | None = None,
        owner: str | None = None,
        org_scope: str | None = None,
        priority: int | None = None,
        chunk_words: int | None = None,
        overlap_words: int | None = None,
    ) -> dict[str, Any]:
        safe_name = re.sub(r"[^A-Za-z0-9._ -]", "_", Path(filename).name).strip()
        if not safe_name.lower().endswith(".pdf"):
            raise StoreError(415, "Only PDF files are supported.")
        if not content.startswith(b"%PDF"):
            raise StoreError(415, "The file is not a valid PDF.")
        version = (version or "").strip()[:40] or None
        effective_date = (effective_date or "").strip() or None
        if effective_date and not DATE.fullmatch(effective_date):
            raise StoreError(400, "Effective date must use YYYY-MM-DD.")
        owner = (owner or "").strip()[:80] or None
        org_scope = (org_scope or "").strip()[:80] or None
        if priority is not None and not (1 <= priority <= 100):
            raise StoreError(400, "Priority must be between 1 and 100.")

        document_id = content_id(content)
        directory = self._pdfs_dir / document_id
        existed = directory.exists()
        directory.mkdir(parents=True, exist_ok=True)
        for old_file in directory.iterdir():
            if old_file.is_file() and old_file.name != safe_name:
                old_file.unlink()
        path = directory / safe_name
        path.write_bytes(content)
        try:
            chunks = extract_pdf_chunks(
                path,
                source_id=document_id,
                chunk_words=chunk_words or self._chunk_words,
                overlap_words=overlap_words if overlap_words is not None else self._overlap_words,
            )
        except Exception as error:
            if not existed:
                shutil.rmtree(directory, ignore_errors=True)
            raise StoreError(422, f"Could not read text from this PDF. {error}") from error

        vectors: dict[str, list[float]] = {}
        if self._index:
            try:
                vectors = self._index.add(chunks, metadata={"owner": owner, "org_scope": org_scope})
                self.embedding_error = None
            except EmbeddingError as error:
                self.embedding_error = f"Embedding failed, using BM25 only: {error}"
                logger.warning(self.embedding_error)

        document = {
            "id": document_id,
            "name": safe_name,
            "pages": len({chunk.page_number for chunk in chunks}),
            "chunks": len(chunks),
            "size_bytes": len(content),
            "version": version,
            "effective_date": effective_date,
            "owner": owner,
            "org_scope": org_scope,
            "priority": priority,
            "status": "indexed" if vectors else "indexed_bm25",
            "embedded": bool(vectors),
        }
        with self._lock:
            self._documents[document_id] = document
            self._chunks[document_id] = chunks
            self._directories[document_id] = directory
            self._vectors.update(vectors)
            self._save()
        return document

    def list(self) -> list[dict[str, Any]]:
        with self._lock:
            return list(self._documents.values())

    def remove(self, document_id: str) -> None:
        with self._lock:
            if document_id not in self._documents:
                raise StoreError(404, "Document not found.")
            del self._documents[document_id]
            for chunk in self._chunks.pop(document_id):
                self._vectors.pop(chunk.chunk_id, None)
            directory = self._directories.pop(document_id)
            self._save()
        if self._index:
            self._index.remove_document(document_id)
        shutil.rmtree(directory, ignore_errors=True)

    def resolve_mode(self, requested: str | None) -> str:
        dense_ready = self._index is not None and self.embedding_error is None
        mode = requested or ("hybrid" if dense_ready else "bm25")
        if mode not in RETRIEVAL_MODES:
            raise StoreError(400, f"Unknown retrieval mode {mode!r}.")
        if mode != "bm25" and not dense_ready:
            raise StoreError(409, "Dense retrieval needs an embedding model; see /api/health.")
        return mode

    def embed_query(self, text: str) -> list[float] | None:
        if not self.embedder or self.embedding_error:
            return None
        try:
            return self.embedder.embed([text])[0]
        except EmbeddingError:
            return None

    def chunk_vector(self, chunk_id: str) -> list[float] | None:
        return self._vectors.get(chunk_id)

    def search(
        self,
        question: str,
        document_ids: list[str] | None,
        top_k: int,
        mode: str | None = None,
        *,
        org_scope: str | None = None,
        min_similarity: float | None = None,
    ) -> tuple[list[dict[str, Any]], str]:
        mode = self.resolve_mode(mode)
        with self._lock:
            allowed = [
                d
                for d in self._chunks
                if (document_ids is None or d in document_ids)
                and (org_scope is None or self._documents[d].get("org_scope") in (None, org_scope))
            ]
            selected = [chunk for d in allowed for chunk in self._chunks[d]]
            documents = dict(self._documents)
        if not selected:
            message = (
                "No accessible documents match your scope or selection."
                if self._documents
                else "Upload or select at least one document first."
            )
            raise StoreError(400, message)
        by_id = {chunk.chunk_id: chunk for chunk in selected}

        pool = top_k * 4
        bm25 = BM25Index(selected).search(question, top_k=pool)
        bm25_scores = {result.chunk.chunk_id: result.score for result in bm25}
        similarities: dict[str, float] = {}
        if mode == "bm25":
            ranked = [result.chunk.chunk_id for result in bm25]
        else:
            query_vector = self.embed_query(question)
            if query_vector is None:
                raise StoreError(503, "Could not embed the question; try retrieval mode bm25.")
            dense = self._index.search(question, allowed, pool, query_vector=query_vector)
            if mode == "dense":
                ranked = [chunk_id for chunk_id, _ in dense]
            else:
                ranked = reciprocal_rank_fusion([[c for c, _ in dense], [r.chunk.chunk_id for r in bm25]])
            for chunk_id in ranked[:top_k]:
                vector = self._vectors.get(chunk_id)
                similarities[chunk_id] = cosine(query_vector, vector) if vector else 0.0

        top_bm25 = bm25[0].score if bm25 else 1.0
        evidence = []
        for chunk_id in ranked[:top_k]:
            chunk = by_id[chunk_id]
            bm25_score = bm25_scores.get(chunk_id, 0.0)
            # R_i: normalized relevance in [0, 1]. Cosine similarity when embeddings exist,
            # otherwise BM25 relative to the best hit (a weaker, rank-dependent signal).
            relevance = max(0.0, similarities[chunk_id]) if mode != "bm25" else bm25_score / top_bm25
            document = documents[chunk.source_id]
            evidence.append(
                {
                    "chunk_id": chunk.chunk_id,
                    "document_id": chunk.source_id,
                    "source_name": chunk.source_name,
                    "page_number": chunk.page_number,
                    "version": document["version"],
                    "effective_date": document["effective_date"],
                    "owner": document.get("owner"),
                    "org_scope": document.get("org_scope"),
                    "priority": document.get("priority"),
                    "text": chunk.text,
                    "key_sentence": best_evidence_sentence(SearchResult(chunk, bm25_score), question),
                    "score": round(bm25_score, 4),
                    "relative_score": round(bm25_score / top_bm25, 4),
                    "similarity": round(similarities[chunk_id], 4) if chunk_id in similarities else None,
                    "relevance": round(relevance, 4),
                }
            )
        if mode == "bm25":
            evidence = [item for item in evidence if item["score"] > 0]
        elif min_similarity is not None and min_similarity > 0:
            evidence = [item for item in evidence if (item["similarity"] or 0.0) >= min_similarity]
        return evidence, mode
