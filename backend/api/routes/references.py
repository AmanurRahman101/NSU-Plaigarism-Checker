import json
import os
import shutil
import threading
import uuid
from collections import defaultdict
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from pydantic import BaseModel
from sqlalchemy.orm import Session
from db.database import get_db, SessionLocal
from db.models import User, BackgroundJob
from api.deps import get_current_user
from api.schemas import UploadResponse, BackgroundJobItem
from core.ingestion import ingest_pdf, delete_reference_by_owner
from core.embeddings import get_vector_db
from core.source_paths import normalize_source_path, normalize_upload_path
from config import UPLOADS_DIR

router = APIRouter()

MAX_FILE_SIZE = 20 * 1024 * 1024  # 20 MB
ALLOWED_TYPES = {".pdf"}


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


def __get_existing_filenames(owner: str) -> set[str]:
    vector_db = get_vector_db()
    results = vector_db.get(where={"owner": owner}, include=["metadatas"])
    if not results.get("metadatas"):
        return set()
    return {meta.get("source") for meta in results["metadatas"] if meta.get("source")}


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


def _run_reference_upload_job(*, job_id: str, owner: str, temp_files: list[tuple[str, str]]) -> None:
    db = SessionLocal()
    try:
        job = db.query(BackgroundJob).filter(BackgroundJob.job_id == job_id).first()
        if not job:
            return
        total = len(temp_files)
        _set_job_progress(db, job, status="running", current=0, total=total, message="Uploading references...")
        results: list[dict] = []

        existing_filenames = {normalize_source_path(f) for f in __get_existing_filenames(owner)}

        for idx, (temp_path, filename) in enumerate(temp_files):
            db.refresh(job)
            if job.status == "cancelled":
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
                logical_norm = normalize_source_path(filename)
                if logical_norm in existing_filenames:
                    results.append({"filename": filename, "status": "skipped", "message": "already exists"})
                    _set_job_progress(
                        db,
                        job,
                        status="running",
                        current=idx,
                        total=total,
                        message=f"Skipping {filename} (already exists) ({idx + 1}/{total})...",
                    )
                    continue

                _set_job_progress(
                    db,
                    job,
                    status="running",
                    current=idx,
                    total=total,
                    message=f"Ingesting {filename} ({idx + 1}/{total})...",
                )
                chunks = ingest_pdf(temp_path, owner=owner, original_filename=filename)
                results.append({"filename": filename, "status": "completed", "chunks_added": chunks})
            except Exception as exc:
                results.append({"filename": filename, "status": "failed", "error": str(exc)})
            finally:
                if os.path.exists(temp_path):
                    os.remove(temp_path)

        _set_job_progress(
            db,
            job,
            status="completed",
            current=total,
            total=total,
            message="Upload completed",
            result={"items": results},
            finished=True,
        )
    except Exception as exc:
        job = db.query(BackgroundJob).filter(BackgroundJob.job_id == job_id).first()
        if job:
            _set_job_progress(db, job, status="failed", error=str(exc), message="Failed", finished=True)
    finally:
        db.close()


def _validate_pdf(file: UploadFile):
    """Validate file type and size."""
    ext = os.path.splitext(file.filename or "")[1].lower()
    if ext not in ALLOWED_TYPES:
        raise HTTPException(status_code=400, detail="Only PDF files are accepted.")
    file.file.seek(0, 2)
    size = file.file.tell()
    file.file.seek(0)
    if size > MAX_FILE_SIZE:
        raise HTTPException(status_code=400, detail=f"File too large. Max size is {MAX_FILE_SIZE // (1024*1024)} MB.")


def _save_temp(file: UploadFile) -> str:
    """Persist the upload to a temp path and return it."""
    os.makedirs(UPLOADS_DIR, exist_ok=True)
    ext = os.path.splitext(file.filename or "upload.pdf")[1]
    temp_name = f"{uuid.uuid4().hex}{ext}"
    temp_path = os.path.join(UPLOADS_DIR, temp_name)
    with open(temp_path, "wb") as f:
        shutil.copyfileobj(file.file, f)
    return temp_path


@router.post("/upload", response_model=UploadResponse)
async def upload_reference(
    file: UploadFile = File(...),
    is_admin: bool = Form(False),
    current_user: User = Depends(get_current_user),
):
    """Upload a reference PDF into the vector corpus.

    * Admins can upload with ``is_admin=True`` → ``owner="admin"``
    * Regular users always get ``owner="user_<id>"``
    """
    _validate_pdf(file)

    if is_admin and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Only admins can upload to the global dataset")

    owner = "admin" if is_admin else f"user_{current_user.id}"
    temp_path = _save_temp(file)
    try:
        logical = normalize_upload_path(file.filename or "upload.pdf")
        chunks = ingest_pdf(temp_path, owner=owner, original_filename=logical)
    finally:
        if os.path.exists(temp_path):
            os.remove(temp_path)

    return UploadResponse(
        message=f"Ingested {file.filename} ({chunks} chunks) as {owner}",
        chunks_added=chunks,
    )


