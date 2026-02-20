import os
import shutil
import uuid

from fastapi import APIRouter, Depends, File, Form, UploadFile
from db.models import User
from api.deps import get_current_user
from api.schemas import PlagiarismReport
from core.comparison import build_chroma_filter, run_plagiarism_check
from config import UPLOADS_DIR

router = APIRouter()


def _save_temp(file: UploadFile) -> str:
    os.makedirs(UPLOADS_DIR, exist_ok=True)
    ext = os.path.splitext(file.filename or "upload.pdf")[1]
    temp_name = f"{uuid.uuid4().hex}{ext}"
    temp_path = os.path.join(UPLOADS_DIR, temp_name)
    with open(temp_path, "wb") as f:
        shutil.copyfileobj(file.file, f)
    return temp_path


@router.post("/", response_model=PlagiarismReport)
async def check_plagiarism(
    file: UploadFile = File(...),
    check_admin: bool = Form(True),
    check_private: bool = Form(True),
    current_user: User = Depends(get_current_user),
):
    """Upload a test PDF and run a full plagiarism check.

    Toggle which reference datasets to compare against:
    * ``check_admin``   – include the admin global corpus
    * ``check_private`` – include the user's private uploads
    """
    chroma_filter = build_chroma_filter(
        check_admin, check_private, str(current_user.id)
    )
    temp_path = _save_temp(file)
    try:
        report = run_plagiarism_check(temp_path, chroma_filter, original_filename=file.filename)
    finally:
        if os.path.exists(temp_path):
            os.remove(temp_path)

    return report
