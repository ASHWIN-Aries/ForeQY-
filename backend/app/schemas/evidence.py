from pydantic import BaseModel
from typing import Optional

EVIDENCE_CATEGORIES = [
    "Witness Statement",
    "Investigation Report",
    "Communication Record",
    "Activity Log",
    "Incident Report",
    "Interview Transcript",
    "Supporting Document",
]


class EvidenceOut(BaseModel):
    id: int
    evidence_code: str
    case_id: int
    filename: str
    category: str
    file_path: str
    file_size: int
    page_count: Optional[int] = None
    processing_status: str
    error_message: Optional[str] = None
    uploaded_by: Optional[int] = None
    uploaded_at: str
    case_code: Optional[str] = None
    case_title: Optional[str] = None


class EvidenceChunkOut(BaseModel):
    id: int
    chunk_index: int
    page_number: Optional[int] = None
    text: str


class EvidenceDetailOut(EvidenceOut):
    chunks: list[EvidenceChunkOut] = []
    extracted_text: str = ""
