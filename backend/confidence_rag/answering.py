import re

from confidence_rag.models import SearchResult
from confidence_rag.retrieval import tokenize


def best_evidence_sentence(result: SearchResult, query: str) -> str:
    sentences = re.split(r"(?<=[.!?])\s+", result.chunk.text.strip())
    query_terms = set(tokenize(query))
    ranked = [
        (len(query_terms.intersection(tokenize(sentence))), -index, sentence)
        for index, sentence in enumerate(sentences)
    ]
    if not ranked:
        return result.chunk.text
    best = max(ranked)
    return best[2] if best[0] else result.chunk.text
