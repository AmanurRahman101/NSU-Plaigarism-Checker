import sys
import os

# Ensure the backend directory is on the path so that absolute imports work
# regardless of which directory the server is started from.
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# ── Ensure Data Directories Exist & Have Permissions ──
_DATA_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
for _subdir in ["", "uploads", "source_papers", "check_reports", "chroma_db"]:
    _path = os.path.join(_DATA_DIR, _subdir)
    os.makedirs(_path, exist_ok=True)
    try:
        os.chmod(_path, 0o777)
    except Exception:
        pass

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import inspect, text
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from fastapi import Request

from db.database import engine, Base, SessionLocal
from db.models import User
from api.auth import router as auth_router
from api.routes.references import router as ref_router
from api.routes.check import router as check_router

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
    if "check_reports" not in inspector.get_table_names():
        return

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

try:
    _migrate_owner_flag()
except Exception:
    pass  # table may not exist yet on a fresh DB

try:
    _migrate_check_report_assets()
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


@app.get("/api/health")
def health():
    return {"status": "ok", "version": "1.0.0"}

# ── Serve React Frontend (For Hugging Face / Single Port Deployments) ──
dist_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "dist")

if os.path.exists(dist_path):
    # Serve static assets (JS, CSS, images) from the /assets/ folder
    assets_path = os.path.join(dist_path, "assets")
    if os.path.exists(assets_path):
        app.mount("/assets", StaticFiles(directory=assets_path), name="assets")
    
    # Catch-all route to serve the React index.html for frontend routing
    @app.get("/{catchall:path}")
    def serve_react_app(request: Request, catchall: str):
        # Prevent catching API routes
        if request.url.path.startswith("/api/"):
            return {"detail": "API route not found"}
            
        response = FileResponse(os.path.join(dist_path, "index.html"))
        # Prevent browsers from caching the old index.html
        response.headers["Cache-Control"] = "no-cache, no-store, must-revalidate"
        response.headers["Pragma"] = "no-cache"
        response.headers["Expires"] = "0"
        return response
