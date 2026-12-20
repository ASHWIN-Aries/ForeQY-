from pydantic import BaseModel, Field
from typing import Literal, Optional

CaseStatus = Literal["Open", "Under Review", "Closed"]


class CaseCreate(BaseModel):
    case_code: Optional[str] = Field(default=None, max_length=32)
    title: str = Field(..., min_length=2, max_length=200)
    description: str = Field(default="", max_length=4000)
    category: str = Field(default="General Investigation", max_length=100)
    status: CaseStatus = "Open"
    assigned_user_ids: list[int] = Field(default_factory=list)


class CaseUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=200)
    description: Optional[str] = Field(default=None, max_length=4000)
    category: Optional[str] = Field(default=None, max_length=100)
    status: Optional[CaseStatus] = None
    assigned_user_ids: Optional[list[int]] = None


class AssignedUser(BaseModel):
    id: int
    name: str
    email: str
    role: str


class CaseOut(BaseModel):
    id: int
    case_code: str
    title: str
    description: str
    category: str
    status: CaseStatus
    created_at: str
    updated_at: str
    assigned_investigators: Optional[str] = None
    assigned_users: list[AssignedUser] = Field(default_factory=list)
    evidence_count: int = 0
    conversation_count: int = 0
