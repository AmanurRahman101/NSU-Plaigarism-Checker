"""
Core iThenticate-style plagiarism pipeline.

This module adds:
- PDF extraction with OCR fallback for scanned pages
- Text cleaning + preprocessing
- N-gram shingling and hash fingerprinting
- Sentence-BERT paragraph similarity
- Weighted plagiarism reporting
"""

# pyright: reportMissingImports=false

from __future__ import annotations

import hashlib
import io
import json
import os
import re
import string
from collections import Counter
from typing import Any

import fitz  # PyMuPDF
import numpy as np
import pytesseract
from PIL import Image
from nltk.stem import PorterStemmer
from nltk.tokenize import sent_tokenize

from db.models import IndexedDocument
from core.embeddings import get_vector_db

DEFAULT_SHINGLE_SIZE = 8  # Increased from 5 to 8 to avoid matching very short, common phrases
MIN_MATCH_WORDS = 8
PARAPHRASE_THRESHOLD = 0.60  # Decreased to 0.60 to better catch paraphrased academic paragraphs
MAX_EXACT_MATCHES_PER_SOURCE = 30

# Exclude common academic template phrases from matching
ACADEMIC_BLACKLIST = {
    "follow-up from last week", "work narrative", "tasks completed", "challenges faced", 
    "progress made", "target for next weekly update", "weekly report", "references", 
    "introduction", "conclusion", "abstract"
}

# Exclude domain-specific technical terms from generating false positives
TECHNICAL_KEYWORDS = {
    "chromadb", "ollama", "langchain", "fastapi", "nomic-embed-text", "rag"
}

# Lightweight fallback stopwords in case NLTK corpus is unavailable.
_FALLBACK_STOPWORDS = {
    "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "has", "he", "in",
    "is", "it", "its", "of", "on", "that", "the", "to", "was", "were", "will", "with", "or",
    "this", "these", "those", "you", "your", "we", "our", "they", "their", "i", "me", "my",
    "not", "no", "if", "then", "than", "there", "here", "when", "where", "which", "who", "whom",
}

_SENTENCE_MODEL = None


def _get_stopwords() -> set[str]:
    try:
        from nltk.corpus import stopwords

        return set(stopwords.words("english"))
    except Exception:
        return _FALLBACK_STOPWORDS


def _get_sentence_model():
    global _SENTENCE_MODEL
    if _SENTENCE_MODEL is None:
        from sentence_transformers import SentenceTransformer

        _SENTENCE_MODEL = SentenceTransformer("all-MiniLM-L6-v2")
    return _SENTENCE_MODEL


