from pydantic import BaseModel, field_validator
from typing import Optional, List
from datetime import datetime, timezone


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
    is_central_admin: bool = False
    is_owner: bool = False


class UserInfo(BaseModel):
    id: int
    nsu_id: str
    full_name: str
    email: str
    role: str
    is_owner: bool = False
    created_at: Optional[datetime] = None

    @field_validator("created_at", mode="before")
    @classmethod
    def _ensure_utc(cls, v: datetime | None) -> datetime | None:
        if isinstance(v, datetime) and v.tzinfo is None:
            return v.replace(tzinfo=timezone.utc)
        return v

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
    report_id: Optional[int] = None


# ── Check History ────────────────────────────────────────────────

class CheckHistoryItem(BaseModel):
    id: int
    document_name: str
    overall_plagiarism_percent: float
    total_pages: int
    total_sentences: int
    total_flagged: int
    created_at: datetime

    @field_validator("created_at", mode="before")
    @classmethod
    def _ensure_utc(cls, v: datetime) -> datetime:
        if isinstance(v, datetime) and v.tzinfo is None:
            return v.replace(tzinfo=timezone.utc)
        return v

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

    @field_validator("created_at", mode="before")
    @classmethod
    def _ensure_utc(cls, v: datetime) -> datetime:
        if isinstance(v, datetime) and v.tzinfo is None:
            return v.replace(tzinfo=timezone.utc)
        return v

    class Config:
        from_attributes = True


# ── Upload ───────────────────────────────────────────────────────

class UploadResponse(BaseModel):
    message: str
    chunks_added: int
