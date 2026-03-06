"""
Plagiarism comparison service.

Refactored from the original compare.py to be importable from the API layer.
Accepts a chroma_filter dict so the caller can scope the search to
admin-only / user-only / both.
"""

import os
import re
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any

from langchain_community.document_loaders import PyPDFLoader
from core.embeddings import get_vector_db, get_llm


# ── Helpers ──────────────────────────────────────────────────────

def split_into_sentences(text: str, min_chars: int = 20) -> list[str]:
    """Split text into sentences, discarding fragments < *min_chars*."""
    sentences = re.split(r"(?<=[.!?])\s+", text.strip())
    return [s.strip() for s in sentences if len(s.strip()) > min_chars]


def _display_segments(text: str) -> list[str]:
    """Split text into display segments, preserving all content.

    Uses sentence boundaries first, then falls back to paragraph/line
    breaks so that every piece of visible text is returned.
    """
    if not text or not text.strip():
        return []
    # Try sentence-level split first
    parts = re.split(r"(?<=[.!?])\s+", text.strip())
    # If the whole text stayed as one chunk, try paragraph / line breaks
    if len(parts) <= 1:
        parts = re.split(r"\n\s*\n|\n", text.strip())
    return [p.strip() for p in parts if p.strip()]


def get_similarity_label(score: float) -> tuple[float, str]:
    """Convert a Chroma distance score to (percentage, label)."""
    similarity = round((1 - score) * 100, 2)
    if similarity >= 90:
        return similarity, "DIRECT_COPY"
    if similarity >= 70:
        return similarity, "HIGH_SIMILARITY"
    if similarity >= 50:
        return similarity, "MODERATE_SIMILARITY"
    if similarity >= 30:
        return similarity, "LOW_SIMILARITY"
    return similarity, "MINIMAL_MATCH"


def build_chroma_filter(
    check_admin: bool,
    check_private: bool,
    user_id: str,
    admin_file_list: list[str] | None = None,
    private_file_list: list[str] | None = None,
) -> dict[str, Any] | None:
    """Build a ChromaDB ``where`` filter from the frontend toggles.

    When *_file_list is non-empty, only those specific files are included
    for that dataset.  An empty list (or None) means "use all files in
    the dataset" — nothing is deleted, just filtered at query time.
    """
    parts: list[dict] = []

    if check_admin:
        owner_filter: dict[str, Any] = {"owner": "admin"}
        if admin_file_list:
            parts.append(
                {"$and": [owner_filter, {"source": {"$in": admin_file_list}}]}
            )
        else:
            parts.append(owner_filter)

    if check_private:
        owner_filter = {"owner": f"user_{user_id}"}
        if private_file_list:
            parts.append(
                {"$and": [owner_filter, {"source": {"$in": private_file_list}}]}
            )
        else:
            parts.append(owner_filter)

    if not parts:
        return None
    if len(parts) == 1:
        return parts[0]
    return {"$or": parts}


# ── Core comparison logic ────────────────────────────────────────

def _compare_one_sentence(
    sentence: str,
    page_num: int,
    search_kwargs: dict[str, Any],
) -> dict | None:
    """Compare a single sentence against the DB; returns a match dict or None."""
    vector_db = get_vector_db()
    results = vector_db.similarity_search_with_score(sentence, **search_kwargs)
    for doc, score in results:
        similarity, label = get_similarity_label(score)
        if similarity >= 30:
            return {
                "test_sentence": sentence,
                "source_text": doc.page_content,
                "source_file": doc.metadata.get("source", "Unknown"),
                "source_page": int(doc.metadata.get("page", 0)),
                "similarity": similarity,
                "label": label,
                "page": page_num,
            }
    return None


def _compare_sentences(
    test_sentences: list[str],
    page_num: int,
    chroma_filter: dict | None,
) -> list[dict]:
    """Compare each sentence against the DB using parallel threads."""
    search_kwargs: dict[str, Any] = {"k": 1}
    if chroma_filter:
        search_kwargs["filter"] = chroma_filter

    matches: list[dict] = []
    with ThreadPoolExecutor(max_workers=8) as pool:
        futures = {
            pool.submit(_compare_one_sentence, s, page_num, search_kwargs): s
            for s in test_sentences
        }
        for future in as_completed(futures):
            result = future.result()
            if result:
                matches.append(result)
    return matches


