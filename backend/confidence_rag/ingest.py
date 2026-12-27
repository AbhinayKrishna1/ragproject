"""PDF extraction (proposal 6.2): page-wise text with PyMuPDF and overlapping chunks."""

import hashlib
import re
from pathlib import Path

import pymupdf

from confidence_rag.models import SourceChunk

DEFAULT_CHUNK_WORDS = 180
DEFAULT_OVERLAP_WORDS = 40


def content_id(content: bytes) -> str:
    """Stable document id: identical files map to the same id, so re-uploads replace."""
    return hashlib.sha256(content).hexdigest()[:16]


def chunk_page_text(
    text: str,
    *,
    chunk_words: int = DEFAULT_CHUNK_WORDS,
    overlap_words: int = DEFAULT_OVERLAP_WORDS,
) -> list[str]:
    if chunk_words < 1:
        raise ValueError("chunk_words must be at least 1")
    if overlap_words < 0 or overlap_words >= chunk_words:
        raise ValueError("overlap_words must be in [0, chunk_words)")

    words = re.sub(r"\s+", " ", text).strip().split()
    if not words:
        return []

    stride = chunk_words - overlap_words
    chunks: list[str] = []
    start = 0
    while start < len(words):
        end = min(start + chunk_words, len(words))
        chunks.append(" ".join(words[start:end]))
        if end == len(words):
            break
        start += stride
    return chunks


def extract_pdf_chunks(
    pdf_path: Path,
    *,
    source_id: str | None = None,
    source_name: str | None = None,
    chunk_words: int = DEFAULT_CHUNK_WORDS,
    overlap_words: int = DEFAULT_OVERLAP_WORDS,
) -> list[SourceChunk]:
    pdf_path = pdf_path.expanduser()
    if not pdf_path.is_file():
        raise FileNotFoundError(f"PDF not found: {pdf_path}")
    if pdf_path.suffix.lower() != ".pdf":
        raise ValueError(f"Expected a PDF file: {pdf_path}")

    source_id = source_id or content_id(pdf_path.read_bytes())
    source_name = source_name or pdf_path.name
    chunks: list[SourceChunk] = []
    with pymupdf.open(pdf_path) as document:
        if document.needs_pass:
            raise ValueError("The PDF is password-protected")
        for page_number, page in enumerate(document, start=1):
            page_text = page.get_text("text", sort=True) or ""
            for chunk_number, text in enumerate(
                chunk_page_text(page_text, chunk_words=chunk_words, overlap_words=overlap_words),
                start=1,
            ):
                chunks.append(
                    SourceChunk(
                        chunk_id=f"{source_id}-p{page_number}-c{chunk_number}",
                        source_id=source_id,
                        source_name=source_name,
                        page_number=page_number,
                        text=text,
                    )
                )

    if not chunks:
        raise ValueError(f"No extractable text found in {pdf_path.name}; scanned PDFs need OCR first")
    return chunks
