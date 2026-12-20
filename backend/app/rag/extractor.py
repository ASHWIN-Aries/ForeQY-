from pathlib import Path
from typing import Optional
from pypdf import PdfReader
from docx import Document


def extract_text_from_file(file_path: Path) -> tuple[list[tuple[Optional[int], str]], Optional[int]]:
    """
    Extract text from PDF, TXT, or DOCX.
    Returns (list of (page_number, text), page_count).
    """
    ext = file_path.suffix.lower()

    if ext == ".txt":
        raw = file_path.read_text(encoding="utf-8", errors="replace").strip()
        if not raw:
            raise ValueError("TXT document is empty.")
        return [(1, raw)], 1

    if ext == ".pdf":
        reader = PdfReader(str(file_path))
        pages: list[tuple[Optional[int], str]] = []
        for idx, page in enumerate(reader.pages, start=1):
            text = (page.extract_text() or "").strip()
            if text:
                pages.append((idx, text))
        if not pages:
            raise ValueError("No extractable text found in PDF document.")
        return pages, len(reader.pages)

    if ext == ".docx":
        doc = Document(str(file_path))
        paragraphs = [p.text.strip() for p in doc.paragraphs if p.text and p.text.strip()]
        # Also extract table cell text if present
        for table in doc.tables:
            for row in table.rows:
                row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                if row_text:
                    paragraphs.append(row_text)
        joined = "\n".join(paragraphs).strip()
        if not joined:
            raise ValueError("DOCX document contains no extractable text.")
        return [(1, joined)], 1

    raise ValueError(f"Unsupported file extension: {ext}")
