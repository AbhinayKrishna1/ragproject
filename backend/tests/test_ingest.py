import unittest

from confidence_rag.ingest import chunk_page_text


class ChunkPageTextTests(unittest.TestCase):
    def test_chunks_preserve_overlap_and_cover_page_text(self) -> None:
        chunks = chunk_page_text(
            "one two three four five six",
            chunk_words=4,
            overlap_words=2,
        )

        self.assertEqual(chunks, ["one two three four", "three four five six"])

    def test_empty_page_returns_no_chunks(self) -> None:
        self.assertEqual(chunk_page_text(" \n "), [])

    def test_invalid_overlap_is_rejected(self) -> None:
        with self.assertRaises(ValueError):
            chunk_page_text("one two", chunk_words=2, overlap_words=2)
