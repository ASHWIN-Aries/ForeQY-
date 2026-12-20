from datetime import datetime, timedelta, timezone
from typing import Optional
import uuid
import bcrypt
import jwt
import sqlite3
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.config import settings
from app.database.db import get_db
from app.schemas.auth import RoleType, UserPublic

security = HTTPBearer(auto_error=False)
_REVOKED_TOKENS: set[str] = set()


def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")


def verify_password(plain_password: str, password_hash: str) -> bool:
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), password_hash.encode("utf-8"))
    except Exception:
        return False


def create_access_token(user_id: int, role: str) -> str:
    now = datetime.now(timezone.utc)
    expire = now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    payload = {
        "sub": str(user_id),
        "role": role,
        "jti": uuid.uuid4().hex,
        "iat": int(now.timestamp()),
        "exp": int(expire.timestamp()),
    }
    return jwt.encode(payload, settings.APP_SECRET, algorithm=settings.JWT_ALGORITHM)


def revoke_token(token: str) -> None:
    _REVOKED_TOKENS.add(token)


def row_to_user_public(row: sqlite3.Row) -> UserPublic:
    return UserPublic(
        id=row["id"],
        name=row["name"],
        email=row["email"],
        username=row["username"],
        role=row["role"],
        created_at=row["created_at"],
    )


def authenticate_user(conn: sqlite3.Connection, identifier: str, password: str) -> Optional[sqlite3.Row]:
    ident = identifier.strip().lower()
    row = conn.execute(
        "SELECT * FROM Users WHERE lower(email) = ? OR lower(username) = ?",
        (ident, ident),
    ).fetchone()
    if not row:
        return None
    if not verify_password(password, row["password_hash"]):
        return None
    return row


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
    db: sqlite3.Connection = Depends(get_db),
) -> UserPublic:
    if not credentials or not credentials.credentials:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication credentials were not provided.",
        )
    token = credentials.credentials
    if token in _REVOKED_TOKENS:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session has been logged out. Please sign in again.",
        )
    try:
        payload = jwt.decode(token, settings.APP_SECRET, algorithms=[settings.JWT_ALGORITHM])
        user_id = int(payload.get("sub", 0))
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Session expired. Please sign in again.",
        )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid authentication token.",
        )

    row = db.execute("SELECT * FROM Users WHERE id = ?", (user_id,)).fetchone()
    if not row:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User account not found.",
        )
    return row_to_user_public(row)


def require_roles(*allowed_roles: RoleType):
    def _role_guard(current_user: UserPublic = Depends(get_current_user)) -> UserPublic:
        if current_user.role not in allowed_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Role '{current_user.role}' is not authorized to perform this action.",
            )
        return current_user

    return _role_guard


def ensure_case_access(db: sqlite3.Connection, user: UserPublic, case_id: int) -> sqlite3.Row:
    case_row = db.execute("SELECT * FROM Cases WHERE id = ?", (case_id,)).fetchone()
    if not case_row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found.")

    if user.role == "Administrator":
        return case_row

    assigned = db.execute(
        "SELECT 1 FROM CaseAssignments WHERE case_id = ? AND user_id = ?",
        (case_id, user.id),
    ).fetchone()
    if not assigned:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not assigned to this case.",
        )
    return case_row
