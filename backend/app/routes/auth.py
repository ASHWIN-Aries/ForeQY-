import sqlite3
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.database.db import get_db
from app.schemas.auth import LoginRequest, LoginResponse, UserPublic
from app.services.auth_service import (
    authenticate_user,
    create_access_token,
    get_current_user,
    revoke_token,
    row_to_user_public,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])
_bearer = HTTPBearer(auto_error=False)


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest, db: sqlite3.Connection = Depends(get_db)):
    user_row = authenticate_user(db, payload.identifier, payload.password)
    if not user_row:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email/username or password.",
        )
    token = create_access_token(user_row["id"], user_row["role"])
    return LoginResponse(
        access_token=token,
        user=row_to_user_public(user_row),
    )


@router.post("/logout")
def logout(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(_bearer),
    current_user: UserPublic = Depends(get_current_user),
):
    if credentials and credentials.credentials:
        revoke_token(credentials.credentials)
    return {"message": f"User {current_user.username} logged out successfully."}


@router.get("/me", response_model=UserPublic)
def me(current_user: UserPublic = Depends(get_current_user)):
    return current_user


@router.get("/users", response_model=list[UserPublic])
def list_users(
    current_user: UserPublic = Depends(get_current_user),
    db: sqlite3.Connection = Depends(get_db),
):
    rows = db.execute("SELECT * FROM Users ORDER BY id ASC").fetchall()
    return [row_to_user_public(r) for r in rows]
