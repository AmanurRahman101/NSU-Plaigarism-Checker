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
