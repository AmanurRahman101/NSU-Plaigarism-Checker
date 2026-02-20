from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


# ── Auth ──────────────────────────────────────────────────────────

class UserRegister(BaseModel):
    nsu_id: str
    full_name: str
    email: str
    password: str


class UserLogin(BaseModel):
    nsu_id: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: int
    nsu_id: str
    full_name: str
    email: str
    role: str


class UserInfo(BaseModel):
    id: int
    nsu_id: str
    full_name: str
    email: str
    role: str
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True


# ── Plagiarism Report ────────────────────────────────────────────

class SentenceMatch(BaseModel):
    test_sentence: str
    source_text: str
    source_file: str
    source_page: int
    similarity: float
    label: str
    ai_explanation: Optional[str] = None


class PageResult(BaseModel):
    page: int
    total_sentences: int
    flagged_sentences: int
    high_similarity: int
    moderate_similarity: int
    matches: List[SentenceMatch]


class PlagiarismReport(BaseModel):
    document_name: str
    total_pages: int
    total_sentences: int
    total_flagged: int
    overall_plagiarism_percent: float
    pages: List[PageResult]


# ── Check History ────────────────────────────────────────────────

class CheckHistoryItem(BaseModel):
    id: int
    document_name: str
    overall_plagiarism_percent: float
    total_pages: int
    total_sentences: int
    total_flagged: int
    created_at: datetime

    class Config:
        from_attributes = True


class CheckHistoryDetail(BaseModel):
    id: int
    document_name: str
    overall_plagiarism_percent: float
    total_pages: int
    total_sentences: int
    total_flagged: int
    report_json: str
    created_at: datetime

    class Config:
        from_attributes = True


# ── Upload ───────────────────────────────────────────────────────

class UploadResponse(BaseModel):
    message: str
    chunks_added: int
