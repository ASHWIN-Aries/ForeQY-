import sqlite3
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.database.db import get_db
from app.schemas.auth import UserPublic
from app.schemas.cases import AssignedUser, CaseCreate, CaseOut, CaseUpdate
from app.services.auth_service import ensure_case_access, get_current_user, require_roles

router = APIRouter(prefix="/api/cases", tags=["Cases"])


def _build_case_out(db: sqlite3.Connection, row: sqlite3.Row) -> CaseOut:
    assigned_rows = db.execute(
        """
        SELECT u.id, u.name, u.email, u.role
        FROM CaseAssignments ca
        JOIN Users u ON u.id = ca.user_id
        WHERE ca.case_id = ?
        ORDER BY u.id ASC
        """,
        (row["id"],),
    ).fetchall()
    assigned_users = [AssignedUser(**dict(r)) for r in assigned_rows]
    ev_cnt = db.execute(
        "SELECT COUNT(*) AS cnt FROM Evidence WHERE case_id = ?", (row["id"],)
    ).fetchone()["cnt"]
    conv_cnt = db.execute(
        "SELECT COUNT(*) AS cnt FROM Conversations WHERE case_id = ?", (row["id"],)
    ).fetchone()["cnt"]

    return CaseOut(
        id=row["id"],
        case_code=row["case_code"],
        title=row["title"],
        description=row["description"],
        category=row["category"],
        status=row["status"],
        created_at=row["created_at"],
        updated_at=row["updated_at"],
        assigned_investigators=", ".join(u.name for u in assigned_users) or None,
        assigned_users=assigned_users,
        evidence_count=ev_cnt,
        conversation_count=conv_cnt,
    )


@router.get("", response_model=list[CaseOut])
def list_cases(
    search: Optional[str] = Query(default=None),
    status_filter: Optional[str] = Query(default=None, alias="status"),
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    query = "SELECT c.* FROM Cases c "
    params: list = []
    conditions: list[str] = []

    if current_user.role != "Administrator":
        query += "JOIN CaseAssignments ca ON ca.case_id = c.id "
        conditions.append("ca.user_id = ?")
        params.append(current_user.id)

    if status_filter and status_filter != "All":
        conditions.append("c.status = ?")
        params.append(status_filter)

    if search and search.strip():
        like = f"%{search.strip()}%"
        conditions.append("(c.case_code LIKE ? OR c.title LIKE ? OR c.description LIKE ? OR c.category LIKE ?)")
        params.extend([like, like, like, like])

    if conditions:
        query += "WHERE " + " AND ".join(conditions) + " "
    query += "ORDER BY c.updated_at DESC, c.id DESC"

    rows = db.execute(query, params).fetchall()
    return [_build_case_out(db, r) for r in rows]


@router.post("", response_model=CaseOut, status_code=status.HTTP_201_CREATED)
def create_case(
    payload: CaseCreate,
    current_user: UserPublic = Depends(require_roles("Administrator", "Investigator")),
    db: sqlite3.Connection = Depends(get_db),
):
    if payload.case_code and payload.case_code.strip():
        case_code = payload.case_code.strip().upper()
    else:
        next_num = (db.execute("SELECT COALESCE(MAX(id), 0) + 1 AS n FROM Cases").fetchone()["n"])
        case_code = f"CASE-{next_num:03d}"

    existing = db.execute("SELECT id FROM Cases WHERE case_code = ?", (case_code,)).fetchone()
    if existing:
        raise HTTPException(status_code=400, detail=f"Case code '{case_code}' already exists.")

    cur = db.execute(
        """
        INSERT INTO Cases (case_code, title, description, category, status)
        VALUES (?, ?, ?, ?, ?)
        """,
        (case_code, payload.title.strip(), payload.description.strip(), payload.category.strip(), payload.status),
    )
    case_id = cur.lastrowid

    # Assign users
    user_ids = set(payload.assigned_user_ids)
    if current_user.role != "Administrator":
        user_ids.add(current_user.id)

    for uid in user_ids:
        u = db.execute("SELECT id FROM Users WHERE id = ?", (uid,)).fetchone()
        if u:
            db.execute(
                "INSERT OR IGNORE INTO CaseAssignments (case_id, user_id) VALUES (?, ?)",
                (case_id, uid),
            )

    row = db.execute("SELECT * FROM Cases WHERE id = ?", (case_id,)).fetchone()
    return _build_case_out(db, row)


@router.get("/{case_id}", response_model=CaseOut)
def get_case(
    case_id: int,
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    row = ensure_case_access(db, current_user, case_id)
    return _build_case_out(db, row)


@router.put("/{case_id}", response_model=CaseOut)
def update_case(
    case_id: int,
    payload: CaseUpdate,
    current_user: UserPublic = Depends(require_roles("Administrator", "Investigator")),
    db: sqlite3.Connection = Depends(get_db),
):
    row = ensure_case_access(db, current_user, case_id)

    title = payload.title.strip() if payload.title is not None else row["title"]
    description = payload.description.strip() if payload.description is not None else row["description"]
    category = payload.category.strip() if payload.category is not None else row["category"]
    case_status = payload.status if payload.status is not None else row["status"]

    db.execute(
        """
        UPDATE Cases
        SET title = ?, description = ?, category = ?, status = ?, updated_at = datetime('now')
        WHERE id = ?
        """,
        (title, description, category, case_status, case_id),
    )

    if payload.assigned_user_ids is not None:
        if current_user.role != "Administrator":
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only Administrators can reassign cases.",
            )
        db.execute("DELETE FROM CaseAssignments WHERE case_id = ?", (case_id,))
        for uid in set(payload.assigned_user_ids):
            u = db.execute("SELECT id FROM Users WHERE id = ?", (uid,)).fetchone()
            if u:
                db.execute(
                    "INSERT OR IGNORE INTO CaseAssignments (case_id, user_id) VALUES (?, ?)",
                    (case_id, uid),
                )

    updated = db.execute("SELECT * FROM Cases WHERE id = ?", (case_id,)).fetchone()
    return _build_case_out(db, updated)
