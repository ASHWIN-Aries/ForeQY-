from pydantic import BaseModel, Field
from typing import Literal, Optional

EvidenceStatus = Literal[
    "Supported by evidence",
    "Partially supported",
    "Conflicting evidence",
    "Insufficient evidence",
]


class CitationOut(BaseModel):
    evidence_id: int
    evidence_code: Optional[str] = None
    filename: str
    page_number: Optional[int] = None
    excerpt: str


class AIQueryRequest(BaseModel):
    case_id: int
    question: str = Field(..., min_length=2, max_length=2000)
    conversation_id: Optional[int] = None
    response_mode: Literal["balanced", "concise", "detailed", "compare"] = "balanced"


class AIQueryResponse(BaseModel):
    conversation_id: int
    message_id: int
    case_id: int
    answer: str
    supporting_evidence: list[str] = Field(default_factory=list)
    citations: list[CitationOut] = Field(default_factory=list)
    evidence_status: EvidenceStatus
    suggested_followups: list[str] = Field(default_factory=list)


class ConversationCreate(BaseModel):
    case_id: int
    title: Optional[str] = None


class ConversationUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=160)
    is_pinned: Optional[bool] = None


class MessageOut(BaseModel):
    id: int
    conversation_id: int
    role: Literal["user", "assistant"]
    content: str
    supporting_evidence: list[str] = Field(default_factory=list)
    citations: list[CitationOut] = Field(default_factory=list)
    evidence_status: Optional[str] = None
    suggested_followups: list[str] = Field(default_factory=list)
    created_at: str


class ConversationOut(BaseModel):
    id: int
    user_id: int
    case_id: int
    title: str
    is_pinned: int = 0
    updated_at: Optional[str] = None
    created_at: str
    messages: list[MessageOut] = Field(default_factory=list)
