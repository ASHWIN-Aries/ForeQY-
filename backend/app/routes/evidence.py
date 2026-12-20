import sqlite3
import uuid
from pathlib import Path
from typing import Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from fastapi.responses import FileResponse

from app.config import settings
from app.database.db import get_db
from app.rag.vector_store import delete_evidence_vectors
from app.schemas.auth import UserPublic
from app.schemas.evidence import EVIDENCE_CATEGORIES, EvidenceChunkOut, EvidenceDetailOut, EvidenceOut
from app.services.auth_service import ensure_case_access, get_current_user, require_roles
from app.services.evidence_service import process_and_index_evidence

router = APIRouter(tags=["Evidence"])


@router.get("/api/evidence", response_model=list[EvidenceOut])
def list_all_accessible_evidence(
    case_id: Optional[int] = Query(default=None),
    category: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    query = """
        SELECT e.*, c.case_code, c.title AS case_title
        FROM Evidence e
        JOIN Cases c ON c.id = e.case_id
    """
    params: list = []
    conditions: list[str] = []

    if current_user.role != "Administrator":
        query += "JOIN CaseAssignments ca ON ca.case_id = c.id "
        conditions.append("ca.user_id = ?")
        params.append(current_user.id)

    if case_id is not None:
        conditions.append("e.case_id = ?")
        params.append(case_id)

    if category and category != "All":
        conditions.append("e.category = ?")
        params.append(category)

    if search and search.strip():
        like = f"%{search.strip()}%"
        conditions.append("(e.filename LIKE ? OR e.evidence_code LIKE ? OR e.category LIKE ?)")
        params.extend([like, like, like])

    if conditions:
        query += "WHERE " + " AND ".join(conditions) + " "
    query += "ORDER BY e.uploaded_at DESC, e.id DESC LIMIT ? OFFSET ?"
    params.extend([limit, offset])

    rows = db.execute(query, params).fetchall()
    return [EvidenceOut(**dict(r)) for r in rows]


@router.get("/api/cases/{case_id}/evidence", response_model=list[EvidenceOut])
def list_case_evidence(
    case_id: int,
    category: Optional[str] = Query(default=None),
    search: Optional[str] = Query(default=None),
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    ensure_case_access(db, current_user, case_id)

    query = """
        SELECT e.*, c.case_code, c.title AS case_title
        FROM Evidence e
        JOIN Cases c ON c.id = e.case_id
        WHERE e.case_id = ?
    """
    params: list = [case_id]

    if category and category != "All":
        query += " AND e.category = ?"
        params.append(category)

    if search and search.strip():
        like = f"%{search.strip()}%"
        query += " AND (e.filename LIKE ? OR e.evidence_code LIKE ? OR e.category LIKE ?)"
        params.extend([like, like, like])

    query += " ORDER BY e.uploaded_at DESC, e.id DESC"
    rows = db.execute(query, params).fetchall()
    return [EvidenceOut(**dict(r)) for r in rows]


@router.post("/api/cases/{case_id}/evidence", response_model=EvidenceOut, status_code=status.HTTP_201_CREATED)
async def upload_evidence(
    case_id: int,
    file: UploadFile = File(...),
    category: str = Form(default="Supporting Document"),
    current_user: UserPublic = Depends(require_roles("Administrator", "Investigator", "Evidence Analyst")),
    db: sqlite3.Connection = Depends(get_db),
):
    ensure_case_access(db, current_user, case_id)

    if not file.filename:
        raise HTTPException(status_code=400, detail="Missing filename.")

    ext = Path(file.filename).suffix.lower()
    if ext not in settings.ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed: {', '.join(sorted(settings.ALLOWED_EXTENSIONS))}",
        )

    if category not in EVIDENCE_CATEGORIES:
        category = "Supporting Document"

    content = await file.read()
    max_bytes = settings.MAX_UPLOAD_SIZE_MB * 1024 * 1024
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=400,
            detail=f"File exceeds maximum size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
        )

    case_dir = settings.UPLOAD_DIR / f"case_{case_id}"
    case_dir.mkdir(parents=True, exist_ok=True)

    safe_name = Path(file.filename).name
    stored_name = f"{uuid.uuid4().hex[:10]}_{safe_name}"
    dest_path = case_dir / stored_name
    dest_path.write_bytes(content)

    next_id = db.execute("SELECT COALESCE(MAX(id), 0) + 1 AS n FROM Evidence").fetchone()["n"]
    evidence_code = f"EV-{case_id:03d}-{next_id:04d}"

    cur = db.execute(
        """
        INSERT INTO Evidence (evidence_code, case_id, filename, category, file_path, file_size, processing_status, uploaded_by)
        VALUES (?, ?, ?, ?, ?, ?, 'pending', ?)
        """,
        (evidence_code, case_id, safe_name, category, str(dest_path), len(content), current_user.id),
    )
    evidence_id = cur.lastrowid
    db.commit()

    process_and_index_evidence(
        db=db,
        evidence_id=evidence_id,
        evidence_code=evidence_code,
        case_id=case_id,
        filename=safe_name,
        category=category,
        file_path=dest_path,
    )

    row = db.execute(
        """
        SELECT e.*, c.case_code, c.title AS case_title
        FROM Evidence e
        JOIN Cases c ON c.id = e.case_id
        WHERE e.id = ?
        """,
        (evidence_id,),
    ).fetchone()
    return EvidenceOut(**dict(row))


