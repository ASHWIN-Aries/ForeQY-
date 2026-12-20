import sqlite3
from pathlib import Path
from app.rag.extractor import extract_text_from_file
from app.rag.chunker import chunk_pages
from app.rag.vector_store import index_evidence_chunks, delete_evidence_vectors


def process_and_index_evidence(
    db: sqlite3.Connection,
    evidence_id: int,
    evidence_code: str,
    case_id: int,
    filename: str,
    category: str,
    file_path: Path,
) -> tuple[bool, str | None]:
    """
    Extract text, chunk, store in SQLite EvidenceChunks, and index in ChromaDB.
    Returns (success, error_message).
    """
    db.execute(
        "UPDATE Evidence SET processing_status = 'processing', error_message = NULL WHERE id = ?",
        (evidence_id,),
    )
    db.commit()

    try:
        pages, page_count = extract_text_from_file(file_path)
        chunks = chunk_pages(pages)
        if not chunks:
            raise ValueError("Document produced zero indexable text chunks.")

        db.execute("DELETE FROM EvidenceChunks WHERE evidence_id = ?", (evidence_id,))
        chunk_dicts = []
        for ch in chunks:
            db.execute(
                """
                INSERT INTO EvidenceChunks (evidence_id, case_id, chunk_index, page_number, text)
                VALUES (?, ?, ?, ?, ?)
                """,
                (evidence_id, case_id, ch.chunk_index, ch.page_number, ch.text),
            )
            chunk_dicts.append(
                {
                    "chunk_index": ch.chunk_index,
                    "page_number": ch.page_number,
                    "text": ch.text,
                }
            )

        index_evidence_chunks(
            evidence_id=evidence_id,
            evidence_code=evidence_code,
            case_id=case_id,
            filename=filename,
            category=category,
            chunks=chunk_dicts,
        )

        db.execute(
            """
            UPDATE Evidence
            SET processing_status = 'indexed', page_count = ?, error_message = NULL
            WHERE id = ?
            """,
            (page_count, evidence_id),
        )
        db.execute("UPDATE Cases SET updated_at = datetime('now') WHERE id = ?", (case_id,))
        db.commit()
        return True, None

    except Exception as exc:
        delete_evidence_vectors(evidence_id)
        err_msg = str(exc)
        db.execute(
            """
            UPDATE Evidence
            SET processing_status = 'failed', error_message = ?
            WHERE id = ?
            """,
            (err_msg, evidence_id),
        )
        db.commit()
        return False, err_msg
