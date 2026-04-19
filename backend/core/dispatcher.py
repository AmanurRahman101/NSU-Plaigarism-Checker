import json
import threading
import time
import os
from datetime import datetime, timezone
from sqlalchemy.orm import Session

from db.database import SessionLocal
from db.models import BackgroundJob
# Use local imports in loop to avoid circular dependencies

# We keep track of running user IDs to ensure 1 check per user.
# But what if a check takes place? The dispatcher loop periodically polls DB.

def _dispatcher_loop():
    while True:
        try:
            with SessionLocal() as db:
                running_check_jobs = db.query(BackgroundJob).filter(
                    BackgroundJob.status == "running",
                    BackgroundJob.job_type.in_(["check_pdf", "check_text", "check_bulk"])
                ).all()
                running_check_users = {job.user_id for job in running_check_jobs}

                running_upload_jobs = db.query(BackgroundJob).filter(
                    BackgroundJob.status == "running",
                    BackgroundJob.job_type == "reference_upload"
                ).all()
                running_upload_users = {job.user_id for job in running_upload_jobs}

                queued_jobs = db.query(BackgroundJob).filter(
                    BackgroundJob.status == "queued",
                    BackgroundJob.job_type.in_(["check_pdf", "check_text", "check_bulk", "reference_upload"])
                ).order_by(BackgroundJob.created_at.asc()).all()

                for job in queued_jobs:
                    is_upload = job.job_type == "reference_upload"
                    if is_upload and job.user_id in running_upload_users:
                        continue
                    if not is_upload and job.user_id in running_check_users:
                        continue

                    job.status = "running"
                    job.started_at = datetime.now(timezone.utc)
                    db.commit()
                    db.refresh(job)
                    
                    if is_upload:
                        running_upload_users.add(job.user_id)
                    else:
                        running_check_users.add(job.user_id)

                    # Actually kick off the thread. 
                    # We must import the run functions lazily to avoid circular imports.
                    from api.routes.check import _run_pdf_check_job, _run_text_check_job, _run_bulk_check_job
                    from api.routes.references import _run_reference_upload_job
                    
                    payload = json.loads(job.payload_json or "{}")
                    
                    if job.job_type == "reference_upload":
                        threading.Thread(
                            target=_run_reference_upload_job,
                            kwargs={
                                "job_id": job.job_id,
                                "owner": payload.get("owner"),
                                "temp_files": payload.get("temp_files", [])
                            },
                            daemon=True,
                        ).start()
                    elif job.job_type == "check_pdf":
                        threading.Thread(
                            target=_run_pdf_check_job,
                            kwargs={
                                "job_id": job.job_id,
                                "user_id": job.user_id,
                                "temp_path": payload.get("temp_path"),
                                "original_filename": payload.get("original_filename") or "upload.pdf",
                                "chroma_filter": payload.get("chroma_filter", {}),
                                "check_mode": payload.get("check_mode", "single"),
                                "bulk_run_id": payload.get("bulk_run_id"),
                            },
                            daemon=True,
                        ).start()
                    elif job.job_type == "check_text":
                        threading.Thread(
                            target=_run_text_check_job,
                            kwargs={
                                "job_id": job.job_id,
                                "user_id": job.user_id,
                                "text": payload.get("text"),
                                "chroma_filter": payload.get("chroma_filter", {}),
                            },
                            daemon=True,
                        ).start()
                    elif job.job_type == "check_bulk":
                        threading.Thread(
                            target=_run_bulk_check_job,
                            kwargs={
                                "job_id": job.job_id,
                                "user_id": job.user_id,
                                "temp_files": payload.get("temp_files", []),
                                "chroma_filter": payload.get("chroma_filter", {}),
                            },
                            daemon=True,
                        ).start()
        except Exception as e:
            print(f"Dispatcher error: {e}")
        time.sleep(2)

def start_dispatcher():
    t = threading.Thread(target=_dispatcher_loop, daemon=True)
    t.start()