@router.get("/api/evidence/{evidence_id}", response_model=EvidenceDetailOut)
def get_evidence_detail(
    evidence_id: int,
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    row = db.execute(
        """
        SELECT e.*, c.case_code, c.title AS case_title
        FROM Evidence e
        JOIN Cases c ON c.id = e.case_id
        WHERE e.id = ?
        """,
        (evidence_id,),
    ).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Evidence document not found.")

    ensure_case_access(db, current_user, row["case_id"])

    chunk_rows = db.execute(
        """
        SELECT id, chunk_index, page_number, text
        FROM EvidenceChunks
        WHERE evidence_id = ?
        ORDER BY chunk_index ASC
        """,
        (evidence_id,),
    ).fetchall()
    chunks = [EvidenceChunkOut(**dict(c)) for c in chunk_rows]
    extracted_text = "\n\n".join(c.text for c in chunks)

    # For TXT files, show exact original formatting if available
    file_path = Path(row["file_path"])
    if file_path.exists() and file_path.suffix.lower() == ".txt":
        try:
            extracted_text = file_path.read_text(encoding="utf-8", errors="replace")
        except Exception:
            pass

    return EvidenceDetailOut(**dict(row), chunks=chunks, extracted_text=extracted_text)


@router.get("/api/evidence/{evidence_id}/file")
def download_or_view_evidence_file(
    evidence_id: int,
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    row = db.execute("SELECT * FROM Evidence WHERE id = ?", (evidence_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Evidence document not found.")
    ensure_case_access(db, current_user, row["case_id"])

    file_path = Path(row["file_path"])
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Original evidence file not found on disk.")

    return FileResponse(path=str(file_path), filename=row["filename"])


@router.delete("/api/evidence/{evidence_id}")
def delete_evidence(
    evidence_id: int,
    current_user: UserPublic = Depends(require_roles("Administrator", "Investigator")),
    db: sqlite3.Connection = Depends(get_db),
):
    row = db.execute("SELECT * FROM Evidence WHERE id = ?", (evidence_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Evidence document not found.")
    ensure_case_access(db, current_user, row["case_id"])

    # Remove vectors from ChromaDB first
    delete_evidence_vectors(evidence_id)

    # Remove file if inside uploads/ (preserve demo_data/)
    file_path = Path(row["file_path"]).resolve()
    try:
        if settings.UPLOAD_DIR.resolve() in file_path.parents and file_path.exists():
            file_path.unlink()
    except Exception:
        pass

    db.execute("DELETE FROM Evidence WHERE id = ?", (evidence_id,))
    db.execute("UPDATE Cases SET updated_at = datetime('now') WHERE id = ?", (row["case_id"],))
    db.commit()
    return {"message": f"Evidence '{row['filename']}' and associated vectors deleted."}
