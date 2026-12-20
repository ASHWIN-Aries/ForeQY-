import sqlite3
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.database.db import get_db
from app.schemas.auth import RoleType, UserPublic
from app.services.auth_service import hash_password, require_roles, row_to_user_public

router = APIRouter(prefix="/api/admin", tags=["Administration"])


class AdminCreateUser(BaseModel):
    name: str = Field(..., min_length=2, max_length=120)
    email: str = Field(..., min_length=4, max_length=160)
    username: str = Field(..., min_length=2, max_length=80)
    password: str = Field(..., min_length=6, max_length=120)
    role: RoleType


@router.get("/overview")
def get_admin_realtime_overview(
    current_user: UserPublic = Depends(require_roles("Administrator")),
    db: sqlite3.Connection = Depends(get_db),
):
    total_users = db.execute("SELECT COUNT(*) AS cnt FROM Users").fetchone()["cnt"]
    total_cases = db.execute("SELECT COUNT(*) AS cnt FROM Cases").fetchone()["cnt"]
    open_cases = db.execute("SELECT COUNT(*) AS cnt FROM Cases WHERE status != 'Closed'").fetchone()["cnt"]
    total_evidence = db.execute("SELECT COUNT(*) AS cnt FROM Evidence").fetchone()["cnt"]
    total_chunks = db.execute("SELECT COUNT(*) AS cnt FROM EvidenceChunks").fetchone()["cnt"]
    total_queries = db.execute("SELECT COUNT(*) AS cnt FROM Messages WHERE role = 'user'").fetchone()["cnt"]
    total_timeline = db.execute("SELECT COUNT(*) AS cnt FROM TimelineEvents").fetchone()["cnt"]
    total_notes = db.execute("SELECT COUNT(*) AS cnt FROM Notes").fetchone()["cnt"]
    total_bookmarks = db.execute("SELECT COUNT(*) AS cnt FROM Bookmarks").fetchone()["cnt"]

    processing_breakdown = [
        dict(r)
        for r in db.execute(
            "SELECT processing_status AS status, COUNT(*) AS count FROM Evidence GROUP BY processing_status"
        ).fetchall()
    ]

    case_status_breakdown = [
        dict(r)
        for r in db.execute(
            "SELECT status, COUNT(*) AS count FROM Cases GROUP BY status"
        ).fetchall()
    ]

    users = [
        {
            **row_to_user_public(r).model_dump(),
            "assigned_cases": db.execute(
                "SELECT COUNT(*) AS cnt FROM CaseAssignments WHERE user_id = ?", (r["id"],)
            ).fetchone()["cnt"],
        }
        for r in db.execute("SELECT * FROM Users ORDER BY id ASC").fetchall()
    ]

    recent_activity = []
    for ev in db.execute(
        """
        SELECT e.filename, e.evidence_code, e.processing_status, e.uploaded_at AS ts, c.case_code
        FROM Evidence e JOIN Cases c ON c.id = e.case_id
        ORDER BY e.uploaded_at DESC LIMIT 6
        """
    ).fetchall():
        recent_activity.append(
            {
                "type": "evidence",
                "label": f"Evidence {ev['evidence_code']} ({ev['filename']}) — {ev['processing_status']}",
                "case_code": ev["case_code"],
                "timestamp": ev["ts"],
            }
        )

    for q in db.execute(
        """
        SELECT m.content, m.created_at AS ts, c.case_code, u.name AS user_name
        FROM Messages m
        JOIN Conversations conv ON conv.id = m.conversation_id
        JOIN Cases c ON c.id = conv.case_id
        JOIN Users u ON u.id = conv.user_id
        WHERE m.role = 'user'
        ORDER BY m.created_at DESC LIMIT 6
        """
    ).fetchall():
        recent_activity.append(
            {
                "type": "query",
                "label": f"{q['user_name']}: \"{q['content'][:70]}\"",
                "case_code": q["case_code"],
                "timestamp": q["ts"],
            }
        )

    recent_activity.sort(key=lambda x: x["timestamp"], reverse=True)

    return {
        "server_time": datetime.now(timezone.utc).isoformat(),
        "metrics": {
            "total_users": total_users,
            "total_cases": total_cases,
            "open_cases": open_cases,
            "total_evidence": total_evidence,
            "total_chunks": total_chunks,
            "total_queries": total_queries,
            "total_timeline_events": total_timeline,
            "total_saved_findings": total_notes + total_bookmarks,
        },
        "processing_breakdown": processing_breakdown,
        "case_status_breakdown": case_status_breakdown,
        "users": users,
        "recent_activity": recent_activity[:10],
    }


@router.post("/users", status_code=status.HTTP_201_CREATED)
def admin_create_user(
    payload: AdminCreateUser,
    current_user: UserPublic = Depends(require_roles("Administrator")),
    db: sqlite3.Connection = Depends(get_db),
):
    existing = db.execute(
        "SELECT id FROM Users WHERE lower(email) = ? OR lower(username) = ?",
        (payload.email.strip().lower(), payload.username.strip().lower()),
    ).fetchone()
    if existing:
        raise HTTPException(status_code=400, detail="Email or username already exists.")

    cur = db.execute(
        """
        INSERT INTO Users (name, email, username, password_hash, role)
        VALUES (?, ?, ?, ?, ?)
        """,
        (
            payload.name.strip(),
            payload.email.strip().lower(),
            payload.username.strip().lower(),
            hash_password(payload.password),
            payload.role,
        ),
    )
    row = db.execute("SELECT * FROM Users WHERE id = ?", (cur.lastrowid,)).fetchone()
    return row_to_user_public(row)
