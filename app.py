"""
FastAPI backend for the Document RAG & Plagiarism Checker project.
"""
import os
import shutil
import tempfile
from pathlib import Path

from fastapi import FastAPI, HTTPException, UploadFile, File, Form
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

# Project paths - data lives in ../data relative to this file
BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR.parent / "data"
SOURCE_DIR = DATA_DIR / "source_papers"
TEST_DIR = DATA_DIR / "test_zone"
DB_DIR = DATA_DIR / "chroma_db"

app = FastAPI(title="Document RAG & Plagiarism Checker")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Frontend directory
FRONTEND_DIR = BASE_DIR / "frontend"


class AskRequest(BaseModel):
    question: str


class AskResponse(BaseModel):
    answer: str
    sources: list[dict]


class IngestResponse(BaseModel):
    message: str
    files_processed: int
    chunks_added: int


class CompareResponse(BaseModel):
    document: str
    overall_plagiarism: float
    total_sentences: int
    flagged_sentences: int
    high_similarity: int
    pages: list[dict]
    matches: list[dict]
    verdict: str


def ensure_dirs():
    """Ensure data directories exist."""
    for d in [DATA_DIR, SOURCE_DIR, TEST_DIR]:
        d.mkdir(parents=True, exist_ok=True)


def get_rag_chain():
    """Lazy-load the RAG chain."""
    from langchain_ollama import OllamaLLM, OllamaEmbeddings
    from langchain_chroma import Chroma
    from langchain_core.prompts import ChatPromptTemplate
    from langchain_classic.chains import create_retrieval_chain
    from langchain_classic.chains.combine_documents import create_stuff_documents_chain

    embeddings = OllamaEmbeddings(model="nomic-embed-text")
    vector_db = Chroma(persist_directory=str(DB_DIR), embedding_function=embeddings)
    retriever = vector_db.as_retriever(search_kwargs={"k": 10})
    llm = OllamaLLM(model="llama3.2:1b")

    system_prompt = (
        "You are a research assistant. I have provided 10 chunks from a document. "
        "The title and author are usually in the first few chunks. "
        "Examine all chunks carefully. If you see a large centered text or a formal title, report it. "
        "\n\nContext: {context}"
    )
    prompt = ChatPromptTemplate.from_messages([
        ("system", system_prompt),
        ("human", "{input}"),
    ])
    qa_chain = create_stuff_documents_chain(llm, prompt)
    return create_retrieval_chain(retriever, qa_chain)


def get_vector_db():
    """Lazy-load Chroma vector DB."""
    from langchain_ollama import OllamaEmbeddings
    from langchain_chroma import Chroma

    embeddings = OllamaEmbeddings(model="nomic-embed-text")
    return Chroma(persist_directory=str(DB_DIR), embedding_function=embeddings)


def get_llm():
    """Lazy-load Ollama LLM."""
    from langchain_ollama import OllamaLLM
    return OllamaLLM(model="llama3.2:1b")


@app.get("/")
async def root():
    """Serve the frontend."""
    index_path = FRONTEND_DIR / "index.html"
    if index_path.exists():
        return FileResponse(index_path)
    return {"message": "Document RAG API. Place frontend in ./frontend/index.html"}


@app.get("/api/health")
async def health():
    """Check if Ollama is reachable."""
    try:
        from langchain_ollama import OllamaLLM
        llm = OllamaLLM(model="llama3.2:1b")
        llm.invoke("say ok")
        return {"status": "ok", "ollama": "connected"}
    except Exception as e:
        return {"status": "error", "ollama": str(e)}


@app.post("/api/ask", response_model=AskResponse)
async def ask(request: AskRequest):
    """Ask a question about the ingested documents."""
    if not request.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty")
    try:
        rag_chain = get_rag_chain()
        response = rag_chain.invoke({"input": request.question})
        sources = [
            {
                "source": doc.metadata.get("source", "Unknown"),
                "page": doc.metadata.get("page", "N/A"),
            }
            for doc in response["context"]
        ]
        return AskResponse(answer=response["answer"], sources=sources)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/ingest", response_model=IngestResponse)
