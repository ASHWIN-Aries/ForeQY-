import sqlite3
from fastapi import APIRouter, Depends

from app.database.db import get_db
from app.schemas.auth import UserPublic
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("")
def get_dashboard(
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    is_admin = current_user.role == "Administrator"

    if is_admin:
        cases = db.execute(
            """
            SELECT c.*,
                (SELECT GROUP_CONCAT(u.name, ', ')
                 FROM CaseAssignments ca
                 JOIN Users u ON u.id = ca.user_id
                 WHERE ca.case_id = c.id) AS assigned_investigators,
                (SELECT COUNT(*) FROM Evidence e WHERE e.case_id = c.id) AS evidence_count
            FROM Cases c
            ORDER BY c.updated_at DESC
            """
        ).fetchall()
    else:
        cases = db.execute(
            """
            SELECT c.*,
                (SELECT GROUP_CONCAT(u.name, ', ')
                 FROM CaseAssignments ca2
                 JOIN Users u ON u.id = ca2.user_id
                 WHERE ca2.case_id = c.id) AS assigned_investigators,
                (SELECT COUNT(*) FROM Evidence e WHERE e.case_id = c.id) AS evidence_count
            FROM Cases c
            JOIN CaseAssignments ca ON ca.case_id = c.id
            WHERE ca.user_id = ?
            ORDER BY c.updated_at DESC
            """,
            (current_user.id,),
        ).fetchall()

    case_ids = [c["id"] for c in cases]

    if case_ids:
        placeholders = ",".join("?" for _ in case_ids)
        total_evidence = db.execute(
            f"SELECT COUNT(*) AS cnt FROM Evidence WHERE case_id IN ({placeholders})",
            case_ids,
        ).fetchone()["cnt"]

        recent_evidence = db.execute(
            f"""
            SELECT e.id, e.evidence_code, e.case_id, e.filename, e.category,
                   e.processing_status, e.uploaded_at, c.case_code, c.title AS case_title
            FROM Evidence e
            JOIN Cases c ON c.id = e.case_id
            WHERE e.case_id IN ({placeholders})
            ORDER BY e.uploaded_at DESC
            LIMIT 5
            """,
            case_ids,
        ).fetchall()

        category_rows = db.execute(
            f"""
            SELECT category, COUNT(*) AS count
            FROM Evidence
            WHERE case_id IN ({placeholders})
            GROUP BY category
            ORDER BY count DESC
            """,
            case_ids,
        ).fetchall()

        recent_queries = db.execute(
            f"""
            SELECT m.id, m.content AS question, m.created_at,
                   conv.id AS conversation_id, conv.case_id,
                   c.case_code, c.title AS case_title
            FROM Messages m
            JOIN Conversations conv ON conv.id = m.conversation_id
            JOIN Cases c ON c.id = conv.case_id
            WHERE m.role = 'user' AND conv.case_id IN ({placeholders})
              AND (? = 1 OR conv.user_id = ?)
            ORDER BY m.created_at DESC
            LIMIT 5
            """,
            [*case_ids, 1 if is_admin else 0, current_user.id],
        ).fetchall()

        total_queries = db.execute(
            f"""
            SELECT COUNT(*) AS cnt
            FROM Messages m
            JOIN Conversations conv ON conv.id = m.conversation_id
            WHERE m.role = 'user' AND conv.case_id IN ({placeholders})
              AND (? = 1 OR conv.user_id = ?)
            """,
            [*case_ids, 1 if is_admin else 0, current_user.id],
        ).fetchone()["cnt"]

        timeline_events_count = db.execute(
            f"SELECT COUNT(*) AS cnt FROM TimelineEvents WHERE case_id IN ({placeholders})",
            case_ids,
        ).fetchone()["cnt"]

        saved_notes_count = db.execute(
            f"SELECT COUNT(*) AS cnt FROM Notes WHERE case_id IN ({placeholders})",
            case_ids,
        ).fetchone()["cnt"]

        saved_bookmarks_count = db.execute(
            f"SELECT COUNT(*) AS cnt FROM Bookmarks WHERE case_id IN ({placeholders}) AND user_id = ?",
            [*case_ids, current_user.id],
        ).fetchone()["cnt"]

        processing_status_rows = db.execute(
            f"""
            SELECT processing_status AS status, COUNT(*) AS count
            FROM Evidence
            WHERE case_id IN ({placeholders})
            GROUP BY processing_status
            """,
            case_ids,
        ).fetchall()
    else:
        total_evidence = 0
        recent_evidence = []
        category_rows = []
        recent_queries = []
        total_queries = 0
        timeline_events_count = 0
        saved_notes_count = 0
        saved_bookmarks_count = 0
        processing_status_rows = []

    return {
        "stats": {
            "total_assigned_cases": len(cases),
            "total_evidence_documents": total_evidence,
            "recent_ai_queries": total_queries,
            "recently_updated_cases": len([c for c in cases if c["status"] != "Closed"]),
            "extracted_timeline_events": timeline_events_count,
            "saved_findings": saved_notes_count + saved_bookmarks_count,
        },
        "recent_cases": [dict(c) for c in cases[:5]],
        "recent_queries": [dict(q) for q in recent_queries],
        "evidence_overview": {
            "total_documents": total_evidence,
            "categories": [dict(r) for r in category_rows],
            "processing_status": [dict(r) for r in processing_status_rows],
            "recent_files": [dict(f) for f in recent_evidence],
        },
    }
