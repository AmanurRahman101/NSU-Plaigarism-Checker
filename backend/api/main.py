import sys
import os

# Ensure the backend directory is on the path so that absolute imports work
# regardless of which directory the server is started from.
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text

from db.database import engine, Base, SessionLocal
from db.models import User, BackgroundJob
from api.auth import router as auth_router
from api.routes.references import router as ref_router
from api.routes.check import router as check_router
from core.dispatcher import start_dispatcher

# Create all SQL tables on startup
Base.metadata.create_all(bind=engine)

# ── Migrate existing DB: add is_owner column if missing & set first user ──
def _migrate_owner_flag():
    inspector = inspect(engine)
    columns = [c["name"] for c in inspector.get_columns("users")]
    if "is_owner" not in columns:
        with engine.begin() as conn:
            conn.execute(text("ALTER TABLE users ADD COLUMN is_owner BOOLEAN DEFAULT 0"))
    # Ensure the earliest user is marked as owner
    db = SessionLocal()
    try:
        first_user = db.query(User).order_by(User.id).first()
        if first_user and not first_user.is_owner:
            first_user.is_owner = True
            first_user.role = "admin"
            db.commit()
    finally:
        db.close()


def _migrate_check_report_assets():
    inspector = inspect(engine)
    if "check_reports" in inspector.get_table_names():
        columns = [c["name"] for c in inspector.get_columns("check_reports")]
        statements: list[str] = []
        if "checked_pdf_path" not in columns:
            statements.append("ALTER TABLE check_reports ADD COLUMN checked_pdf_path VARCHAR")
        if "checked_pdf_filename" not in columns:
            statements.append("ALTER TABLE check_reports ADD COLUMN checked_pdf_filename VARCHAR")
        if "check_mode" not in columns:
            statements.append("ALTER TABLE check_reports ADD COLUMN check_mode VARCHAR DEFAULT 'single'")
        if "bulk_run_id" not in columns:
            statements.append("ALTER TABLE check_reports ADD COLUMN bulk_run_id VARCHAR")

        if statements:
            with engine.begin() as conn:
                for statement in statements:
                    conn.execute(text(statement))

        if "check_mode" not in columns:
            with engine.begin() as conn:
                conn.execute(text("UPDATE check_reports SET check_mode = 'single' WHERE check_mode IS NULL"))

    if "background_jobs" in inspector.get_table_names():
        columns = [c["name"] for c in inspector.get_columns("background_jobs")]
        if "started_at" not in columns:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE background_jobs ADD COLUMN started_at DATETIME"))

def _cleanup_stale_jobs():
    """Mark any running/queued jobs as failed — their threads died with the previous process."""
    db = SessionLocal()
    try:
        stale = db.query(BackgroundJob).filter(BackgroundJob.status.in_(["queued", "running"])).all()
        for job in stale:
            job.status = "failed"
            job.error_text = "Server restarted while job was in progress."
        if stale:
            db.commit()
    finally:
        db.close()


try:
    _migrate_owner_flag()
except Exception:
    pass  # table may not exist yet on a fresh DB

try:
    _migrate_check_report_assets()
except Exception:
    pass

try:
    _cleanup_stale_jobs()
except Exception:
    pass

app = FastAPI(title="NSU Plagiarism Checker", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router, prefix="/api/auth", tags=["Auth"])
app.include_router(ref_router, prefix="/api/references", tags=["References"])
app.include_router(check_router, prefix="/api/check", tags=["Check"])

start_dispatcher()

@app.get("/")
def root():
    return {"message": "NSU Plagiarism Checker API is running"}


@app.get("/api/health")
def health():
    return {"status": "ok", "version": "1.0.0"}
