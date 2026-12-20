import json
import sqlite3
from fastapi import APIRouter, Depends, HTTPException, status

from pydantic import BaseModel
from typing import Any
from app.database.db import get_db
from app.rag.pipeline import (
    compare_case_evidence,
    detect_evidence_gaps,
    extract_relationship_graph,
    generate_case_summary,
    run_rag_query,
)
from app.schemas.ai import AIQueryRequest, AIQueryResponse, CitationOut
from app.schemas.auth import UserPublic
from app.services.auth_service import ensure_case_access, get_current_user

router = APIRouter(prefix="/api/ai", tags=["ForeQY AI"])


@router.post("/query", response_model=AIQueryResponse)
def query_evidence(
    payload: AIQueryRequest,
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    ensure_case_access(db, current_user, payload.case_id)

    conv_id = payload.conversation_id
    if conv_id is not None:
        conv = db.execute("SELECT * FROM Conversations WHERE id = ?", (conv_id,)).fetchone()
        if not conv or conv["case_id"] != payload.case_id:
            raise HTTPException(status_code=404, detail="Conversation not found for this case.")
        if current_user.role != "Administrator" and conv["user_id"] != current_user.id:
            raise HTTPException(status_code=403, detail="Not authorized for this conversation.")
    else:
        title = payload.question.strip()[:60]
        cur = db.execute(
            "INSERT INTO Conversations (user_id, case_id, title) VALUES (?, ?, ?)",
            (current_user.id, payload.case_id, title),
        )
        conv_id = cur.lastrowid

    history: list[dict[str, str]] = []
    if conv_id is not None:
        hist_rows = db.execute(
            "SELECT role, content, citations FROM Messages WHERE conversation_id = ? ORDER BY id DESC LIMIT 10",
            (conv_id,),
        ).fetchall()
        for r in reversed(hist_rows):
            content_txt = r["content"]
            if r["role"] == "assistant" and r["citations"]:
                try:
                    cits = json.loads(r["citations"])
                    doc_names = ", ".join(dict.fromkeys(c.get("filename", "") for c in cits if c.get("filename")))
                    if doc_names:
                        content_txt += f" [Cited Sources: {doc_names}]"
                except Exception:
                    pass
            history.append({"role": r["role"], "content": content_txt})

    try:
        result = run_rag_query(
            case_id=payload.case_id,
            question=payload.question.strip(),
            db=db,
            history=history,
            response_mode=payload.response_mode,
        )
    except RuntimeError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(exc),
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"ForeQY AI service error: {exc}",
        )

    # Save user question + assistant response in SQLite
    db.execute(
        "INSERT INTO Messages (conversation_id, role, content) VALUES (?, 'user', ?)",
        (conv_id, payload.question.strip()),
    )
    cur_asst = db.execute(
        """
        INSERT INTO Messages (conversation_id, role, content, supporting_evidence, citations, evidence_status)
        VALUES (?, 'assistant', ?, ?, ?, ?)
        """,
        (
            conv_id,
            result["answer"],
            json.dumps(result["supporting_evidence"]),
            json.dumps(result["citations"]),
            result["evidence_status"],
        ),
    )
    db.execute(
        "UPDATE Conversations SET updated_at = datetime('now') WHERE id = ?",
        (conv_id,),
    )
    db.commit()

    return AIQueryResponse(
        conversation_id=conv_id,
        message_id=cur_asst.lastrowid,
        case_id=payload.case_id,
        answer=result["answer"],
        supporting_evidence=result["supporting_evidence"],
        citations=[CitationOut(**c) for c in result["citations"]],
        evidence_status=result["evidence_status"],
        suggested_followups=result.get("suggested_followups", []),
    )


class CaseAIRequest(BaseModel):
    case_id: int


def _load_case_evidence_texts(db: sqlite3.Connection, case_id: int) -> list[dict]:
    rows = db.execute(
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
    return [dict(r) for r in rows]


@router.post("/summary")
def case_summary(
    payload: CaseAIRequest,
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    case_row = ensure_case_access(db, current_user, payload.case_id)
    ev_rows = _load_case_evidence_texts(db, payload.case_id)
    try:
        summary = generate_case_summary(payload.case_id, case_row["title"], ev_rows)
        db.execute(
            """
            INSERT INTO CaseSummaries (case_id, summary_json, updated_by, updated_at)
            VALUES (?, ?, ?, datetime('now'))
            ON CONFLICT(case_id) DO UPDATE SET
              summary_json = excluded.summary_json,
              updated_by = excluded.updated_by,
              updated_at = datetime('now')
            """,
            (payload.case_id, json.dumps(summary), current_user.id),
        )
        return summary
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Summary generation error: {exc}")


class SummarySaveRequest(BaseModel):
    case_id: int
    summary: dict[str, Any]


@router.get("/summary/{case_id}")
def get_saved_summary(
    case_id: int,
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    ensure_case_access(db, current_user, case_id)
    row = db.execute("SELECT summary_json FROM CaseSummaries WHERE case_id = ?", (case_id,)).fetchone()
    if not row:
        return None
    return json.loads(row["summary_json"])


@router.post("/summary/save")
def save_edited_summary(
    payload: SummarySaveRequest,
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    ensure_case_access(db, current_user, payload.case_id)
    db.execute(
        """
        INSERT INTO CaseSummaries (case_id, summary_json, updated_by, updated_at)
        VALUES (?, ?, ?, datetime('now'))
        ON CONFLICT(case_id) DO UPDATE SET
          summary_json = excluded.summary_json,
          updated_by = excluded.updated_by,
          updated_at = datetime('now')
        """,
        (payload.case_id, json.dumps(payload.summary), current_user.id),
    )
    return {"saved": True, "summary": payload.summary}


@router.post("/compare")
def compare_evidence(
    payload: CaseAIRequest,
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    ensure_case_access(db, current_user, payload.case_id)
    ev_rows = _load_case_evidence_texts(db, payload.case_id)
    try:
        return compare_case_evidence(payload.case_id, ev_rows)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Comparison error: {exc}")


@router.post("/gaps")
def evidence_gaps(
    payload: CaseAIRequest,
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    ensure_case_access(db, current_user, payload.case_id)
    ev_rows = _load_case_evidence_texts(db, payload.case_id)
    try:
        return detect_evidence_gaps(payload.case_id, ev_rows)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Gap detection error: {exc}")


@router.post("/graph")
def evidence_relationship_graph(
    payload: CaseAIRequest,
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    ensure_case_access(db, current_user, payload.case_id)
    ev_rows = _load_case_evidence_texts(db, payload.case_id)
    try:
        return extract_relationship_graph(payload.case_id, ev_rows)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Relationship graph error: {exc}")