def _ai_explain(test_text: str, source_text: str) -> str | None:
    """Use the LLM for a phrase-level plagiarism explanation."""
    try:
        llm = get_llm()
        prompt = (
            "You are a plagiarism detection assistant. Compare these two text segments carefully.\n\n"
            f'TEXT A (Source Document):\n"{source_text[:600]}"\n\n'
            f'TEXT B (Document Being Checked):\n"{test_text[:600]}"\n\n'
            "Instructions:\n"
            "1. List ONLY the specific sentences or phrases from Text B that are similar to Text A.\n"
            "2. For each match, show the original from Text A and the similar version from Text B.\n"
            '3. If no significant similarities exist, say "No significant matches found."\n\n'
            "Format each match as:\n"
            '- Source: "[exact phrase from Text A]"\n'
            '  Match:  "[similar phrase from Text B]"\n'
            "  Type: [Direct Copy / Paraphrased / Similar Idea]"
        )
        return llm.invoke(prompt)
    except Exception:
        return None


# ── Public entry-point ───────────────────────────────────────────

def run_plagiarism_check(
    file_path: str,
    chroma_filter: dict | None = None,
    original_filename: str | None = None,
) -> dict:
    """Run a full plagiarism check and return a structured report dict.

    The returned dict matches the ``PlagiarismReport`` Pydantic schema.
    """
    loader = PyPDFLoader(file_path)
    pages = loader.load()
    document_name = original_filename or os.path.basename(file_path)

    page_results: list[dict] = []

    for i, page in enumerate(pages):
        content = page.page_content.strip()

        # All text segments for display (keep everything)
        display_sentences = _display_segments(content) if content else ["(No extractable text on this page)"]
        # Only compare longer sentences against the corpus
        compare_sentences = split_into_sentences(content, min_chars=20) if content else []

        raw_matches = (
            _compare_sentences(compare_sentences, i + 1, chroma_filter)
            if compare_sentences
            else []
        )

        total_sentences = len(compare_sentences)
        flagged_sentences = len(raw_matches)
        high_similarity = len([m for m in raw_matches if m["similarity"] >= 70])
        moderate_similarity = len(
            [m for m in raw_matches if 50 <= m["similarity"] < 70]
        )

        # Build match dicts (AI explanations added in a later pass)
        matches_sorted = sorted(
            raw_matches, key=lambda x: x["similarity"], reverse=True
        )
        match_dicts: list[dict] = []
        for m in matches_sorted:
            match_dicts.append(
                {
                    "test_sentence": m["test_sentence"],
                    "source_text": m["source_text"][:300],
                    "source_file": os.path.basename(str(m["source_file"])),
                    "source_page": m["source_page"],
                    "similarity": m["similarity"],
                    "label": m["label"],
                    "ai_explanation": None,
                }
            )

        page_results.append(
            {
                "page": i + 1,
                "total_sentences": total_sentences,
                "flagged_sentences": flagged_sentences,
                "high_similarity": high_similarity,
                "moderate_similarity": moderate_similarity,
                "matches": match_dicts,
                "all_sentences": display_sentences,
            }
        )

    # Add AI explanations only for the top 3 most suspicious matches
    all_match_refs: list[dict] = []
    for pr in page_results:
        for md in pr["matches"]:
            all_match_refs.append(md)
    top_matches = sorted(all_match_refs, key=lambda x: x["similarity"], reverse=True)
    for md in top_matches[:3]:
        if md["similarity"] >= 50:
            md["ai_explanation"] = _ai_explain(md["test_sentence"], md["source_text"])

    total_sentences_all = sum(p["total_sentences"] for p in page_results)
    total_flagged_all = sum(p["flagged_sentences"] for p in page_results)
    overall_plagiarism = 0.0
    if total_sentences_all > 0:
        overall_plagiarism = round(
            (total_flagged_all / total_sentences_all) * 100, 2
        )

    return {
        "document_name": document_name,
        "total_pages": len(pages),
        "total_sentences": total_sentences_all,
        "total_flagged": total_flagged_all,
        "overall_plagiarism_percent": overall_plagiarism,
        "pages": page_results,
    }