def _normalize_space(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def _is_valid_match(text: str) -> bool:
    """Apply filtering rules: Minimum word threshold, blacklist, and technical keywords."""
    words = text.split()
    
    # rule 1: MINIMUM WORD THRESHOLD
    if len(words) < MIN_MATCH_WORDS:
        return False
        
    text_lower = text.lower()
    
    # rule 3: EXCLUDE COMMON ACADEMIC TEMPLATE PHRASES
    # rule 3: EXCLUDE COMMON ACADEMIC TEMPLATE PHRASES
    text_clean = text_lower.strip(string.punctuation)
    if any(phrase == text_clean for phrase in ACADEMIC_BLACKLIST):
        return False
    # rule 6: TECHNICAL KEYWORD EXCLUSION
    # Don't drop a fully copied sentence just because it contains a framework name.
    # Only drop the match if half or more of the text is purely technical jargon.
    technical_count = 0
    for token in words:
        if token.strip(string.punctuation).lower() in TECHNICAL_KEYWORDS:
            technical_count += 1
            
    if len(words) > 0 and (technical_count / len(words)) >= 0.5:
        return False

    return True


def _normalize_match_key(text: str) -> str:
    """Normalize text for lightweight fuzzy matching across pages."""
    text_lower = text.lower()
    # Strip all punctuation and convert whitespace to single spaces for reliable fuzzy search
    no_punctuation = text_lower.translate(str.maketrans("", "", string.punctuation))
    return re.sub(r"\s+", " ", no_punctuation).strip()


def _ocr_page(page: fitz.Page) -> str:
    pix = page.get_pixmap(matrix=fitz.Matrix(2.0, 2.0))
    image = Image.open(io.BytesIO(pix.tobytes("png")))
    return pytesseract.image_to_string(image)



def _filter_structural_headings(page_texts: list[str]) -> list[str]:
    import string, re
    cleaned = []
    is_first_chunk = True

    for text in page_texts:
        chunks = re.split(r'\n\s*\n+', text)
        valid_chunks = []
        for chunk in chunks:
            clean_chunk = chunk.strip()
            if not clean_chunk:
                valid_chunks.append(chunk)
                continue
                
            words = clean_chunk.split()
            
            if is_first_chunk:
                is_first_chunk = False
                if len(words) < 15 and not any(c in string.punctuation for c in clean_chunk):
                    continue
                    
            if len(words) < 10:
                continue
                
            if len(words) < 15 and not re.search(r'[.!?:]$', clean_chunk):
                continue
                
            if not any(c in string.punctuation for c in clean_chunk):
                continue
                
            valid_chunks.append(chunk)
            
        cleaned.append('\n\n'.join(valid_chunks))
    return cleaned


def _drop_repeated_headers_footers(page_texts: list[str]) -> list[str]:
    first_lines: list[str] = []
    last_lines: list[str] = []

    page_lines: list[list[str]] = []
    for text in page_texts:
        lines = [line.strip() for line in text.splitlines() if line.strip()]
        page_lines.append(lines)
        if lines:
            first_lines.append(lines[0].lower())
            last_lines.append(lines[-1].lower())

    header_counts = Counter(first_lines)
    footer_counts = Counter(last_lines)

    repeated_headers = {line for line, count in header_counts.items() if count >= 2 and len(line) < 120}
    repeated_footers = {line for line, count in footer_counts.items() if count >= 2 and len(line) < 120}

    cleaned_pages: list[str] = []
    for lines in page_lines:
        filtered: list[str] = []
        for line in lines:
            low = line.lower()
            if low in repeated_headers or low in repeated_footers:
                continue
            if re.match(r"^(page\s+)?\d+$", low):
                continue
            filtered.append(line)
        cleaned_pages.append("\n".join(filtered))

    return cleaned_pages


def _strip_bibliography_section(text: str) -> str:
    # Stop processing at bibliography-like headings.
    pattern = re.compile(
        r"\n\s*(references|bibliography|works\s+cited|literature\s+cited)\s*[:\-]?\s*\n",
        flags=re.IGNORECASE,
    )
    match = pattern.search(text)
    if match:
        return text[: match.start()].strip()
    return text.strip()


def _trim_bibliography_pages(cleaned_pages: list[str]) -> list[str]:
    """Cut text from the first bibliography heading onward while preserving page indices."""
    heading = re.compile(
        r"^\s*(references|bibliography|works\s+cited|literature\s+cited)\s*[:\-]?\s*$",
        flags=re.IGNORECASE,
    )

    trimmed: list[str] = []
    stop = False
    for page_text in cleaned_pages:
        if stop:
            trimmed.append("")
            continue

        lines = [line for line in page_text.splitlines()]
        cut_index = None
        for index, line in enumerate(lines):
            if heading.match(line.strip()):
                cut_index = index
                break

        if cut_index is None:
            trimmed.append(page_text)
            continue

        kept = "\n".join(lines[:cut_index]).strip()
        trimmed.append(kept)
        stop = True

    return trimmed


def _find_page_for_text(text: str, page_texts: list[str]) -> int:
    """Locate the first page containing text using normalized exact/prefix match."""
    needle = _normalize_match_key(_normalize_space(text))
    if not needle:
        return 1

    for index, page_text in enumerate(page_texts, start=1):
        haystack = _normalize_match_key(_normalize_space(page_text))
        if not haystack:
            continue
        if needle in haystack:
            return index

    if len(needle) >= 18:
        prefix = needle[: max(10, int(len(needle) * 0.6))]
        for index, page_text in enumerate(page_texts, start=1):
            haystack = _normalize_match_key(_normalize_space(page_text))
            if prefix and prefix in haystack:
                return index

    return 1


def split_into_paragraphs_with_pages(page_texts: list[str]) -> list[tuple[int, str]]:
    """Split text into sentence-bound chunks while preserving the original document page."""
    items: list[tuple[int, str]] = []

    for page_number, page_text in enumerate(page_texts, start=1):
        if not _normalize_space(page_text):
            continue

        raw_blocks = [chunk for chunk in re.split(r"\n\s*\n+", page_text) if _normalize_space(chunk)]
        
        for block in raw_blocks:
            sentences = sent_tokenize(block)
            bucket: list[str] = []
            
            for sentence in sentences:
                clean_sent = _normalize_space(sentence)
                if not clean_sent:
                    continue
                bucket.append(clean_sent)
                
                # Create chunks of ~4 sentences to mimic standard paragraphs
                if len(bucket) >= 4:
                    merged = " ".join(bucket)
                    if len(merged) >= 40:
                        items.append((page_number, merged))
                    bucket = []
                    
            if bucket:
                merged = " ".join(bucket)
                if len(merged) >= 40:
                    items.append((page_number, merged))

    return items


def extract_pdf_text(file_path: str) -> dict[str, Any]:
    """Extract PDF text with OCR fallback for image-only pages."""
    doc = fitz.open(file_path)
    page_texts: list[str] = []

    for page in doc:
        text = page.get_text("text") or ""
        # OCR fallback for likely scanned pages.
        if len(_normalize_space(text)) < 40:
            try:
                text = _ocr_page(page)
            except Exception:
                # Keep best-effort text when OCR engine is unavailable.
                pass
        page_texts.append(text)

    cleaned_pages = _drop_repeated_headers_footers(page_texts)
    trimmed_pages = _trim_bibliography_pages(cleaned_pages)
    
    # Prune titles and structural lines before passing to similarity engines
    trimmed_pages = _filter_structural_headings(trimmed_pages)
    
    merged_text = "\n\n".join([page for page in trimmed_pages if _normalize_space(page)])
    merged_text = _strip_bibliography_section(merged_text)

    return {
        "raw_text": merged_text,
        "total_pages": len(page_texts),
        "page_texts": trimmed_pages,
    }


def preprocess_text(raw_text: str) -> dict[str, Any]:
    """Return raw text and cleaned text for lexical fingerprinting."""
    lower = raw_text.lower()
    no_punctuation = lower.translate(str.maketrans("", "", string.punctuation))
    tokens = re.findall(r"[a-z0-9]+", no_punctuation)

    # Note: We intentionally DO NOT remove stopwords or apply stemming here,
    # because doing so would result in exact match strings that the frontend
    # UI cannot physically find and highlight within the original PDF text.

    cleaned_text = " ".join(tokens)
    return {
        "raw_text": raw_text,
        "cleaned_text": cleaned_text,
        "tokens": tokens,
    }


def split_into_paragraphs(raw_text: str) -> list[str]:
    chunks: list[str] = []
    
    raw_blocks = [chunk for chunk in re.split(r"\n\s*\n+", raw_text) if _normalize_space(chunk)]
    
    for block in raw_blocks:
        sentences = sent_tokenize(block)
        bucket: list[str] = []
        for sentence in sentences:
            clean_sent = _normalize_space(sentence)
            if not clean_sent:
                continue
            bucket.append(clean_sent)
            
            if len(bucket) >= 4:
                merged = " ".join(bucket)
                if len(merged) >= 40:
                    chunks.append(merged)
                bucket = []
                
        if bucket:
            merged = " ".join(bucket)
            if len(merged) >= 40:
                chunks.append(merged)

    return chunks


def generate_shingles(tokens: list[str], n: int = DEFAULT_SHINGLE_SIZE) -> list[str]:
    if n <= 0 or len(tokens) < n:
        return []
    return [" ".join(tokens[i : i + n]) for i in range(len(tokens) - n + 1)]


def hash_shingles(shingles: list[str], algorithm: str = "sha1") -> set[str]:
    fingerprints: set[str] = set()
    for shingle in shingles:
        if algorithm == "md5":
            digest = hashlib.md5(shingle.encode("utf-8")).hexdigest()
        else:
            digest = hashlib.sha1(shingle.encode("utf-8")).hexdigest()
        fingerprints.add(digest)
    return fingerprints


def _hashing_fallback_embeddings(paragraphs: list[str], dim: int = 384) -> np.ndarray:
    vectors = np.zeros((len(paragraphs), dim), dtype=np.float32)
    for row, paragraph in enumerate(paragraphs):
        tokens = re.findall(r"[a-z0-9]+", paragraph.lower())
        for token in tokens:
            idx = hash(token) % dim
            vectors[row, idx] += 1.0

    norms = np.linalg.norm(vectors, axis=1, keepdims=True)
    norms[norms == 0.0] = 1.0
    return vectors / norms


def encode_paragraphs(paragraphs: list[str]) -> np.ndarray:
    if not paragraphs:
        return np.zeros((0, 384), dtype=np.float32)

    try:
        model = _get_sentence_model()
        vectors = model.encode(
            paragraphs,
            convert_to_numpy=True,
            normalize_embeddings=True,
            show_progress_bar=False,
        )
        return vectors.astype(np.float32)
    except Exception:
        # Lightweight alternative when transformer runtime is unavailable.
        return _hashing_fallback_embeddings(paragraphs)


def jaccard_similarity(set_a: set[str], set_b: set[str]) -> float:
    if not set_a and not set_b:
        return 0.0
    union = set_a | set_b
    if not union:
        return 0.0
    intersection = set_a & set_b
    return (len(intersection) / len(union)) * 100.0


def _to_float_matrix(raw_embeddings: Any) -> np.ndarray:
    if not raw_embeddings:
        return np.zeros((0, 384), dtype=np.float32)

    arr = np.array(raw_embeddings, dtype=np.float32)
    if arr.ndim == 1:
        arr = arr.reshape(1, -1)

    norms = np.linalg.norm(arr, axis=1, keepdims=True)
    norms[norms == 0.0] = 1.0
    return arr / norms


def _build_hash_to_shingle(shingles: list[str]) -> dict[str, str]:
    mapping: dict[str, str] = {}
    for shingle in shingles:
        digest = hashlib.sha1(shingle.encode("utf-8")).hexdigest()
        mapping.setdefault(digest, shingle)
    return mapping


def _filter_indexed_documents(
    indexed_docs: list[IndexedDocument],
    check_admin: bool,
    check_private: bool,
    user_id: str,
    admin_file_list: list[str] | None,
    private_file_list: list[str] | None,
    active_sources_by_owner: dict[str, set[str]] | None = None,
) -> list[IndexedDocument]:
    admin_set = set(admin_file_list or [])
    private_set = set(private_file_list or [])
    private_owner = f"user_{user_id}"

    selected: list[IndexedDocument] = []
    for doc in indexed_docs:
        if active_sources_by_owner is not None:
            active_set = active_sources_by_owner.get(doc.owner)
            if active_set is not None and doc.document_name not in active_set:
                continue

        if doc.owner == "admin":
            if not check_admin:
                continue
            if admin_set and doc.document_name not in admin_set:
                continue
            selected.append(doc)
            continue

        if doc.owner == private_owner:
            if not check_private:
                continue
            if private_set and doc.document_name not in private_set:
                continue
            selected.append(doc)

    return selected


def _collect_active_sources_by_owner(owners: list[str]) -> dict[str, set[str]]:
    """Build owner -> active source filenames map from ChromaDB metadata."""
    vector_db = get_vector_db()
    owner_to_sources: dict[str, set[str]] = {}

    for owner in owners:
        results = vector_db.get(where={"owner": owner})
        sources: set[str] = set()
        for meta in results.get("metadatas") or []:
            source = os.path.basename(str(meta.get("source", "")).strip())
            if source:
                sources.add(source)
        owner_to_sources[owner] = sources

    return owner_to_sources


def index_document(
    db,
    file_path: str,
    owner: str,
    document_name: str,
    shingle_size: int = DEFAULT_SHINGLE_SIZE,
) -> dict[str, Any]:
    """Extract, preprocess, fingerprint, embed, and persist a document."""
    extracted = extract_pdf_text(file_path)
    preprocessed = preprocess_text(extracted["raw_text"])

    shingles = generate_shingles(preprocessed["tokens"], n=shingle_size)
    fingerprints = hash_shingles(shingles, algorithm="sha1")

    paragraphs = split_into_paragraphs(extracted["raw_text"])
    paragraph_embeddings = encode_paragraphs(paragraphs)

    existing = (
        db.query(IndexedDocument)
        .filter(
            IndexedDocument.owner == owner,
            IndexedDocument.document_name == document_name,
        )
        .first()
    )

    payload = {
        "owner": owner,
        "document_name": document_name,
        "raw_text": extracted["raw_text"],
        "cleaned_text": preprocessed["cleaned_text"],
        "shingles_json": json.dumps(shingles),
        "fingerprints_json": json.dumps(sorted(fingerprints)),
        "paragraphs_json": json.dumps(paragraphs),
        "paragraph_embeddings_json": json.dumps(paragraph_embeddings.tolist()),
        "total_pages": extracted["total_pages"],
    }

    if existing:
        for key, value in payload.items():
            setattr(existing, key, value)
        record = existing
    else:
        record = IndexedDocument(**payload)
        db.add(record)

    db.flush()

    return {
        "document_id": record.id,
        "document_name": document_name,
        "owner": owner,
        "total_pages": extracted["total_pages"],
        "paragraphs_indexed": len(paragraphs),
        "fingerprints_count": len(fingerprints),
    }


def generate_plagiarism_report(
    db,
    file_path: str,
    user_id: str,
    check_admin: bool,
    check_private: bool,
    admin_file_list: list[str] | None = None,
    private_file_list: list[str] | None = None,
    original_filename: str | None = None,
    shingle_size: int = DEFAULT_SHINGLE_SIZE,
) -> dict[str, Any]:
    """Run an iThenticate-style plagiarism check against indexed local documents."""
    extracted = extract_pdf_text(file_path)
    page_texts: list[str] = extracted.get("page_texts") or []
    preprocessed = preprocess_text(extracted["raw_text"])

    query_shingles = generate_shingles(preprocessed["tokens"], n=shingle_size)
    query_fingerprints = hash_shingles(query_shingles)
    query_hash_to_shingle = _build_hash_to_shingle(query_shingles)

    paragraph_items = split_into_paragraphs_with_pages(page_texts)
    query_paragraph_pages = [item[0] for item in paragraph_items]
    query_paragraphs = [item[1] for item in paragraph_items]
    if not query_paragraphs:
        query_paragraphs = split_into_paragraphs(extracted["raw_text"])
        query_paragraph_pages = [1 for _ in query_paragraphs]

    query_embeddings = encode_paragraphs(query_paragraphs)

    all_docs = db.query(IndexedDocument).all()
    owners_for_filter: list[str] = []
    if check_admin:
        owners_for_filter.append("admin")
    if check_private:
        owners_for_filter.append(f"user_{user_id}")

    try:
        active_sources_by_owner = _collect_active_sources_by_owner(owners_for_filter)
    except Exception:
        # Fall back to indexed-doc-only filtering if vector DB metadata is unavailable.
        active_sources_by_owner = None

    source_docs = _filter_indexed_documents(
        all_docs,
        check_admin=check_admin,
        check_private=check_private,
        user_id=user_id,
        admin_file_list=admin_file_list,
        private_file_list=private_file_list,
        active_sources_by_owner=active_sources_by_owner,
    )

    exact_matches: list[dict[str, Any]] = []
    paraphrase_matches: list[dict[str, Any]] = []
    matched_sources: list[dict[str, Any]] = []
    warnings: list[str] = []

    union_source_fingerprints: set[str] = set()
    matched_query_paragraph_indexes: set[int] = set()
    matched_query_sentence_set: set[str] = set()

    total_chunks = len(query_paragraphs)

    for source_doc in source_docs:
        # rule 5: SELF-COMPARISON GUARD
        if source_doc.document_name == (original_filename or os.path.basename(file_path)):
            warnings.append(f"Skipped self-comparison with {source_doc.document_name}")
            continue

        exact_count_start = len(exact_matches)
        paraphrase_count_start = len(paraphrase_matches)

        source_fingerprints = set(json.loads(source_doc.fingerprints_json or "[]"))
        source_shingles = json.loads(source_doc.shingles_json or "[]")
        source_hash_to_shingle = _build_hash_to_shingle(source_shingles)

        union_source_fingerprints.update(source_fingerprints)

        overlap_hashes = query_fingerprints & source_fingerprints
        for digest in list(overlap_hashes)[:MAX_EXACT_MATCHES_PER_SOURCE]:
            matched_text = query_hash_to_shingle.get(digest) or source_hash_to_shingle.get(digest) or ""
            if not matched_text:
                continue
            if not _is_valid_match(matched_text):
                continue
            document_page = _find_page_for_text(matched_text, page_texts)
            exact_matches.append(
                {
                    "matched_text": matched_text,
                    "source_document": source_doc.document_name,
                    "source_owner": source_doc.owner,
                    "match_type": "exact",
                    "similarity_score": 100.0,
                    "document_page": document_page,
                    "source_page": 0,
                }
            )

        source_paragraphs = json.loads(source_doc.paragraphs_json or "[]")
        source_embeddings = _to_float_matrix(json.loads(source_doc.paragraph_embeddings_json or "[]"))

        semantic_scores: list[float] = []
        if len(query_embeddings) > 0 and len(source_embeddings) > 0:
            sim_matrix = np.matmul(query_embeddings, source_embeddings.T)
            for q_idx in range(sim_matrix.shape[0]):
                best_idx = int(np.argmax(sim_matrix[q_idx]))
                score = float(sim_matrix[q_idx, best_idx])

                query_text = query_paragraphs[q_idx]

                if score >= PARAPHRASE_THRESHOLD and _is_valid_match(query_text):
                    q_sentences = sent_tokenize(query_text)
                    s_text_raw = source_paragraphs[best_idx] if best_idx < len(source_paragraphs) else ""
                    s_sentences = sent_tokenize(s_text_raw) if s_text_raw else []

                    if not q_sentences or not s_sentences:
                        continue

                    q_sent_emb = encode_paragraphs(q_sentences)
                    s_sent_emb = encode_paragraphs(s_sentences)
                    
                    if len(q_sent_emb) > 0 and len(s_sent_emb) > 0:
                        sent_sim_matrix = np.matmul(q_sent_emb, s_sent_emb.T)
                        
                        consecutive_matches = []
                        document_page = query_paragraph_pages[q_idx] if q_idx < len(query_paragraph_pages) else 1
                        
                        for qs_idx, q_sent in enumerate(q_sentences):
                            best_s_idx = int(np.argmax(sent_sim_matrix[qs_idx]))
                            sent_score = float(sent_sim_matrix[qs_idx, best_s_idx])

                            if len(q_sent.split()) < 10:
                                continue
                                
                            if sent_score >= PARAPHRASE_THRESHOLD and _is_valid_match(q_sent):
                                semantic_scores.append(sent_score)
                                matched_query_sentence_set.add(q_sent)
                                consecutive_matches.append((q_sent, s_sentences[best_s_idx], sent_score))
                            else:
                                if consecutive_matches:
                                    merged_q = " ".join([m[0] for m in consecutive_matches])
                                    merged_s = " ".join([m[1] for m in consecutive_matches])
                                    avg_score = sum([m[2] for m in consecutive_matches]) / len(consecutive_matches)
                                    paraphrase_matches.append({
                                        "matched_text": merged_q,
                                        "source_text": merged_s,
                                        "source_document": source_doc.document_name,
                                        "source_owner": source_doc.owner,
                                        "match_type": "paraphrase",
                                        "similarity_score": round(avg_score * 100.0, 2),
                                        "document_page": document_page,
                                        "source_page": 0,
                                    })
                                    consecutive_matches = []
                                    
                        if consecutive_matches:
                            merged_q = " ".join([m[0] for m in consecutive_matches])
                            merged_s = " ".join([m[1] for m in consecutive_matches])
                            avg_score = sum([m[2] for m in consecutive_matches]) / len(consecutive_matches)
                            paraphrase_matches.append({
                                "matched_text": merged_q,
                                "source_text": merged_s,
                                "source_document": source_doc.document_name,
                                "source_owner": source_doc.owner,
                                "match_type": "paraphrase",
                                "similarity_score": round(avg_score * 100.0, 2),
                                "document_page": document_page,
                                "source_page": 0,
                            })

        source_exact_matched_chunks = len(exact_matches) - exact_count_start
        source_fingerprint_score = round(min(100.0, (source_exact_matched_chunks / total_chunks) * 100.0), 2) if total_chunks > 0 else 0.0

        source_semantic_matched_chunks = len(paraphrase_matches) - paraphrase_count_start
        source_semantic_score = round(min(100.0, (source_semantic_matched_chunks / total_chunks) * 100.0), 2) if total_chunks > 0 else 0.0

        combined_score = round((0.7 * source_fingerprint_score) + (0.3 * source_semantic_score), 2)

        if source_fingerprint_score > 0 or source_semantic_score > 0:
            matched_sources.append(
                {
                    "source_document": source_doc.document_name,
                    "source_owner": source_doc.owner,
                    "fingerprint_similarity": source_fingerprint_score,
                    "semantic_similarity": source_semantic_score,
                    "combined_similarity": combined_score,
                }
            )

    matched_sources.sort(key=lambda item: item["combined_similarity"], reverse=True)

    total_chunks = len(query_paragraphs)

    exact_matched_chunks = len(exact_matches)
    overall_fingerprint_score = round(min(100.0, (exact_matched_chunks / total_chunks) * 100.0), 2) if total_chunks > 0 else 0.0

    semantic_matched_chunks = len(paraphrase_matches)
    overall_semantic_score = round(min(100.0, (semantic_matched_chunks / total_chunks) * 100.0), 2) if total_chunks > 0 else 0.0

    overall_similarity_score = round((overall_fingerprint_score * 0.7) + (overall_semantic_score * 0.3), 2)

    return {
        "document_name": original_filename or os.path.basename(file_path),
        "overall_similarity_score": overall_similarity_score,
        "overall_similarity_components": {
            "fingerprint_score": overall_fingerprint_score,
            "semantic_score": overall_semantic_score,
        },
        "matched_sources": matched_sources,
        "exact_matches": exact_matches,
        "paraphrase_matches": paraphrase_matches,
        "is_plagiarized": overall_similarity_score > 20.0,
        "total_pages": extracted["total_pages"],
        "total_paragraphs": len(query_paragraphs),
        "total_exact_matches": len(exact_matches),
        "total_paraphrase_matches": len(paraphrase_matches),
        "warnings": warnings,
    }
