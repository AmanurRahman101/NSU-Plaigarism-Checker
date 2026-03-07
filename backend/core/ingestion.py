"""
Document ingestion service.

Refactored from the original ingest.py to be importable from the API layer.
Accepts an owner parameter for multi-tenant metadata tagging.
"""

from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from core.embeddings import get_vector_db


def get_already_processed_files(owner: str | None = None) -> set[str]:
    """Return set of source filenames already in the DB, optionally filtered by owner."""
    vector_db = get_vector_db()
    results = vector_db.get()
    if not results["metadatas"]:
        return set()
    processed: set[str] = set()
    for m in results["metadatas"]:
        if "source" in m:
            if owner is None or m.get("owner") == owner:
                processed.add(m["source"])
    return processed


def ingest_pdf(file_path: str, owner: str, original_filename: str | None = None) -> int:
    """Ingest a single PDF into ChromaDB with owner metadata.

    Args:
        file_path:         Absolute or relative path to the PDF.
        owner:             Tenant tag – ``"admin"`` or ``"user_<id>"``.
        original_filename: The real name of the uploaded file.  If provided it
                           replaces the temp-path that PyPDFLoader writes into
                           the ``source`` metadata field so that the human-readable
                           name is stored in ChromaDB.

    Returns:
        Number of chunks added.
    """
    vector_db = get_vector_db()

    loader = PyPDFLoader(file_path)
    data = loader.load()

    splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=100)
    chunks = splitter.split_documents(data)

    # Filter out chunks with no meaningful text
    chunks = [c for c in chunks if c.page_content and c.page_content.strip()]

    if not chunks:
        raise ValueError(
            "No extractable text found in the PDF. "
            "The file may be a scanned image or empty."
        )

    # Attach owner tag to every chunk and preserve the original filename
    for chunk in chunks:
        chunk.metadata["owner"] = owner
        if original_filename:
            chunk.metadata["source"] = original_filename

    vector_db.add_documents(chunks)
    return len(chunks)
