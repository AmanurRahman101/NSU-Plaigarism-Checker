"""
Shared Chroma + Ollama initialisation.

Every module that needs the vector DB or the LLM should import from here
so that the whole app uses a single ChromaDB collection.
"""

import os
from langchain_ollama import OllamaEmbeddings, OllamaLLM
from langchain_chroma import Chroma
from config import CHROMA_DB_DIR, COLLECTION_NAME

_embeddings = None
_vector_db = None
_llm = None


def get_embeddings() -> OllamaEmbeddings:
    global _embeddings
    if _embeddings is None:
        _embeddings = OllamaEmbeddings(model="nomic-embed-text")
    return _embeddings


def get_vector_db() -> Chroma:
    global _vector_db
    if _vector_db is None:
        os.makedirs(CHROMA_DB_DIR, exist_ok=True)
        _vector_db = Chroma(
            collection_name=COLLECTION_NAME,
            persist_directory=CHROMA_DB_DIR,
            embedding_function=get_embeddings(),
            collection_metadata={"hnsw:space": "cosine"},
        )
    return _vector_db


def get_llm() -> OllamaLLM:
    global _llm
    if _llm is None:
        _llm = OllamaLLM(model="llama3.2:3b")
    return _llm