async def ingest_files(files: list[UploadFile] = File(...)):
    """Upload and ingest PDFs into the vector database."""
    ensure_dirs()
    from langchain_community.document_loaders import PyPDFLoader
    from langchain_text_splitters import RecursiveCharacterTextSplitter

    vector_db = get_vector_db()
    text_splitter = RecursiveCharacterTextSplitter(chunk_size=1000, chunk_overlap=100)
    files_processed = 0
    chunks_added = 0

    for upload in files:
        if not upload.filename or not upload.filename.lower().endswith(".pdf"):
            continue
        try:
            dest = SOURCE_DIR / upload.filename
            with open(dest, "wb") as f:
                f.write(await upload.read())
            loader = PyPDFLoader(str(dest))
            docs = loader.load()
            chunks = text_splitter.split_documents(docs)
            vector_db.add_documents(chunks)
            files_processed += 1
            chunks_added += len(chunks)
        except Exception as e:
            raise HTTPException(status_code=500, detail=f"Error processing {upload.filename}: {str(e)}")

    return IngestResponse(
        message=f"Ingested {files_processed} file(s)",
        files_processed=files_processed,
        chunks_added=chunks_added,
    )


@app.post("/api/compare", response_model=CompareResponse)
async def compare_file(file: UploadFile = File(...)):
    """Upload a PDF and run plagiarism check against the source documents."""
    ensure_dirs()
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="PDF file required")

    import re
    from langchain_community.document_loaders import PyPDFLoader

    try:
        dest = TEST_DIR / file.filename
        with open(dest, "wb") as f:
            f.write(await file.read())

        vector_db = get_vector_db()
        llm = get_llm()
        loader = PyPDFLoader(str(dest))
        pages = loader.load()

        def split_sentences(text):
            sentences = re.split(r"(?<=[.!?])\s+", text.strip())
            return [s.strip() for s in sentences if len(s.strip()) > 20]

        def get_label(score):
            sim = round((1 - score) * 100, 2)
            if sim >= 90: return sim, "DIRECT COPY"
            if sim >= 70: return sim, "HIGH SIMILARITY"
            if sim >= 50: return sim, "MODERATE SIMILARITY"
            if sim >= 30: return sim, "LOW SIMILARITY"
            return sim, "MINIMAL MATCH"

        all_matches = []
        page_results = []

        for i, page in enumerate(pages):
            content = page.page_content.strip()
            if not content or len(content) < 50:
                continue
            sentences = split_sentences(content)
            if not sentences:
                continue

            matches = []
            for sent in sentences:
                results = vector_db.similarity_search_with_score(sent, k=1)
                for doc, score in results:
                    sim, label = get_label(score)
                    if sim >= 30:
                        matches.append({
                            "test_sentence": sent[:300],
                            "source_text": doc.page_content[:300],
                            "source_file": os.path.basename(doc.metadata.get("source", "Unknown")),
                            "source_page": doc.metadata.get("page", "N/A"),
                            "similarity": sim,
                            "label": label,
                            "page": i + 1,
                        })
            all_matches.extend(matches)
            page_results.append({
                "page": i + 1,
                "total_sentences": len(sentences),
                "flagged": len(matches),
                "high": len([m for m in matches if m["similarity"] >= 70]),
            })

        total_sentences = sum(p["total_sentences"] for p in page_results)
        total_flagged = sum(p["flagged"] for p in page_results)
        total_high = sum(p["high"] for p in page_results)
        overall = round((total_flagged / total_sentences) * 100, 2) if total_sentences else 0

        if overall >= 50:
            verdict = "High plagiarism detected"
        elif overall >= 25:
            verdict = "Moderate plagiarism detected"
        elif overall > 0:
            verdict = "Minor similarities found"
        else:
            verdict = "No significant plagiarism detected"

        return CompareResponse(
            document=file.filename,
            overall_plagiarism=overall,
            total_sentences=total_sentences,
            flagged_sentences=total_flagged,
            high_similarity=total_high,
            pages=page_results,
            matches=all_matches[:50],
            verdict=verdict,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
