import sqlite3
from typing import Literal, Optional
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.database.db import get_db
from app.schemas.auth import UserPublic
from app.services.auth_service import ensure_case_access, get_current_user

router = APIRouter(tags=["Notes & Bookmarks"])


class NoteCreate(BaseModel):
    title: str = Field(..., min_length=1, max_length=200)
    content: str = Field(..., min_length=1, max_length=8000)
    note_type: Literal["note", "saved_ai", "highlight"] = "note"
    source_filename: Optional[str] = None
    evidence_id: Optional[int] = None


class BookmarkCreate(BaseModel):
    evidence_id: int
    excerpt: Optional[str] = None


@router.get("/api/cases/{case_id}/notes")
def list_notes(
    case_id: int,
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    ensure_case_access(db, current_user, case_id)
    rows = db.execute(
        """
        SELECT n.*, u.name AS author_name
        FROM Notes n
        JOIN Users u ON u.id = n.user_id
        WHERE n.case_id = ?
        ORDER BY n.id DESC
        """,
        (case_id,),
    ).fetchall()
    return [dict(r) for r in rows]


@router.post("/api/cases/{case_id}/notes", status_code=status.HTTP_201_CREATED)
def create_note(
    case_id: int,
    payload: NoteCreate,
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    ensure_case_access(db, current_user, case_id)
    cur = db.execute(
        """
        INSERT INTO Notes (case_id, user_id, title, content, note_type, source_filename, evidence_id)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        (
            case_id,
            current_user.id,
            payload.title.strip(),
            payload.content.strip(),
            payload.note_type,
            payload.source_filename,
            payload.evidence_id,
        ),
    )
    row = db.execute(
        """
        SELECT n.*, u.name AS author_name
        FROM Notes n
        JOIN Users u ON u.id = n.user_id
        WHERE n.id = ?
        """,
        (cur.lastrowid,),
    ).fetchone()
    return dict(row)


@router.delete("/api/notes/{note_id}")
def delete_note(
    note_id: int,
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    row = db.execute("SELECT * FROM Notes WHERE id = ?", (note_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Note not found.")
    ensure_case_access(db, current_user, row["case_id"])
    if current_user.role != "Administrator" and row["user_id"] != current_user.id:
        raise HTTPException(status_code=403, detail="You can only delete your own notes.")
    db.execute("DELETE FROM Notes WHERE id = ?", (note_id,))
    return {"message": "Note deleted."}


@router.get("/api/cases/{case_id}/bookmarks")
def list_bookmarks(
    case_id: int,
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    ensure_case_access(db, current_user, case_id)
    rows = db.execute(
        """
        SELECT b.*, e.filename, e.evidence_code, e.category
        FROM Bookmarks b
        JOIN Evidence e ON e.id = b.evidence_id
        WHERE b.case_id = ? AND b.user_id = ?
        ORDER BY b.id DESC
        """,
        (case_id, current_user.id),
    ).fetchall()
    return [dict(r) for r in rows]


@router.post("/api/cases/{case_id}/bookmarks", status_code=status.HTTP_201_CREATED)
def toggle_or_create_bookmark(
    case_id: int,
    payload: BookmarkCreate,
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    ensure_case_access(db, current_user, case_id)
    ev = db.execute(
        "SELECT id FROM Evidence WHERE id = ? AND case_id = ?",
        (payload.evidence_id, case_id),
    ).fetchone()
    if not ev:
        raise HTTPException(status_code=404, detail="Evidence item not found in this case.")

    existing = db.execute(
        "SELECT id FROM Bookmarks WHERE case_id = ? AND user_id = ? AND evidence_id = ?",
        (case_id, current_user.id, payload.evidence_id),
    ).fetchone()
    if existing:
        return {"id": existing["id"], "bookmarked": True}

    cur = db.execute(
        "INSERT INTO Bookmarks (case_id, user_id, evidence_id, excerpt) VALUES (?, ?, ?, ?)",
        (case_id, current_user.id, payload.evidence_id, payload.excerpt),
    )
    return {"id": cur.lastrowid, "bookmarked": True}


@router.delete("/api/cases/{case_id}/bookmarks/{evidence_id}")
def remove_bookmark(
    case_id: int,
    evidence_id: int,
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    ensure_case_access(db, current_user, case_id)
    db.execute(
        "DELETE FROM Bookmarks WHERE case_id = ? AND user_id = ? AND evidence_id = ?",
        (case_id, current_user.id, evidence_id),
    )
    return {"bookmarked": False}