@router.post("/upload-job", response_model=BackgroundJobItem)
async def upload_reference_job(
    files: list[UploadFile] = File(...),
    is_admin: bool = Form(False),
    relative_paths: str = Form("[]"),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if len(files) == 0:
        raise HTTPException(status_code=400, detail="No files uploaded.")
    if is_admin and current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Only admins can upload to the global dataset")

    try:
        path_list: list = json.loads(relative_paths) if relative_paths else []
    except (json.JSONDecodeError, TypeError):
        path_list = []
    if path_list and len(path_list) != len(files):
        raise HTTPException(
            status_code=400,
            detail="relative_paths must be a JSON array with one string per file (or omitted).",
        )

    owner = "admin" if is_admin else f"user_{current_user.id}"
    temp_files: list[tuple[str, str]] = []
    for idx, file in enumerate(files):
        _validate_pdf(file)
        raw_logical = (
            path_list[idx]
            if idx < len(path_list) and isinstance(path_list[idx], str) and path_list[idx].strip()
            else (file.filename or "upload.pdf")
        )
        try:
            logical = normalize_upload_path(raw_logical)
        except ValueError as e:
            raise HTTPException(status_code=400, detail=str(e)) from e
        temp_files.append((_save_temp(file), logical))

    job = BackgroundJob(
        job_id=uuid.uuid4().hex,
        user_id=current_user.id,
        job_type="reference_upload",
        status="queued",
        progress_current=0,
        progress_total=max(1, len(temp_files)),
        message="Queued",
        payload_json=json.dumps({
            "owner": owner,
            "filenames": [name for _, name in temp_files],
            "logical_paths": [name for _, name in temp_files],
            "temp_files": temp_files,
        }),
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    # Note: Target thread starting removed; handled by dispatcher loop now
    
    return job


@router.get("/jobs/active", response_model=list[BackgroundJobItem])
async def list_active_reference_jobs(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return all queued/running upload jobs for this user so the frontend
    can restore its queue pills after a page refresh or navigation."""
    return (
        db.query(BackgroundJob)
        .filter(
            BackgroundJob.user_id == current_user.id,
            BackgroundJob.job_type == "reference_upload",
            BackgroundJob.status.in_(["queued", "running"]),
        )
        .order_by(BackgroundJob.created_at.asc())
        .all()
    )


@router.get("/jobs/{job_id}", response_model=BackgroundJobItem)
async def get_reference_job(
    job_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    job = (
        db.query(BackgroundJob)
        .filter(
            BackgroundJob.job_id == job_id,
            BackgroundJob.user_id == current_user.id,
            BackgroundJob.job_type == "reference_upload",
        )
        .first()
    )
    if not job:
        raise HTTPException(status_code=404, detail="Job not found")
    return job


@router.post("/jobs/{job_id}/cancel", response_model=BackgroundJobItem)
async def cancel_reference_job(
    job_id: str,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    job = (
        db.query(BackgroundJob)
        .filter(
            BackgroundJob.job_id == job_id,
            BackgroundJob.user_id == current_user.id,
            BackgroundJob.job_type == "reference_upload",
        )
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


@router.get("/mine")
async def list_my_references(current_user: User = Depends(get_current_user)):
    """Return a list of reference files the current user has uploaded."""
    owner_tag = f"user_{current_user.id}"
    return _list_references_by_owner(owner_tag)


@router.get("/global")
async def list_global_references(current_user: User = Depends(get_current_user)):
    """Return a list of admin global reference files."""
    return _list_references_by_owner("admin")


class DeleteRequest(BaseModel):
    filename: str


@router.delete("/delete")
async def delete_reference(
    body: DeleteRequest,
    current_user: User = Depends(get_current_user),
):
    """Delete all chunks belonging to a specific file from the user's private dataset."""
    owner_tag = f"user_{current_user.id}"
    deleted = delete_reference_by_owner(body.filename, owner_tag)
    if deleted == 0:
        raise HTTPException(status_code=404, detail="Reference not found in your dataset")
    return {"message": f"Deleted {body.filename} ({deleted} chunks)"}


@router.delete("/delete-global")
async def delete_global_reference(
    body: DeleteRequest,
    current_user: User = Depends(get_current_user),
):
    """Delete all chunks belonging to a specific file from the admin global dataset."""
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Only admins can delete from the global dataset")
    deleted = delete_reference_by_owner(body.filename, "admin")
    if deleted == 0:
        raise HTTPException(status_code=404, detail="Reference not found in the global dataset")
    return {"message": f"Deleted {body.filename} ({deleted} chunks)"}


# ── Helpers ──────────────────────────────────────────────────────────


def _list_references_by_owner(owner: str) -> list[dict]:
    """Query ChromaDB metadata and return unique files for the given owner."""
    vector_db = get_vector_db()
    results = vector_db.get(where={"owner": owner})

    if not results["metadatas"]:
        return []

    # Aggregate: full logical path -> chunk count (folders supported)
    file_chunks: defaultdict[str, int] = defaultdict(int)
    for meta in results["metadatas"]:
        source = meta.get("source", "Unknown")
        key = normalize_source_path(str(source))
        file_chunks[key] += 1

    # Deduplicate: if a file exists inside a folder, do not show it separately at the root.
    # We identify root files as those without a slash, and nested files as those with a slash.
    paths = list(file_chunks.keys())
    nested_leaf_names = {os.path.basename(p) for p in paths if "/" in p}
    
    final_results = []
    for name, count in sorted(file_chunks.items()):
        if "/" not in name and name in nested_leaf_names:
            continue  # Hide root-level file if it also exists in a folder
        final_results.append({"filename": name, "chunks": count})

    return final_results
