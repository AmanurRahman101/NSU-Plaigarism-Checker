import json
import os
import shutil
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import JSONResponse, Response
from sqlalchemy.orm import Session
from typing import List

from db.database import get_db
from db.models import User, CheckReport
from api.deps import get_current_user
from api.schemas import PlagiarismReport, CheckHistoryItem, CheckHistoryDetail
from core.comparison import build_chroma_filter, run_plagiarism_check
from core.report_generator import build_structured_json, build_pdf
from config import UPLOADS_DIR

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
    finally:
        if os.path.exists(temp_path):
            os.remove(temp_path)

    # Save to history
    db_report = CheckReport(
        user_id=current_user.id,
        document_name=report["document_name"],
        overall_plagiarism_percent=report["overall_plagiarism_percent"],
        total_pages=report["total_pages"],
        total_sentences=report["total_sentences"],
        total_flagged=report["total_flagged"],
        report_json=json.dumps(report),
    )
    db.add(db_report)
    db.commit()
    db.refresh(db_report)

    # Include the saved report ID so the frontend can reference it for downloads
    report["report_id"] = db_report.id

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


# ── Download endpoints ───────────────────────────────────────────

@router.get("/history/{report_id}/download/json")
async def download_json_report(
    report_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Download a structured JSON report for a past check."""
    db_report = (
        db.query(CheckReport)
        .filter(CheckReport.id == report_id, CheckReport.user_id == current_user.id)
        .first()
    )
    if not db_report:
        raise HTTPException(status_code=404, detail="Report not found")

    raw = json.loads(db_report.report_json)
    structured = build_structured_json(raw)

    safe_name = raw.get("document_name", "report").rsplit(".", 1)[0]
    return JSONResponse(
        content=structured,
        headers={
            "Content-Disposition": f'attachment; filename="{safe_name}_report.json"',
        },
    )


@router.get("/history/{report_id}/download/pdf")
async def download_pdf_report(
    report_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Download a formatted PDF report for a past check."""
    db_report = (
        db.query(CheckReport)
        .filter(CheckReport.id == report_id, CheckReport.user_id == current_user.id)
        .first()
    )
    if not db_report:
        raise HTTPException(status_code=404, detail="Report not found")

    raw = json.loads(db_report.report_json)
    pdf_bytes = build_pdf(raw)

    safe_name = raw.get("document_name", "report").rsplit(".", 1)[0]
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="{safe_name}_report.pdf"',
        },
    )
