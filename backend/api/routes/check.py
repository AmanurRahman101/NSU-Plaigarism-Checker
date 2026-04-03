import json
import os
import shutil
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from typing import List

from db.database import get_db
from db.models import User, CheckReport
from api.deps import get_current_user
from api.schemas import PlagiarismReport, CheckHistoryItem, CheckHistoryDetail
from core.comparison import build_chroma_filter, run_plagiarism_check, run_text_plagiarism_check
from config import CHECK_REPORTS_DIR, UPLOADS_DIR

router = APIRouter()

MAX_FILE_SIZE = 20 * 1024 * 1024  # 20 MB
ALLOWED_TYPES = {".pdf"}


def _save_temp(file: UploadFile) -> str:
    os.makedirs(UPLOADS_DIR, exist_ok=True)
    ext = os.path.splitext(file.filename or "upload.pdf")[1]
    temp_name = f"{uuid.uuid4().hex}{ext}"
    temp_path = os.path.join(UPLOADS_DIR, temp_name)
    with open(temp_path, "wb") as f:
        shutil.copyfileobj(file.file, f)
    return temp_path


def _persist_checked_pdf(temp_path: str, report_id: int, original_filename: str | None) -> tuple[str, str]:
    os.makedirs(CHECK_REPORTS_DIR, exist_ok=True)
    ext = os.path.splitext(original_filename or "upload.pdf")[1] or ".pdf"
    stored_name = f"report_{report_id}_{uuid.uuid4().hex}{ext}"
    stored_path = os.path.join(CHECK_REPORTS_DIR, stored_name)
    shutil.move(temp_path, stored_path)
    return stored_path, (original_filename or stored_name)


def _validate_pdf(file: UploadFile):
    """Validate file type and size."""
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_TYPES:
        raise HTTPException(status_code=400, detail="Only PDF files are accepted.")
    # Check file size by reading content length
    file.file.seek(0, 2)
    size = file.file.tell()
    file.file.seek(0)
    if size > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail=f"File too large. Max size is {MAX_FILE_SIZE // (1024*1024)} MB.")


@router.post("/", response_model=PlagiarismReport)
async def check_plagiarism(
    file: UploadFile = File(...),
    check_admin: bool = Form(True),
    check_private: bool = Form(True),
    admin_files: str = Form("[]"),
    private_files: str = Form("[]"),
    check_mode: str = Form("single"),
    bulk_run_id: str | None = Form(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Upload a test PDF and run a full plagiarism check."""
    _validate_pdf(file)

    if not check_admin and not check_private:
        raise HTTPException(status_code=400, detail="Select at least one dataset.")

    # Parse optional per-file selections (JSON string arrays)
    try:
        admin_file_list: list[str] = json.loads(admin_files) if admin_files else []
        private_file_list: list[str] = json.loads(private_files) if private_files else []
    except (json.JSONDecodeError, TypeError):
        admin_file_list = []
        private_file_list = []

    chroma_filter = build_chroma_filter(
        check_admin,
        check_private,
        str(current_user.id),
        admin_file_list=admin_file_list,
        private_file_list=private_file_list,
    )
    temp_path = _save_temp(file)
    try:
        report = run_plagiarism_check(temp_path, chroma_filter, original_filename=file.filename)

        db_report = CheckReport(
            user_id=current_user.id,
            document_name=report["document_name"],
            overall_plagiarism_percent=report["overall_plagiarism_percent"],
            total_pages=report["total_pages"],
            total_sentences=report["total_sentences"],
            total_flagged=report["total_flagged"],
            check_mode="bulk" if check_mode == "bulk" else "single",
            bulk_run_id=bulk_run_id if check_mode == "bulk" else None,
            report_json="{}",
        )
        db.add(db_report)
        db.commit()
        db.refresh(db_report)

        checked_pdf_path, checked_pdf_filename = _persist_checked_pdf(
            temp_path,
            db_report.id,
            file.filename,
        )

        db_report.checked_pdf_path = checked_pdf_path
        db_report.checked_pdf_filename = checked_pdf_filename
        db_report.report_json = json.dumps(report)
        db.commit()
        db.refresh(db_report)
    except Exception:
        if os.path.exists(temp_path):
            os.remove(temp_path)
        raise

    return report


MAX_TEXT_LENGTH = 50_000


@router.post("/text", response_model=PlagiarismReport)
async def check_text_plagiarism(
    text: str = Form(...),
    check_admin: bool = Form(True),
    check_private: bool = Form(True),
    admin_files: str = Form("[]"),
    private_files: str = Form("[]"),
    check_mode: str = Form("text"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Run a plagiarism check on raw pasted text (no PDF upload)."""
    if not text or not text.strip():
        raise HTTPException(status_code=400, detail="Text input is empty.")
    if len(text) > MAX_TEXT_LENGTH:
        raise HTTPException(
            status_code=400,
            detail=f"Text exceeds the {MAX_TEXT_LENGTH:,} character limit.",
        )
    if not check_admin and not check_private:
        raise HTTPException(status_code=400, detail="Select at least one dataset.")

    try:
        admin_file_list: list[str] = json.loads(admin_files) if admin_files else []
        private_file_list: list[str] = json.loads(private_files) if private_files else []
    except (json.JSONDecodeError, TypeError):
        admin_file_list = []
        private_file_list = []

    chroma_filter = build_chroma_filter(
        check_admin,
        check_private,
        str(current_user.id),
        admin_file_list=admin_file_list,
        private_file_list=private_file_list,
    )

    report = run_text_plagiarism_check(text, chroma_filter, document_name="Text Input")

    db_report = CheckReport(
        user_id=current_user.id,
        document_name=report["document_name"],
        overall_plagiarism_percent=report["overall_plagiarism_percent"],
        total_pages=report["total_pages"],
        total_sentences=report["total_sentences"],
        total_flagged=report["total_flagged"],
        check_mode="text",
        report_json=json.dumps(report),
    )
    db.add(db_report)
    db.commit()
    db.refresh(db_report)

    return report


@router.get("/history", response_model=List[CheckHistoryItem])
async def check_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List all past plagiarism checks for the current user."""
    reports = (
        db.query(CheckReport)
        .filter(CheckReport.user_id == current_user.id)
        .order_by(CheckReport.created_at.desc())
        .all()
    )
    return reports


@router.get("/history/{report_id}", response_model=CheckHistoryDetail)
async def check_history_detail(
    report_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retrieve a single full check report."""
    report = (
        db.query(CheckReport)
        .filter(CheckReport.id == report_id, CheckReport.user_id == current_user.id)
        .first()
    )
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    return report


@router.get("/history/{report_id}/pdf")
async def check_history_pdf(
    report_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retrieve the stored checked PDF for a report, when available."""
    report = (
        db.query(CheckReport)
        .filter(CheckReport.id == report_id, CheckReport.user_id == current_user.id)
        .first()
    )
    if not report:
        raise HTTPException(status_code=404, detail="Report not found")
    if not report.checked_pdf_path or not os.path.exists(report.checked_pdf_path):
        raise HTTPException(status_code=404, detail="Checked PDF is not available for this report")

    return FileResponse(
        report.checked_pdf_path,
        media_type="application/pdf",
        filename=report.checked_pdf_filename or os.path.basename(report.checked_pdf_path),
    )
