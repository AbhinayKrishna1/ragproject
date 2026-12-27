import math
import re
from collections import Counter
from collections.abc import Sequence

from confidence_rag.models import SearchResult, SourceChunk


def tokenize(text: str) -> list[str]:
    return re.findall(r"[a-z0-9]+", text.lower())


class BM25Index:
    """Small, deterministic BM25 retriever for the initial lexical baseline."""

    def __init__(
        self,
        chunks: Sequence[SourceChunk],
        *,
        k1: float = 1.5,
        b: float = 0.75,
    ) -> None:
        if k1 <= 0 or not 0 <= b <= 1:
            raise ValueError("BM25 parameters require k1 > 0 and b in [0, 1]")
        if len({chunk.chunk_id for chunk in chunks}) != len(chunks):
            raise ValueError("Chunk identifiers must be unique")

        self._chunks = list(chunks)
        self._k1 = k1
        self._b = b
        self._tokens = [tokenize(chunk.text) for chunk in self._chunks]
        self._term_frequencies = [Counter(tokens) for tokens in self._tokens]
        self._document_frequencies: Counter[str] = Counter()
        for tokens in self._tokens:
            self._document_frequencies.update(set(tokens))
        self._average_length = (
            sum(map(len, self._tokens)) / len(self._tokens)
            if self._tokens
            else 0.0
        )

    def search(self, query: str, *, top_k: int = 5) -> list[SearchResult]:
        if top_k < 1:
            raise ValueError("top_k must be at least 1")

        query_terms = set(tokenize(query))
        if not query_terms or not self._chunks:
            return []

        total_documents = len(self._chunks)
        results: list[SearchResult] = []
        for index, chunk in enumerate(self._chunks):
            length = len(self._tokens[index])
            score = 0.0
            for term in sorted(query_terms):
                frequency = self._term_frequencies[index].get(term, 0)
                if frequency == 0:
                    continue
                document_frequency = self._document_frequencies[term]
                inverse_frequency = math.log(
                    1
                    + (total_documents - document_frequency + 0.5)
                    / (document_frequency + 0.5)
                )
                denominator = frequency + self._k1 * (
                    1 - self._b
                    + self._b * length / max(self._average_length, 1.0)
                )
                score += inverse_frequency * (
                    frequency * (self._k1 + 1) / denominator
                )
            if score > 0:
                results.append(SearchResult(chunk=chunk, score=score))

        results.sort(key=lambda result: (-result.score, result.chunk.chunk_id))
        return results[:top_k]
