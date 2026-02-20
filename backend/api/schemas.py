from pydantic import BaseModel
from typing import Optional, List


# ── Auth ──────────────────────────────────────────────────────────

class UserRegister(BaseModel):
    username: str
    password: str
    role: str = "user"


class UserLogin(BaseModel):
    username: str
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user_id: int
    username: str
    role: str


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


# ── Upload ───────────────────────────────────────────────────────

class UploadResponse(BaseModel):
    message: str
    chunks_added: int
