import json
import sqlite3
from fastapi import APIRouter, Depends, HTTPException, status

from app.database.db import get_db
from app.schemas.ai import CitationOut, ConversationCreate, ConversationOut, ConversationUpdate, MessageOut
from app.schemas.auth import UserPublic
from app.services.auth_service import ensure_case_access, get_current_user

router = APIRouter(tags=["Conversations"])


def _load_messages(db: sqlite3.Connection, conversation_id: int) -> list[MessageOut]:
    rows = db.execute(
        "SELECT * FROM Messages WHERE conversation_id = ? ORDER BY id ASC",
        (conversation_id,),
    ).fetchall()
    result: list[MessageOut] = []
    for r in rows:
        try:
            supp = json.loads(r["supporting_evidence"] or "[]")
        except Exception:
            supp = []
        try:
            cits_raw = json.loads(r["citations"] or "[]")
            cits = [CitationOut(**c) for c in cits_raw]
        except Exception:
            cits = []
        result.append(
            MessageOut(
                id=r["id"],
                conversation_id=r["conversation_id"],
                role=r["role"],
                content=r["content"],
                supporting_evidence=supp,
                citations=cits,
                evidence_status=r["evidence_status"],
                created_at=r["created_at"],
            )
        )
    return result


@router.get("/api/cases/{case_id}/conversations", response_model=list[ConversationOut])
def list_case_conversations(
    case_id: int,
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    ensure_case_access(db, current_user, case_id)
    if current_user.role == "Administrator":
        rows = db.execute(
            "SELECT * FROM Conversations WHERE case_id = ? ORDER BY is_pinned DESC, updated_at DESC, id DESC",
            (case_id,),
        ).fetchall()
    else:
        rows = db.execute(
            "SELECT * FROM Conversations WHERE case_id = ? AND user_id = ? ORDER BY is_pinned DESC, updated_at DESC, id DESC",
            (case_id, current_user.id),
        ).fetchall()
    return [
        ConversationOut(**dict(r), messages=_load_messages(db, r["id"]))
        for r in rows
    ]


@router.post("/api/conversations", response_model=ConversationOut, status_code=status.HTTP_201_CREATED)
def create_conversation(
    payload: ConversationCreate,
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    ensure_case_access(db, current_user, payload.case_id)
    title = (payload.title or "New Investigation Query").strip()
    cur = db.execute(
        "INSERT INTO Conversations (user_id, case_id, title) VALUES (?, ?, ?)",
        (current_user.id, payload.case_id, title),
    )
    conv_id = cur.lastrowid
    row = db.execute("SELECT * FROM Conversations WHERE id = ?", (conv_id,)).fetchone()
    return ConversationOut(**dict(row), messages=[])


@router.get("/api/conversations/{conversation_id}", response_model=ConversationOut)
def get_conversation(
    conversation_id: int,
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    row = db.execute("SELECT * FROM Conversations WHERE id = ?", (conversation_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    ensure_case_access(db, current_user, row["case_id"])
    if current_user.role != "Administrator" and row["user_id"] != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied to this conversation.")
    return ConversationOut(**dict(row), messages=_load_messages(db, conversation_id))


@router.patch("/api/conversations/{conversation_id}", response_model=ConversationOut)
def update_conversation(
    conversation_id: int,
    payload: ConversationUpdate,
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    row = db.execute("SELECT * FROM Conversations WHERE id = ?", (conversation_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    ensure_case_access(db, current_user, row["case_id"])
    if current_user.role != "Administrator" and row["user_id"] != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied to this conversation.")

    new_title = payload.title.strip() if payload.title is not None else row["title"]
    new_pinned = (1 if payload.is_pinned else 0) if payload.is_pinned is not None else row["is_pinned"]
    db.execute(
        "UPDATE Conversations SET title = ?, is_pinned = ? WHERE id = ?",
        (new_title, new_pinned, conversation_id),
    )
    updated = db.execute("SELECT * FROM Conversations WHERE id = ?", (conversation_id,)).fetchone()
    return ConversationOut(**dict(updated), messages=_load_messages(db, conversation_id))


@router.delete("/api/conversations/{conversation_id}")
def delete_conversation(
    conversation_id: int,
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    row = db.execute("SELECT * FROM Conversations WHERE id = ?", (conversation_id,)).fetchone()
    if not row:
        raise HTTPException(status_code=404, detail="Conversation not found.")
    ensure_case_access(db, current_user, row["case_id"])
    if current_user.role != "Administrator" and row["user_id"] != current_user.id:
        raise HTTPException(status_code=403, detail="Access denied to this conversation.")
    db.execute("DELETE FROM Conversations WHERE id = ?", (conversation_id,))
    return {"message": "Conversation deleted."}
