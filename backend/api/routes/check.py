import json
import os
import shutil
import threading
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from typing import List

from db.database import get_db, SessionLocal
from db.models import User, CheckReport, BackgroundJob
from api.deps import get_current_user
from api.schemas import PlagiarismReport, CheckHistoryItem, CheckHistoryDetail, BackgroundJobItem, JobCreationResponse, JobSummaryResponse, QueuedJobSummary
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


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def _set_job_progress(
    db: Session,
    job: BackgroundJob,
    *,
    status: str | None = None,
    current: int | None = None,
    total: int | None = None,
    message: str | None = None,
    error: str | None = None,
    result: dict | None = None,
    finished: bool = False,
) -> None:
    if status is not None:
        job.status = status
    if current is not None:
        job.progress_current = current
    if total is not None:
        job.progress_total = max(1, total)
    if message is not None:
        job.message = message
    if error is not None:
        job.error_text = error
    if result is not None:
        job.result_json = json.dumps(result)
    if finished:
        job.finished_at = _utcnow()
    db.add(job)
    db.commit()


def _is_job_cancelled(db: Session, job: BackgroundJob) -> bool:
    db.refresh(job)
    return job.status == "cancelled"


def _create_check_report(
    db: Session,
    *,
    user_id: int,
    report: dict,
    check_mode: str,
    bulk_run_id: str | None = None,
    checked_temp_path: str | None = None,
    checked_original_name: str | None = None,
) -> CheckReport:
    db_report = CheckReport(
        user_id=user_id,
        document_name=report["document_name"],
        overall_plagiarism_percent=report["overall_plagiarism_percent"],
        total_pages=report["total_pages"],
        total_sentences=report["total_sentences"],
        total_flagged=report["total_flagged"],
        check_mode=check_mode,
        bulk_run_id=bulk_run_id if check_mode == "bulk" else None,
        report_json="{}",
    )
    db.add(db_report)
    db.commit()
    db.refresh(db_report)

    if checked_temp_path:
        checked_pdf_path, checked_pdf_filename = _persist_checked_pdf(
            checked_temp_path,
            db_report.id,
            checked_original_name,
        )
        db_report.checked_pdf_path = checked_pdf_path
        db_report.checked_pdf_filename = checked_pdf_filename

    db_report.report_json = json.dumps(report)
    db.commit()
    db.refresh(db_report)
    return db_report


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


def _run_pdf_check_job(
    *,
    job_id: str,
    user_id: int,
    temp_path: str,
    original_filename: str,
    chroma_filter: dict,
    check_mode: str,
    bulk_run_id: str | None,
) -> None:
    db = SessionLocal()
    try:
        job = db.query(BackgroundJob).filter(BackgroundJob.job_id == job_id).first()
        if not job:
            return

        _set_job_progress(db, job, status="running", current=1, total=6, message="Uploading and preparing file...")
        _last_step = [0]
        def _progress(step: int, total: int, message: str) -> None:
            if step == _last_step[0]:
                return
            _last_step[0] = step
            _set_job_progress(db, job, status="running", current=step, total=total, message=message)

        report = run_plagiarism_check(
            temp_path,
            chroma_filter,
            original_filename=original_filename,
            progress_callback=_progress,
        )
        _set_job_progress(db, job, status="running", current=5, total=6, message="Saving report and final PDF...")
        db_report = _create_check_report(
            db,
            user_id=user_id,
            report=report,
            check_mode=check_mode,
            bulk_run_id=bulk_run_id,
            checked_temp_path=temp_path,
            checked_original_name=original_filename,
        )
        _set_job_progress(
            db,
            job,
            status="completed",
            current=6,
            total=6,
            message="Completed",
            result={"report": report, "report_id": db_report.id},
            finished=True,
        )
    except Exception as exc:
        if os.path.exists(temp_path):
            os.remove(temp_path)
        job = db.query(BackgroundJob).filter(BackgroundJob.job_id == job_id).first()
        if job:
            _set_job_progress(db, job, status="failed", error=str(exc), message="Failed", finished=True)
    finally:
        db.close()


