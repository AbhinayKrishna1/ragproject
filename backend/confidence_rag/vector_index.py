"""Dense vector index in Qdrant (proposal 6.3) and hybrid rank fusion."""

import threading
import uuid
from collections.abc import Sequence
from pathlib import Path
from typing import Any

from qdrant_client import QdrantClient
from qdrant_client.models import (
    Distance,
    FieldCondition,
    Filter,
    FilterSelector,
    MatchAny,
    MatchValue,
    PointStruct,
    VectorParams,
)

from confidence_rag.embeddings import Embedder
from confidence_rag.models import SourceChunk

COLLECTION = "chunks"


class QdrantIndex:
    """Embedded Qdrant collection (`:memory:` or an on-disk folder path)."""

    def __init__(self, embedder: Embedder, location: str = ":memory:") -> None:
        self.embedder = embedder
        if location == ":memory:":
            self._client = QdrantClient(location=":memory:")
        else:
            path = Path(location)
            path.mkdir(parents=True, exist_ok=True)
            self._client = QdrantClient(path=str(path))
        self._lock = threading.Lock()
        self._ready = self._client.collection_exists(COLLECTION)

    def close(self) -> None:
        with self._lock:
            self._client.close()

    def _ensure_collection(self, dimension: int) -> None:
        if not self._ready:
            if not self._client.collection_exists(COLLECTION):
                self._client.create_collection(
                    COLLECTION, vectors_config=VectorParams(size=dimension, distance=Distance.COSINE)
                )
            self._ready = True

    def add(
        self,
        chunks: Sequence[SourceChunk],
        *,
        metadata: dict[str, Any] | None = None,
        vectors: list[list[float]] | None = None,
    ) -> dict[str, list[float]]:
        if not chunks:
            return {}
        computed = vectors if vectors is not None else self.embedder.embed([chunk.text for chunk in chunks])
        extra = {}
        if metadata:
            if metadata.get("owner"):
                extra["owner"] = metadata["owner"]
            if metadata.get("org_scope"):
                extra["org_scope"] = metadata["org_scope"]
        with self._lock:
            self._ensure_collection(len(computed[0]))
            self._client.upsert(
                COLLECTION,
                points=[
                    PointStruct(
                        id=str(uuid.uuid5(uuid.NAMESPACE_URL, chunk.chunk_id)),
                        vector=vector,
                        payload={"chunk_id": chunk.chunk_id, "document_id": chunk.source_id, **extra},
                    )
                    for chunk, vector in zip(chunks, computed, strict=True)
                ],
            )
        return dict(zip((chunk.chunk_id for chunk in chunks), computed, strict=True))

    def remove_document(self, document_id: str) -> None:
        with self._lock:
            if self._ready:
                self._client.delete(
                    COLLECTION,
                    points_selector=FilterSelector(
                        filter=Filter(must=[FieldCondition(key="document_id", match=MatchValue(value=document_id))])
                    ),
                )

    def search(
        self,
        query: str,
        document_ids: Sequence[str],
        top_k: int,
        *,
        query_vector: list[float] | None = None,
    ) -> list[tuple[str, float]]:
        """Returns (chunk_id, cosine similarity) restricted to the allowed documents."""
        vector = query_vector if query_vector is not None else self.embedder.embed([query])[0]
        with self._lock:
            if not self._ready:
                return []
            response = self._client.query_points(
                COLLECTION,
                query=vector,
                limit=top_k,
                query_filter=Filter(must=[FieldCondition(key="document_id", match=MatchAny(any=list(document_ids)))]),
            )
        return [(point.payload["chunk_id"], float(point.score)) for point in response.points]


def reciprocal_rank_fusion(rankings: Sequence[Sequence[str]], k: int = 60) -> list[str]:
    scores: dict[str, float] = {}
    for ranking in rankings:
        for rank, chunk_id in enumerate(ranking, start=1):
            scores[chunk_id] = scores.get(chunk_id, 0.0) + 1.0 / (k + rank)
    return sorted(scores, key=lambda chunk_id: (-scores[chunk_id], chunk_id))
