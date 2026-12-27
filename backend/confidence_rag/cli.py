import argparse
import json
import sys
from pathlib import Path

from confidence_rag.answering import best_evidence_sentence
from confidence_rag.ingest import extract_pdf_chunks
from confidence_rag.models import SearchResult, SourceChunk
from confidence_rag.retrieval import BM25Index


def _write_index(chunks: list[SourceChunk], output_path: Path) -> None:
    output_path.parent.mkdir(parents=True, exist_ok=True)
    with output_path.open("w", encoding="utf-8") as output_file:
        for chunk in chunks:
            output_file.write(json.dumps(chunk.to_dict(), ensure_ascii=False) + "\n")


def _read_index(index_path: Path) -> list[SourceChunk]:
    if not index_path.is_file():
        raise FileNotFoundError(f"Index not found: {index_path}")

    chunks: list[SourceChunk] = []
    with index_path.open(encoding="utf-8") as index_file:
        for line_number, line in enumerate(index_file, start=1):
            if not line.strip():
                continue
            try:
                record = json.loads(line)
                if not isinstance(record, dict):
                    raise ValueError("Expected a JSON object")
                chunks.append(SourceChunk.from_dict(record))
            except (json.JSONDecodeError, ValueError) as error:
                raise ValueError(
                    f"Invalid index record at {index_path}:{line_number}: {error}"
                ) from error
    return chunks


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="confidence-rag",
        description="Build and query the local document retrieval baseline.",
    )
    commands = parser.add_subparsers(dest="command", required=True)

    index_parser = commands.add_parser("index", help="Extract text from PDF files")
    index_parser.add_argument("--pdf", action="append", type=Path, required=True)
    index_parser.add_argument("--output", type=Path, default=Path(".data/chunks.jsonl"))
    index_parser.add_argument("--chunk-words", type=int, default=180)
    index_parser.add_argument("--overlap-words", type=int, default=40)
    index_parser.add_argument("--force", action="store_true")

    ask_parser = commands.add_parser("ask", help="Retrieve evidence for a question")
    ask_parser.add_argument("question")
    ask_parser.add_argument("--index", type=Path, default=Path(".data/chunks.jsonl"))
    ask_parser.add_argument("--top-k", type=int, default=5)
    return parser


def _run_index(args: argparse.Namespace) -> int:
    output_path: Path = args.output
    if output_path.exists() and not args.force:
        raise FileExistsError(
            f"Index already exists: {output_path}. Pass --force to replace it."
        )

    resolved_paths = [path.expanduser().resolve() for path in args.pdf]
    if len(set(resolved_paths)) != len(resolved_paths):
        raise ValueError("The same PDF was supplied more than once")

    chunks = [
        chunk
        for pdf_path in resolved_paths
        for chunk in extract_pdf_chunks(
            pdf_path,
            chunk_words=args.chunk_words,
            overlap_words=args.overlap_words,
        )
    ]
    _write_index(chunks, output_path)
    print(f"Indexed {len(resolved_paths)} PDF(s) into {len(chunks)} page-aware chunks.")
    print(f"Index: {output_path}")
    return 0


def _run_ask(args: argparse.Namespace) -> int:
    if args.top_k < 1:
        raise ValueError("--top-k must be at least 1")
    chunks = _read_index(args.index)
    results = BM25Index(chunks).search(args.question, top_k=args.top_k)
    if not results:
        print("No matching evidence found.")
        return 0

    print("Retrieved evidence (BM25 lexical baseline; score is not confidence):")
    for rank, result in enumerate(results, start=1):
        citation = f"{result.chunk.source_name}, p. {result.chunk.page_number}"
        print(f"\n{rank}. [{citation}] BM25={result.score:.4f}")
        print(best_evidence_sentence(result, args.question))
    print(
        "\nThis baseline retrieves and quotes evidence only; it does not generate, "
        "verify, or calibrate an answer."
    )
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = _build_parser()
    args = parser.parse_args(argv)
    try:
        if args.command == "index":
            return _run_index(args)
        if args.command == "ask":
            return _run_ask(args)
    except (OSError, ValueError) as error:
        print(f"error: {error}", file=sys.stderr)
        return 1
    parser.error(f"unsupported command: {args.command}")
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
