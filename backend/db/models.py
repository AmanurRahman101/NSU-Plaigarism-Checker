from sqlalchemy import Column, Integer, String, Float, Text, DateTime, Boolean, ForeignKey
from sqlalchemy.sql import func
from db.database import Base


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    nsu_id = Column(String, unique=True, index=True, nullable=False)
    full_name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    role = Column(String, default="user")  # "admin" or "user"
    is_owner = Column(Boolean, default=False)  # True only for the first account
    created_at = Column(DateTime, server_default=func.now())


class CheckReport(Base):
    __tablename__ = "check_reports"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    document_name = Column(String, nullable=False)
    overall_plagiarism_percent = Column(Float, nullable=False)
    total_pages = Column(Integer, nullable=False)
    total_sentences = Column(Integer, nullable=False)
    total_flagged = Column(Integer, nullable=False)
    check_mode = Column(String, nullable=False, default="single")
    bulk_run_id = Column(String, nullable=True)
    checked_pdf_path = Column(String, nullable=True)
    checked_pdf_filename = Column(String, nullable=True)
    report_json = Column(Text, nullable=False)  # Full JSON report
    created_at = Column(DateTime, server_default=func.now())


class BackgroundJob(Base):
    __tablename__ = "background_jobs"

    id = Column(Integer, primary_key=True, index=True)
    job_id = Column(String, unique=True, index=True, nullable=False)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    job_type = Column(String, nullable=False)  # check_pdf | check_text | check_bulk | reference_upload
    status = Column(String, nullable=False, default="queued")  # queued | running | completed | failed | cancelled
    progress_current = Column(Integer, nullable=False, default=0)
    progress_total = Column(Integer, nullable=False, default=1)
    message = Column(String, nullable=True)
    payload_json = Column(Text, nullable=True)
    result_json = Column(Text, nullable=True)
    error_text = Column(Text, nullable=True)
    created_at = Column(DateTime, server_default=func.now())
    updated_at = Column(DateTime, server_default=func.now(), onupdate=func.now())
    started_at = Column(DateTime, nullable=True)
    finished_at = Column(DateTime, nullable=True)
