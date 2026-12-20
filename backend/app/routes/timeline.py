import sqlite3
from fastapi import APIRouter, Depends, HTTPException

from app.database.db import get_db
from app.rag.pipeline import extract_timeline_from_evidence
from app.schemas.auth import UserPublic
from app.services.auth_service import ensure_case_access, get_current_user

router = APIRouter(tags=["Timeline"])


def _fetch_timeline(db: sqlite3.Connection, case_id: int) -> list[dict]:
    rows = db.execute(
        """
        SELECT t.id, t.case_id, t.event_date, t.event_time, t.description,
               t.evidence_id, t.is_uncertain,
               e.evidence_code, e.filename
        FROM TimelineEvents t
        JOIN Evidence e ON e.id = t.evidence_id
        WHERE t.case_id = ?
        ORDER BY t.event_date ASC, t.id ASC
        """,
        (case_id,),
    ).fetchall()
    return [dict(r) for r in rows]


@router.get("/api/cases/{case_id}/timeline")
def get_case_timeline(
    case_id: int,
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    ensure_case_access(db, current_user, case_id)
    return _fetch_timeline(db, case_id)


@router.post("/api/cases/{case_id}/timeline/extract")
def extract_case_timeline(
    case_id: int,
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    ensure_case_access(db, current_user, case_id)
    ev_rows = [
        dict(r)
        for r in db.execute(
            """
            SELECT e.id, e.evidence_code, e.filename,
                   GROUP_CONCAT(ec.text, ' ') AS text
            FROM Evidence e
            JOIN EvidenceChunks ec ON ec.evidence_id = e.id
            WHERE e.case_id = ? AND e.processing_status = 'indexed'
            GROUP BY e.id
            ORDER BY e.id ASC
            """,
            (case_id,),
        ).fetchall()
    ]
    if not ev_rows:
        return []

    valid_ev_ids = {r["id"] for r in ev_rows}
    default_ev_id = ev_rows[0]["id"]

    try:
        extracted = extract_timeline_from_evidence(case_id, ev_rows)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Timeline extraction error: {exc}")

    db.execute("DELETE FROM TimelineEvents WHERE case_id = ?", (case_id,))
    for item in extracted:
        ev_id = item.get("evidence_id")
        if ev_id not in valid_ev_ids:
            ev_id = default_ev_id
        db.execute(
            """
            INSERT INTO TimelineEvents (case_id, event_date, event_time, description, evidence_id, is_uncertain)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                case_id,
                str(item.get("event_date") or "Unspecified Date"),
                item.get("event_time"),
                str(item.get("description") or "").strip(),
                ev_id,
                1 if item.get("is_uncertain") else 0,
            ),
        )
    db.commit()
    return _fetch_timeline(db, case_id)