def _run_text_check_job(
    *,
    job_id: str,
    user_id: int,
    text: str,
    chroma_filter: dict,
) -> None:
    db = SessionLocal()
    try:
        job = db.query(BackgroundJob).filter(BackgroundJob.job_id == job_id).first()
        if not job:
            return
        _set_job_progress(db, job, status="running", current=1, total=6, message="Preparing text input...")
        _last_step = [0]
        def _progress(step: int, total: int, message: str) -> None:
            if step == _last_step[0]:
                return
            _last_step[0] = step
            _set_job_progress(db, job, status="running", current=step, total=total, message=message)

        report = run_text_plagiarism_check(
            text,
            chroma_filter,
            document_name="Text Input",
            progress_callback=_progress,
        )
        _set_job_progress(db, job, status="running", current=5, total=6, message="Saving report...")
        db_report = _create_check_report(
            db,
            user_id=user_id,
            report=report,
            check_mode="text",
        )
        _set_job_progress(
            db,
            job,
            status="completed",
            current=6,
            total=6,
            message="Completed",
            result={"report": report, "report_id": db_report.id},
            finished=True,
        )
    except Exception as exc:
        job = db.query(BackgroundJob).filter(BackgroundJob.job_id == job_id).first()
        if job:
            _set_job_progress(db, job, status="failed", error=str(exc), message="Failed", finished=True)
    finally:
        db.close()


def _run_bulk_check_job(
    *,
    job_id: str,
    user_id: int,
    temp_files: list[tuple[str, str]],
    chroma_filter: dict,
) -> None:
    db = SessionLocal()
    try:
        job = db.query(BackgroundJob).filter(BackgroundJob.job_id == job_id).first()
        if not job:
            return
        total = len(temp_files)
        bulk_id = str(uuid.uuid4())
        results: list[dict] = []
        _set_job_progress(db, job, status="running", current=0, total=total, message="Starting bulk run...")

        for idx, (temp_path, filename) in enumerate(temp_files):
            if _is_job_cancelled(db, job):
                _set_job_progress(
                    db,
                    job,
                    status="cancelled",
                    current=idx,
                    total=total,
                    message="Cancelled by user",
                    result={"items": results},
                    finished=True,
                )
                for rem, _ in temp_files[idx:]:
                    if os.path.exists(rem):
                        os.remove(rem)
                return

            try:
                _set_job_progress(
                    db,
                    job,
                    status="running",
                    current=idx,
                    total=total,
                    message=f"Analyzing {filename} ({idx + 1}/{total})...",
                )
                report = run_plagiarism_check(temp_path, chroma_filter, original_filename=filename)
                db_report = _create_check_report(
                    db,
                    user_id=user_id,
                    report=report,
                    check_mode="bulk",
                    bulk_run_id=bulk_id,
                    checked_temp_path=temp_path,
                    checked_original_name=filename,
                )
                results.append({
                    "fileName": filename,
                    "status": "completed",
                    "report_id": db_report.id,
                    "overall_plagiarism_percent": report["overall_plagiarism_percent"],
                })
            except Exception as file_exc:
                if os.path.exists(temp_path):
                    os.remove(temp_path)
                results.append({
                    "fileName": filename,
                    "status": "failed",
                    "error": str(file_exc),
                })

        _set_job_progress(
            db,
            job,
            status="completed",
            current=total,
            total=total,
            message="Bulk run completed",
            result={"items": results},
            finished=True,
        )
    except Exception as exc:
        job = db.query(BackgroundJob).filter(BackgroundJob.job_id == job_id).first()
        if job:
            _set_job_progress(db, job, status="failed", error=str(exc), message="Failed", finished=True)
    finally:
        db.close()


