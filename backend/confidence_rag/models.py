from dataclasses import asdict, dataclass
from typing import Any


@dataclass(frozen=True)
class SourceChunk:
    chunk_id: str
    source_id: str
    source_name: str
    page_number: int
    text: str

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_dict(cls, value: dict[str, Any]) -> "SourceChunk":
        try:
            chunk = cls(
                chunk_id=str(value["chunk_id"]),
                source_id=str(value["source_id"]),
                source_name=str(value["source_name"]),
                page_number=int(value["page_number"]),
                text=str(value["text"]),
            )
        except (KeyError, TypeError, ValueError) as error:
            raise ValueError(f"Invalid chunk record: {value!r}") from error

        if not chunk.chunk_id or not chunk.source_id or not chunk.source_name:
            raise ValueError("Chunk identifiers and source name must not be empty")
        if chunk.page_number < 1 or not chunk.text.strip():
            raise ValueError("Chunk page number and text must be valid")
        return chunk


@dataclass(frozen=True)
class SearchResult:
    chunk: SourceChunk
    score: float
