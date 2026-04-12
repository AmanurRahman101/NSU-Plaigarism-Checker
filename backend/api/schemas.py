from pydantic import BaseModel, Field, field_validator
from typing import Optional, List
from datetime import datetime, timezone


# ── Auth ──────────────────────────────────────────────────────────

class _NsuIdValidationMixin(BaseModel):
    @field_validator("nsu_id", check_fields=False)
    @classmethod
    def _validate_nsu_id(cls, value: str) -> str:
        if not value.isdigit() or len(value) != 10:
            raise ValueError("NSU ID must be exactly 10 digits")
        return value

class UserRegister(_NsuIdValidationMixin):
    nsu_id: str
    full_name: str
    email: str
    password: str


class UserLogin(_NsuIdValidationMixin):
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

class MatchSourceCandidate(BaseModel):
    source_id: str
    source_number: int
    source_color: str
    source_file: str
    source_page: int
    source_dataset: str
    similarity: float
    source_text: str


class SourceSummary(BaseModel):
    source_id: str
    source_number: int
    source_color: str
    source_file: str
    source_dataset: str
    matched_sentences: int
    matched_pages: List[int]
    contribution_percent: float
    average_similarity: float
    highest_similarity: float
    preview_text: str


class SentenceMatch(BaseModel):
    match_id: str
    sentence_index: int
    test_sentence: str
    source_text: str
    source_id: str
    source_number: int
    source_color: str
    source_dataset: str
    source_file: str
    source_page: int
    similarity: float
    label: str
    ai_explanation: Optional[str] = None
    alternatives: List[MatchSourceCandidate] = Field(default_factory=list)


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
    source_overview: List[SourceSummary] = Field(default_factory=list)
    all_sources: List[SourceSummary] = Field(default_factory=list)
    pages: List[PageResult]


# ── Check History ────────────────────────────────────────────────

class CheckHistoryItem(BaseModel):
    id: int
    document_name: str
    overall_plagiarism_percent: float
    total_pages: int
    total_sentences: int
    total_flagged: int
    check_mode: str = "single"
    bulk_run_id: Optional[str] = None
    checked_pdf_filename: Optional[str] = None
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
    check_mode: str = "single"
    bulk_run_id: Optional[str] = None
    checked_pdf_filename: Optional[str] = None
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


class BackgroundJobItem(BaseModel):
    job_id: str
    job_type: str
    status: str
    progress_current: int
    progress_total: int
    payload_json: Optional[str] = None
    message: Optional[str] = None
    error_text: Optional[str] = None
    result_json: Optional[str] = None
    created_at: datetime
    updated_at: Optional[datetime] = None
    started_at: Optional[datetime] = None
    finished_at: Optional[datetime] = None

    @field_validator("created_at", "updated_at", "finished_at", "started_at", mode="before")
    @classmethod
    def _ensure_dt_utc(cls, v: datetime | None) -> datetime | None:
        if isinstance(v, datetime) and v.tzinfo is None:
            return v.replace(tzinfo=timezone.utc)
        return v

    class Config:
        from_attributes = True

class QueuedJobSummary(BaseModel):
    id: str
    filename: Optional[str] = None
    created_at: datetime
    queue_position: int

class JobSummaryResponse(BaseModel):
    running_job: Optional[BackgroundJobItem] = None
    queued_count: int
    queued_jobs: list[QueuedJobSummary]

class JobCreationResponse(BackgroundJobItem):
    queue_position: int
    has_running_job_for_user: bool