@router.post("/jobs/pdf", response_model=JobCreationResponse)
async def start_pdf_check_job(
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
    _validate_pdf(file)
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
    temp_path = _save_temp(file)
    
    payload = {
        "filename": file.filename, 
        "check_mode": check_mode,
        "temp_path": temp_path,
        "original_filename": file.filename or "upload.pdf",
        "chroma_filter": chroma_filter,
        "bulk_run_id": bulk_run_id if check_mode == "bulk" else None,
    }
    
    job = BackgroundJob(
        job_id=uuid.uuid4().hex,
        user_id=current_user.id,
        job_type="check_pdf",
        status="queued",
        progress_current=1,
        progress_total=6,
        message="Queued",
        payload_json=json.dumps(payload),
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    # find queue position
    queued_count = db.query(BackgroundJob).filter(
        BackgroundJob.user_id == current_user.id,
        BackgroundJob.status == "queued",
        BackgroundJob.job_type.in_(["check_pdf", "check_text", "check_bulk"]),
        BackgroundJob.created_at <= job.created_at
    ).count()
    
    has_running = db.query(BackgroundJob).filter(
        BackgroundJob.user_id == current_user.id,
        BackgroundJob.status == "running",
        BackgroundJob.job_type.in_(["check_pdf", "check_text", "check_bulk"])
    ).count() > 0

    return {
        **job.__dict__,
        "queue_position": queued_count,
        "has_running_job_for_user": has_running
    }


@router.post("/jobs/text", response_model=JobCreationResponse)
async def start_text_check_job(
    text: str = Form(...),
    check_admin: bool = Form(True),
    check_private: bool = Form(True),
    admin_files: str = Form("[]"),
    private_files: str = Form("[]"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not text or not text.strip():
        raise HTTPException(status_code=400, detail="Text input is empty.")
    if len(text) > MAX_TEXT_LENGTH:
        raise HTTPException(status_code=400, detail=f"Text exceeds the {MAX_TEXT_LENGTH:,} character limit.")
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
    
    payload = {
        "length": len(text),
        "text": text,
        "chroma_filter": chroma_filter,
    }

    job = BackgroundJob(
        job_id=uuid.uuid4().hex,
        user_id=current_user.id,
        job_type="check_text",
        status="queued",
        progress_current=1,
        progress_total=6,
        message="Queued",
        payload_json=json.dumps(payload),
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    # find queue position
    queued_count = db.query(BackgroundJob).filter(
        BackgroundJob.user_id == current_user.id,
        BackgroundJob.status == "queued",
        BackgroundJob.job_type.in_(["check_pdf", "check_text", "check_bulk"]),
        BackgroundJob.created_at <= job.created_at
    ).count()
    
    has_running = db.query(BackgroundJob).filter(
        BackgroundJob.user_id == current_user.id,
        BackgroundJob.status == "running",
        BackgroundJob.job_type.in_(["check_pdf", "check_text", "check_bulk"])
    ).count() > 0

    return {
        **job.__dict__,
        "queue_position": queued_count,
        "has_running_job_for_user": has_running
    }


@router.post("/jobs/bulk", response_model=JobCreationResponse)
async def start_bulk_check_job(
    files: List[UploadFile] = File(...),
    check_admin: bool = Form(True),
    check_private: bool = Form(True),
    admin_files: str = Form("[]"),
    private_files: str = Form("[]"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if len(files) < 2:
        raise HTTPException(status_code=400, detail="Select at least 2 PDFs for bulk check.")
    if not check_admin and not check_private:
        raise HTTPException(status_code=400, detail="Select at least one dataset.")

    temp_files: list[tuple[str, str]] = []
    for file in files:
        _validate_pdf(file)
        temp_files.append((_save_temp(file), file.filename or "upload.pdf"))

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
    
    payload = {
        "files": [name for _, name in temp_files],
        "temp_files": temp_files,
        "chroma_filter": chroma_filter,
    }

    job = BackgroundJob(
        job_id=uuid.uuid4().hex,
        user_id=current_user.id,
        job_type="check_bulk",
        status="queued",
        progress_current=0,
        progress_total=max(1, len(temp_files)),
        message="Queued",
        payload_json=json.dumps(payload),
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    # find queue position
    queued_count = db.query(BackgroundJob).filter(
        BackgroundJob.user_id == current_user.id,
        BackgroundJob.status == "queued",
        BackgroundJob.job_type.in_(["check_pdf", "check_text", "check_bulk"]),
        BackgroundJob.created_at <= job.created_at
    ).count()
    
    has_running = db.query(BackgroundJob).filter(
        BackgroundJob.user_id == current_user.id,
        BackgroundJob.status == "running",
        BackgroundJob.job_type.in_(["check_pdf", "check_text", "check_bulk"])
    ).count() > 0

    return {
        **job.__dict__,
        "queue_position": queued_count,
        "has_running_job_for_user": has_running
    }


@router.get("/jobs/summary", response_model=JobSummaryResponse)
async def get_check_jobs_summary(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    running_job = db.query(BackgroundJob).filter(
        BackgroundJob.user_id == current_user.id,
        BackgroundJob.job_type.in_(["check_pdf", "check_text", "check_bulk"]),
        BackgroundJob.status == "running"
    ).first()

    all_queued = db.query(BackgroundJob).filter(
        BackgroundJob.user_id == current_user.id,
        BackgroundJob.job_type.in_(["check_pdf", "check_text", "check_bulk"]),
        BackgroundJob.status == "queued"
    ).order_by(BackgroundJob.created_at.asc()).all()

    queued_summaries = []
    for idx, job in enumerate(all_queued):
        filename = "Unknown Check"
        if job.payload_json:
            try:
                payload = json.loads(job.payload_json)
                if job.job_type == "check_pdf":
                    filename = payload.get("filename", "PDF Check")
                elif job.job_type == "check_text":
                    filename = "Text Check"
                elif job.job_type == "check_bulk":
                    filename = f"Bulk Check ({len(payload.get('files', []))} files)"
            except Exception:
                pass
        
        queued_summaries.append(QueuedJobSummary(
            id=job.job_id,
            filename=filename,
            created_at=job.created_at,
            queue_position=idx + 1
        ))

    return {
        "running_job": running_job,
        "queued_count": len(queued_summaries),
        "queued_jobs": queued_summaries
    }

from datetime import timedelta

@router.get("/jobs/active", response_model=List[BackgroundJobItem])
async def list_active_check_jobs(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    # Fetch the most recent job, whether queued, running, or recently completed (within last 24h).
    # This allows users to see their completed report if they log out and log back in.
    threshold = _utcnow() - timedelta(hours=24)
    return (
        db.query(BackgroundJob)
        .filter(
            BackgroundJob.user_id == current_user.id,
            BackgroundJob.job_type.in_(["check_pdf", "check_text", "check_bulk"]),
            (BackgroundJob.status.in_(["queued", "running"])) | (BackgroundJob.created_at >= threshold)
        )
        .order_by(BackgroundJob.created_at.desc())
        .limit(1)
        .all()
    )


@router.get("/jobs/{job_id}", response_model=BackgroundJobItem)
async def get_check_job_status(
    job_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    job = (
        db.query(BackgroundJob)
        .filter(BackgroundJob.job_id == job_id, BackgroundJob.user_id == current_user.id)
        .first()
    )
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


@router.post("/jobs/{job_id}/cancel", response_model=BackgroundJobItem)
async def cancel_check_job(
    job_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    job = (
        db.query(BackgroundJob)
        .filter(BackgroundJob.job_id == job_id, BackgroundJob.user_id == current_user.id)
        .first()
    )
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    if job.status in ["completed", "failed", "cancelled"]:
        return job
    job.status = "cancelled"
    job.message = "Cancelled by user"
    job.finished_at = _utcnow()
    db.add(job)
    db.commit()
    db.refresh(job)
    return job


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