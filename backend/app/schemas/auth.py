from pydantic import BaseModel, Field
from typing import Literal

RoleType = Literal["Administrator", "Investigator", "Evidence Analyst", "Case Reviewer"]


class LoginRequest(BaseModel):
    identifier: str = Field(..., min_length=1, description="Email or username")
    password: str = Field(..., min_length=1)


class UserPublic(BaseModel):
    id: int
    name: str
    email: str
    username: str
    role: RoleType
    created_at: str


class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserPublic
