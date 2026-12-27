import unittest

from confidence_rag.evaluation import recall_at_k
from confidence_rag.models import SourceChunk
from confidence_rag.retrieval import BM25Index


def chunk(chunk_id: str, text: str) -> SourceChunk:
    return SourceChunk(
        chunk_id=chunk_id,
        source_id="source",
        source_name="policy.pdf",
        page_number=1,
        text=text,
    )


class BM25IndexTests(unittest.TestCase):
    def setUp(self) -> None:
        self.index = BM25Index(
            [
                chunk("leave", "Annual leave is twenty days each year."),
                chunk("travel", "Travel expenses require manager approval."),
            ]
        )

    def test_returns_relevant_evidence_first(self) -> None:
        results = self.index.search("annual leave days", top_k=2)

        self.assertEqual(results[0].chunk.chunk_id, "leave")
        self.assertGreater(results[0].score, 0)

    def test_unknown_query_terms_return_no_results(self) -> None:
        self.assertEqual(self.index.search("quasar nebula"), [])

    def test_recall_at_k_uses_relevant_evidence_ids(self) -> None:
        self.assertEqual(
            recall_at_k(["irrelevant", "support"], ["support", "also-support"], 2),
            0.5,
        )

    def test_recall_requires_relevant_ids(self) -> None:
        with self.assertRaises(ValueError):
            recall_at_k(["chunk"], [], 1)
