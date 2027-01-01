"""
Document ingestion service.

Refactored from the original ingest.py to be importable from the API layer.
Accepts an owner parameter for multi-tenant metadata tagging.
"""

import os
from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter
from core.embeddings import get_vector_db
from core.source_paths import normalize_source_path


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


def delete_reference_by_owner(filename: str, owner: str) -> int:
    """Delete all chunks from ChromaDB that match the given logical path and owner."""
    vector_db = get_vector_db()
    results = vector_db.get(where={"owner": owner})

    if not results["ids"] or not results["metadatas"]:
        return 0

    target = normalize_source_path(filename)
    ids_to_delete: list[str] = []
    
    for chunk_id, meta in zip(results["ids"], results["metadatas"]):
        source = str(meta.get("source", ""))
        src_norm = normalize_source_path(source)
        if src_norm == target or os.path.basename(source) == filename:
            ids_to_delete.append(chunk_id)

    if ids_to_delete:
        vector_db.delete(ids=ids_to_delete)
    
    return len(ids_to_delete)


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

    # Replace existing chunks for the same file before processing
    if original_filename:
        delete_reference_by_owner(original_filename, owner)

    try:
        loader = PyPDFLoader(file_path)
        data = loader.load()
    except Exception as e:
        raise ValueError(f"Invalid or corrupted PDF: {str(e)}")

    splitter = RecursiveCharacterTextSplitter(chunk_size=500, chunk_overlap=200)
    chunks = splitter.split_documents(data)

    # Attach owner tag to every chunk and preserve the original filename
    for chunk in chunks:
        chunk.metadata["owner"] = owner
        if original_filename:
            chunk.metadata["source"] = normalize_source_path(original_filename)

    batch_size = 100
    for i in range(0, len(chunks), batch_size):
        vector_db.add_documents(chunks[i : i + batch_size])
        
    return len(chunks)
