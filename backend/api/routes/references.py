import os
import shutil
import uuid
from collections import defaultdict

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from pydantic import BaseModel
from db.models import User
from api.deps import get_current_user
from api.schemas import UploadResponse
from core.ingestion import ingest_pdf
from core.embeddings import get_vector_db
from config import UPLOADS_DIR

router = APIRouter()

MAX_FILE_SIZE = 20 * 1024 * 1024  # 20 MB
ALLOWED_TYPES = {".pdf"}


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
        chunks = ingest_pdf(temp_path, owner=owner, original_filename=file.filename)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to process PDF: {e}")
    finally:
        if os.path.exists(temp_path):
            os.remove(temp_path)

    return UploadResponse(
        message=f"Ingested {file.filename} ({chunks} chunks) as {owner}",
        chunks_added=chunks,
    )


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
    deleted = _delete_reference_by_owner(body.filename, owner_tag)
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
    deleted = _delete_reference_by_owner(body.filename, "admin")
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

    # Aggregate: filename -> chunk count
    file_chunks: defaultdict[str, int] = defaultdict(int)
    for meta in results["metadatas"]:
        source = meta.get("source", "Unknown")
        filename = os.path.basename(source)
        file_chunks[filename] += 1

    return [
        {"filename": name, "chunks": count}
        for name, count in sorted(file_chunks.items())
    ]


def _delete_reference_by_owner(filename: str, owner: str) -> int:
    """Delete all chunks from ChromaDB that match the given filename and owner."""
    vector_db = get_vector_db()
    # Get all chunks for this owner
    results = vector_db.get(where={"owner": owner})

    if not results["ids"] or not results["metadatas"]:
        return 0

    # Find chunk IDs whose source matches the filename
    ids_to_delete: list[str] = []
    for chunk_id, meta in zip(results["ids"], results["metadatas"]):
        source = meta.get("source", "")
        if os.path.basename(source) == filename:
            ids_to_delete.append(chunk_id)

    if not ids_to_delete:
        return 0

    vector_db.delete(ids=ids_to_delete)
    return len(ids_to_delete)
