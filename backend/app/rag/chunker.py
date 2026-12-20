from dataclasses import dataclass
from typing import Optional


@dataclass
class TextChunk:
    chunk_index: int
    page_number: Optional[int]
    text: str


def chunk_pages(
    pages: list[tuple[Optional[int], str]],
    chunk_size: int = 750,
    overlap: int = 120,
) -> list[TextChunk]:
    chunks: list[TextChunk] = []
    idx = 0

    for page_num, page_text in pages:
        cleaned = " ".join(page_text.split())
        if not cleaned:
            continue

        if len(cleaned) <= chunk_size:
            chunks.append(TextChunk(chunk_index=idx, page_number=page_num, text=cleaned))
            idx += 1
            continue

        start = 0
        while start < len(cleaned):
            end = min(start + chunk_size, len(cleaned))
            # Try to break at a sentence or word boundary
            if end < len(cleaned):
                last_period = cleaned.rfind(". ", start, end)
                last_space = cleaned.rfind(" ", start, end)
                if last_period > start + chunk_size // 2:
                    end = last_period + 1
                elif last_space > start + chunk_size // 2:
                    end = last_space

            segment = cleaned[start:end].strip()
            if segment:
                chunks.append(TextChunk(chunk_index=idx, page_number=page_num, text=segment))
                idx += 1

            if end >= len(cleaned):
                break
            start = max(end - overlap, start + 1)

    return chunks
