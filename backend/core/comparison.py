"""
Plagiarism comparison service.

Refactored from the original compare.py to be importable from the API layer.
Accepts a chroma_filter dict so the caller can scope the search to
admin-only / user-only / both.
"""

import os
import re
import unicodedata
import json
from typing import Any, Callable

from langchain_community.document_loaders import PyPDFLoader
from core.embeddings import get_vector_db, get_embeddings
from core.source_paths import display_source_file, normalize_source_path


# Precompiled regexes (module-level, shared across threads — re objects are thread-safe).
_WHITESPACE_RE = re.compile(r"\s+")
_WORD_RE = re.compile(r"[a-z0-9]+(?:'[a-z0-9]+)?")
_SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?])\s+")

# How many sentence-level Chroma queries to send in a single batched call.
# Keeps one Ollama batch + one Chroma query per group, without unbounded memory.
_BATCH_QUERY_SIZE = 64


SOURCE_COLOR_PALETTE = [
    "#ef4444",
    "#f97316",
    "#f59e0b",
    "#0ea5e9",
    "#10b981",
    "#8b5cf6",
    "#ec4899",
    "#14b8a6",
]

MIN_MATCH_PHRASE_WORDS = 8
MIN_SENTENCE_WORDS_FOR_COVERAGE = 6
COMMON_TEXT_SOURCE_THRESHOLD = 3
COMMON_TEXT_MAX_WORDS = 20
PARAPHRASE_SIMILARITY_THRESHOLD = 85.0


# ── Helpers ──────────────────────────────────────────────────────

def split_into_sentences(text: str) -> list[str]:
    """Split text into sentences, discarding fragments < 10 chars."""
    # Collapse whitespace (incl. newlines) so sentence-boundary regex works reliably
    text = _WHITESPACE_RE.sub(" ", text.strip())
    sentences = _SENTENCE_SPLIT_RE.split(text)
    return [s.strip() for s in sentences if len(s.strip()) >= 10]


def _is_quoted(sentence: str) -> bool:
    """Check if a sentence is entirely wrapped in quotation marks."""
    s = sentence.strip()
    if not s:
        return False
    quotes = {('"', '"'), ("'", "'"), ('“', '”'), ('‘', '’'), ('«', '»')}
    return any(s.startswith(q[0]) and s.endswith(q[1]) for q in quotes)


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


def _normalize_for_comparison(text: str) -> str:
    """Normalize text for exact comparison: NFKC, lowercase, collapse whitespace."""
    text = unicodedata.normalize("NFKC", text)
    return _WHITESPACE_RE.sub(" ", text.strip().lower())


def _tokenize_normalized(normalized_text: str) -> list[str]:
    """Tokenize already-normalized text. Avoids a second normalization pass."""
    return _WORD_RE.findall(normalized_text)


def _tokenize_words(text: str) -> list[str]:
    """Tokenize raw text into lowercase word-like units. Kept for backward compat."""
    return _tokenize_normalized(_normalize_for_comparison(text))


def _matched_word_stats_from_tokens(
    test_tokens: list[str],
    source_tokens: list[str],
) -> tuple[int, int, float]:
    """Token-based variant of ``_matched_word_stats``.

    Callers pass pre-tokenized lists so we avoid re-running the normalize +
    regex pipeline on the same strings many times inside the hot loop.
    Semantics are identical to ``_matched_word_stats``.
    """
    total_words = len(test_tokens)
    if total_words == 0:
        return 0, 0, 0.0

    if total_words < MIN_SENTENCE_WORDS_FOR_COVERAGE:
        return 0, total_words, 0.0

    if len(source_tokens) < MIN_MATCH_PHRASE_WORDS:
        return 0, total_words, 0.0

    positions_by_word: dict[str, list[int]] = {}
    for index, token in enumerate(source_tokens):
        positions_by_word.setdefault(token, []).append(index)

    covered_positions: set[int] = set()
    test_len = total_words
    source_len = len(source_tokens)
    for test_start, token in enumerate(test_tokens):
        # Fast cutoff: a run starting here can't reach MIN_MATCH_PHRASE_WORDS.
        if test_start + MIN_MATCH_PHRASE_WORDS > test_len:
            break
        for source_start in positions_by_word.get(token, ()):
            run_length = 0
            while (
                test_start + run_length < test_len
                and source_start + run_length < source_len
                and test_tokens[test_start + run_length]
                == source_tokens[source_start + run_length]
            ):
                run_length += 1

            if run_length >= MIN_MATCH_PHRASE_WORDS:
                covered_positions.update(
                    range(test_start, test_start + run_length)
                )

    matched_words = len(covered_positions)
    coverage_percent = round((matched_words / total_words) * 100, 2) if total_words else 0.0
    return matched_words, total_words, coverage_percent


def _matched_word_stats(test_text: str, source_text: str) -> tuple[int, int, float]:
    """Estimate copied coverage using exact contiguous word runs.

    Words in the checked sentence only count as copied when they belong to an
    exact contiguous phrase of at least ``MIN_MATCH_PHRASE_WORDS`` words found
    in the source text. This behaves closer to iThenticate than sentence-level
    semantic coverage.
    """
    return _matched_word_stats_from_tokens(
        _tokenize_words(test_text),
        _tokenize_words(source_text),
    )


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
    normalized_admin_files = [
        normalize_source_path(path)
        for path in (admin_file_list or [])
        if isinstance(path, str) and path.strip()
    ]
    normalized_private_files = [
        normalize_source_path(path)
        for path in (private_file_list or [])
        if isinstance(path, str) and path.strip()
    ]

    normalized_admin_files = [path for path in normalized_admin_files if path != "Unknown"]
    normalized_private_files = [path for path in normalized_private_files if path != "Unknown"]

    if check_admin:
        owner_filter: dict[str, Any] = {"owner": "admin"}
        if normalized_admin_files:
            parts.append(
                {"$and": [owner_filter, {"source": {"$in": normalized_admin_files}}]}
            )
        else:
            parts.append(owner_filter)

    if check_private:
        owner_filter = {"owner": f"user_{user_id}"}
        if normalized_private_files:
            parts.append(
                {"$and": [owner_filter, {"source": {"$in": normalized_private_files}}]}
            )
        else:
            parts.append(owner_filter)

    if not parts:
        return None
    if len(parts) == 1:
        return parts[0]
    return {"$or": parts}


def _dataset_label(owner: str) -> str:
    return "Admin Global" if owner == "admin" else "My Private"


def _source_key(owner: str, source_file: str) -> str:
    return f"{owner}:{source_file}"


def _init_source_bucket(source_file: str, source_dataset: str) -> dict[str, Any]:
    return {
        "source_file": source_file,
        "source_dataset": source_dataset,
        "sentence_ids": set(),
        "pages": set(),
        "similarities": [],
        "matched_words": 0,
        "highest_similarity": 0.0,
        "preview_text": "",
    }


def _sort_source_buckets(items: list[tuple[str, dict[str, Any]]]) -> list[tuple[str, dict[str, Any]]]:
    return sorted(
        items,
        key=lambda item: (
            -len(item[1]["sentence_ids"]),
            -item[1]["highest_similarity"],
            item[1]["source_file"].lower(),
        ),
    )


# ── Core comparison logic ────────────────────────────────────────

def _batch_query_chroma(
    vector_db: Any,
    sentences: list[str],
    chroma_filter: dict | None,
    k: int = 10,
) -> tuple[list[list[str]], list[list[dict]], list[list[float]]]:
    """Run one Ollama batch-embed + one Chroma batch-query per chunk.

    Returns three parallel lists indexed by sentence:
      - docs_per_query[i]  = list of chunk texts (len ≤ k)
      - metas_per_query[i] = list of metadata dicts (len ≤ k)
      - dists_per_query[i] = list of cosine distances (len ≤ k)

    Falls back transparently to per-sentence ``similarity_search_with_score``
    if the underlying collection API is unavailable, so no quality is lost.
    """
    docs_out: list[list[str]] = []
    metas_out: list[list[dict]] = []
    dists_out: list[list[float]] = []

    if not sentences:
        return docs_out, metas_out, dists_out

    collection = getattr(vector_db, "_collection", None)
    embeddings_obj = get_embeddings()

    where = chroma_filter if chroma_filter else None

    if collection is not None and hasattr(embeddings_obj, "embed_documents"):
        for start in range(0, len(sentences), _BATCH_QUERY_SIZE):
            group = sentences[start : start + _BATCH_QUERY_SIZE]
            try:
                query_vectors = embeddings_obj.embed_documents(group)
                result = collection.query(
                    query_embeddings=query_vectors,
                    n_results=k,
                    where=where,
                    include=["documents", "metadatas", "distances"],
                )
                grp_docs = result.get("documents") or [[] for _ in group]
                grp_metas = result.get("metadatas") or [[] for _ in group]
                grp_dists = result.get("distances") or [[] for _ in group]
            except Exception:
                # Any batch failure: fall back to per-sentence path for this group.
                grp_docs, grp_metas, grp_dists = [], [], []
                for sentence in group:
                    hits = vector_db.similarity_search_with_score(
                        sentence, k=k, filter=where
                    )
                    grp_docs.append([d.page_content for d, _ in hits])
                    grp_metas.append([dict(d.metadata or {}) for d, _ in hits])
                    grp_dists.append([float(s) for _, s in hits])

            docs_out.extend(grp_docs)
            metas_out.extend(grp_metas)
            dists_out.extend(grp_dists)
        return docs_out, metas_out, dists_out

    # Last-resort fallback: legacy per-sentence path.
    for sentence in sentences:
        hits = vector_db.similarity_search_with_score(sentence, k=k, filter=where)
        docs_out.append([d.page_content for d, _ in hits])
        metas_out.append([dict(d.metadata or {}) for d, _ in hits])
        dists_out.append([float(s) for _, s in hits])
    return docs_out, metas_out, dists_out


def _compare_sentences(
    test_sentences: list[str],
    page_num: int,
    chroma_filter: dict | None,
) -> tuple[list[dict], int]:
    """Compare each sentence against the DB and return raw matches.

    Returns ``(matches, total_page_words)`` where ``total_page_words`` is the
    sum of tokenized word counts across every non-empty sentence on the page
    (including quoted/skipped ones). The caller uses it for the coverage
    denominator without re-tokenizing.
    """
    vector_db = get_vector_db()
    matches: list[dict] = []

    # ── Pre-compute per-sentence artifacts once (normalize + tokenize). ──
    # `prepared` only holds sentences we'll actually query; `total_page_words`
    # is the page-wide word count (denominator for coverage%).
    prepared: list[tuple[int, str, str, list[str], int]] = []
    total_page_words = 0
    for sentence_index, sentence in enumerate(test_sentences):
        norm = _normalize_for_comparison(sentence)
        tokens = _tokenize_normalized(norm)
        total_page_words += len(tokens)
        if _is_quoted(sentence):
            continue
        prepared.append((sentence_index, sentence, norm, tokens, len(tokens)))

    if not prepared:
        return matches, total_page_words

    # ── One batch embed + one (or a few) batch Chroma query per page. ──
    query_sentences = [p[1] for p in prepared]
    docs_per_query, metas_per_query, dists_per_query = _batch_query_chroma(
        vector_db, query_sentences, chroma_filter, k=10
    )

    # Per-call caches. Sentences on the same page often retrieve the same
    # chunks, so caching on the *chunk text* avoids re-normalizing and
    # re-tokenizing identical source material.
    norm_chunk_cache: dict[str, str] = {}
    source_tokens_cache: dict[str, list[str]] = {}

    def _get_norm_chunk(text: str) -> str:
        cached = norm_chunk_cache.get(text)
        if cached is None:
            cached = _normalize_for_comparison(text)
            norm_chunk_cache[text] = cached
        return cached

    def _get_source_tokens(normalized_text: str) -> list[str]:
        cached = source_tokens_cache.get(normalized_text)
        if cached is None:
            cached = _tokenize_normalized(normalized_text)
            source_tokens_cache[normalized_text] = cached
        return cached

    for query_idx, (
        sentence_index,
        sentence,
        norm_sentence,
        sentence_tokens,
        sentence_word_count,
    ) in enumerate(prepared):
        docs = docs_per_query[query_idx] if query_idx < len(docs_per_query) else []
        if not docs:
            continue
        metas = metas_per_query[query_idx] if query_idx < len(metas_per_query) else []
        dists = dists_per_query[query_idx] if query_idx < len(dists_per_query) else []

        # ── Resolve source identity for every retrieved doc just once. ──
        per_result: list[tuple[str, dict, float, str, str, str]] = []
        chunks_by_source: dict[str, list[str]] = {}
        for doc_text, meta, dist in zip(docs, metas, dists):
            meta = meta or {}
            owner = str(meta.get("owner", "unknown"))
            source_file = display_source_file(str(meta.get("source", "Unknown")))
            source_id = _source_key(owner, source_file)
            per_result.append((doc_text, meta, float(dist), owner, source_file, source_id))
            chunks_by_source.setdefault(source_id, []).append(doc_text)

        # Concatenated + normalized source text per source (once per sentence).
        # This is what catches sentences straddling a chunk boundary.
        concat_cache: dict[str, str] = {
            sid: _normalize_for_comparison(" ".join(texts))
            for sid, texts in chunks_by_source.items()
        }

        exact_source_hits = {
            sid for sid, source_text in concat_cache.items() if norm_sentence in source_text
        }
        is_common_text = (
            sentence_word_count <= COMMON_TEXT_MAX_WORDS
            and len(exact_source_hits) >= COMMON_TEXT_SOURCE_THRESHOLD
        )

        candidates_by_source: dict[str, dict[str, Any]] = {}

        for doc_text, meta, dist, owner, source_file, source_id in per_result:
            # Suppression check up front so we skip the coverage work entirely.
            if is_common_text and source_id in exact_source_hits:
                continue

            similarity, label = get_similarity_label(dist)

            combined_source_text = concat_cache.get(source_id, "")
            source_norm = combined_source_text or _get_norm_chunk(doc_text)
            source_tokens = _get_source_tokens(source_norm)

            matched_words, total_words, coverage_percent = (
                _matched_word_stats_from_tokens(sentence_tokens, source_tokens)
            )
            has_textual_evidence = matched_words >= MIN_MATCH_PHRASE_WORDS

            # Exact text matching: check the individual chunk first, then
            # fall back to the concatenated text from the same source so
            # that sentences straddling a chunk boundary are still caught.
            norm_chunk = _get_norm_chunk(doc_text)
            if norm_sentence in norm_chunk:
                similarity = 100.0
                label = "DIRECT_COPY"
                matched_words = total_words
                coverage_percent = 100.0
            elif norm_sentence in combined_source_text:
                similarity = 100.0
                label = "DIRECT_COPY"
                matched_words = total_words
                coverage_percent = 100.0
            elif not has_textual_evidence:
                if similarity < PARAPHRASE_SIMILARITY_THRESHOLD:
                    continue
                label = "PARAPHRASED"

            candidate = {
                "source_id": source_id,
                "source_file": source_file,
                "source_dataset": _dataset_label(owner),
                "source_page": int(meta.get("page", 0)),
                "source_text": doc_text,
                "similarity": similarity,
                "label": label,
                "matched_words": matched_words,
                "total_words": total_words,
                "coverage_percent": coverage_percent,
            }

            existing = candidates_by_source.get(source_id)
            if existing is None or similarity > existing["similarity"]:
                candidates_by_source[source_id] = candidate

        if not candidates_by_source:
            continue

        candidates = sorted(
            candidates_by_source.values(),
            key=lambda item: item["similarity"],
            reverse=True,
        )
        primary = candidates[0]
        matches.append(
            {
                "match_id": f"page-{page_num}-sentence-{sentence_index}",
                "sentence_index": sentence_index,
                "page": page_num,
                "test_sentence": sentence,
                "source_text": primary["source_text"],
                "source_id": primary["source_id"],
                "source_dataset": primary["source_dataset"],
                "source_file": primary["source_file"],
                "source_page": primary["source_page"],
                "similarity": primary["similarity"],
                "label": primary["label"],
                "matched_words": primary["matched_words"],
                "total_words": primary["total_words"],
                "coverage_percent": primary["coverage_percent"],
                "alternatives": candidates,
            }
        )
    return matches, total_page_words



# ── Public entry-point ───────────────────────────────────────────

def run_plagiarism_check(
    file_path: str,
    chroma_filter: dict | None = None,
    original_filename: str | None = None,
    progress_callback: Callable[[int, int, str], None] | None = None,
) -> dict:
    """Run a full plagiarism check and return a structured report dict.

    The returned dict matches the ``PlagiarismReport`` Pydantic schema.
    """
    def _emit(step: int, total: int, message: str) -> None:
        if progress_callback is not None:
            progress_callback(step, total, message)

    _emit(1, 5, "Uploading and preparing file...")
    loader = PyPDFLoader(file_path)
    pages = loader.load()
    document_name = original_filename or os.path.basename(file_path)
    _emit(2, 6, "Extracting text from PDF and comparing sentences...")

    collected_pages: list[dict[str, Any]] = []
    source_overview_buckets: dict[str, dict[str, Any]] = {}
    all_source_buckets: dict[str, dict[str, Any]] = {}
    total_words_all = 0
    total_matched_words_all = 0
    bibliography_found = False

    for i, page in enumerate(pages):
        _emit(2, 6, f"Extracting text from PDF and comparing sentences... ({i + 1}/{len(pages)})")
        if bibliography_found:
            break

        content = unicodedata.normalize("NFKC", page.page_content.strip())
        if not content or len(content) < 50:
            continue

        sentences = split_into_sentences(content)
        if not sentences:
            continue

        valid_sentences = []
        for sentence in sentences:
            s_lower = sentence.lower().strip()
            if s_lower in ["references", "references.", "bibliography", "bibliography."]:
                bibliography_found = True
                break
            valid_sentences.append(sentence)

        if not valid_sentences:
            continue

        raw_matches, total_words = _compare_sentences(
            valid_sentences, i + 1, chroma_filter
        )
        matched_words = sum(m["matched_words"] for m in raw_matches)
        total_words_all += total_words
        total_matched_words_all += matched_words

        total_sentences = len(valid_sentences)
        flagged_sentences = len(raw_matches)
        high_similarity = len([m for m in raw_matches if m["similarity"] >= 70])
        moderate_similarity = len(
            [m for m in raw_matches if 50 <= m["similarity"] < 70]
        )
        matches_sorted = sorted(
            raw_matches, key=lambda x: (x["sentence_index"], -x["similarity"])
        )

        collected_pages.append(
            {
                "page": i + 1,
                "total_sentences": total_sentences,
                "flagged_sentences": flagged_sentences,
                "high_similarity": high_similarity,
                "moderate_similarity": moderate_similarity,
                "total_words": total_words,
                "matched_words": matched_words,
                "matches": matches_sorted,
            }
        )

        for m in matches_sorted:
            overview_bucket = source_overview_buckets.setdefault(
                m["source_id"],
                _init_source_bucket(m["source_file"], m["source_dataset"]),
            )
            overview_bucket["sentence_ids"].add(m["match_id"])
            overview_bucket["pages"].add(i + 1)
            overview_bucket["similarities"].append(m["similarity"])
            overview_bucket["matched_words"] += m["matched_words"]
            overview_bucket["highest_similarity"] = max(
                overview_bucket["highest_similarity"], m["similarity"]
            )
            if not overview_bucket["preview_text"]:
                overview_bucket["preview_text"] = m["source_text"][:220]

            for candidate in m["alternatives"]:
                source_bucket = all_source_buckets.setdefault(
                    candidate["source_id"],
                    _init_source_bucket(
                        candidate["source_file"], candidate["source_dataset"]
                    ),
                )
                source_bucket["sentence_ids"].add(m["match_id"])
                source_bucket["pages"].add(i + 1)
                source_bucket["similarities"].append(candidate["similarity"])
                source_bucket["matched_words"] += candidate["matched_words"]
                source_bucket["highest_similarity"] = max(
                    source_bucket["highest_similarity"], candidate["similarity"]
                )
                if not source_bucket["preview_text"]:
                    source_bucket["preview_text"] = candidate["source_text"][:220]

    _emit(3, 5, "Aggregating matched sources and building statistics...")
    total_sentences_all = sum(p["total_sentences"] for p in collected_pages)
    total_flagged_all = sum(p["flagged_sentences"] for p in collected_pages)

    ordered_source_keys: list[str] = []
    for source_id, _ in _sort_source_buckets(list(source_overview_buckets.items())):
        ordered_source_keys.append(source_id)
    for source_id, _ in _sort_source_buckets(list(all_source_buckets.items())):
        if source_id not in ordered_source_keys:
            ordered_source_keys.append(source_id)

    source_registry: dict[str, dict[str, Any]] = {}
    for index, source_id in enumerate(ordered_source_keys, start=1):
        source_registry[source_id] = {
            "source_number": index,
            "source_color": SOURCE_COLOR_PALETTE[(index - 1) % len(SOURCE_COLOR_PALETTE)],
        }

    def build_summary(source_id: str, bucket: dict[str, Any]) -> dict[str, Any]:
        denominator = total_words_all or 1
        contribution = round((bucket["matched_words"] / denominator) * 100, 2)
        registry = source_registry[source_id]
        return {
            "source_id": source_id,
            "source_number": registry["source_number"],
            "source_color": registry["source_color"],
            "source_file": bucket["source_file"],
            "source_dataset": bucket["source_dataset"],
            "matched_sentences": len(bucket["sentence_ids"]),
            "matched_pages": sorted(bucket["pages"]),
            "contribution_percent": contribution,
            "average_similarity": round(
                sum(bucket["similarities"]) / len(bucket["similarities"]), 2
            ) if bucket["similarities"] else 0.0,
            "highest_similarity": round(bucket["highest_similarity"], 2),
            "preview_text": bucket["preview_text"],
        }

    source_overview = [
        build_summary(source_id, bucket)
        for source_id, bucket in _sort_source_buckets(list(source_overview_buckets.items()))
    ]
    all_sources = [
        build_summary(source_id, bucket)
        for source_id, bucket in _sort_source_buckets(list(all_source_buckets.items()))
    ]

    _emit(4, 5, "Finalizing metrics...")
    page_results: list[dict] = []
    for page_data in collected_pages:
        match_dicts: list[dict] = []
        for idx, m in enumerate(page_data["matches"]):

            registry = source_registry[m["source_id"]]
            alternatives = []
            for candidate in m["alternatives"]:
                candidate_registry = source_registry[candidate["source_id"]]
                alternatives.append(
                    {
                        "source_id": candidate["source_id"],
                        "source_number": candidate_registry["source_number"],
                        "source_color": candidate_registry["source_color"],
                        "source_file": candidate["source_file"],
                        "source_page": candidate["source_page"],
                        "source_dataset": candidate["source_dataset"],
                        "similarity": candidate["similarity"],
                        "source_text": candidate["source_text"][:300],
                    }
                )

            match_dicts.append(
                {
                    "match_id": m["match_id"],
                    "sentence_index": m["sentence_index"],
                    "test_sentence": m["test_sentence"],
                    "source_text": m["source_text"][:300],
                    "source_id": m["source_id"],
                    "source_number": registry["source_number"],
                    "source_color": registry["source_color"],
                    "source_dataset": m["source_dataset"],
                    "source_file": display_source_file(str(m["source_file"])),
                    "source_page": m["source_page"],
                    "similarity": m["similarity"],
                    "label": m["label"],
                    "ai_explanation": None,
                    "alternatives": alternatives,
                }
            )

        page_results.append(
            {
                "page": page_data["page"],
                "total_sentences": page_data["total_sentences"],
                "flagged_sentences": page_data["flagged_sentences"],
                "high_similarity": page_data["high_similarity"],
                "moderate_similarity": page_data["moderate_similarity"],
                "matches": match_dicts,
            }
        )
    overall_plagiarism = 0.0
    if total_words_all > 0:
        overall_plagiarism = round(
            (total_matched_words_all / total_words_all) * 100, 2
        )

    return {
        "document_name": document_name,
        "total_pages": len(pages),
        "total_sentences": total_sentences_all,
        "total_flagged": total_flagged_all,
        "overall_plagiarism_percent": overall_plagiarism,
        "source_overview": source_overview,
        "all_sources": all_sources,
        "pages": page_results,
    }


def run_text_plagiarism_check(
    text: str,
    chroma_filter: dict | None = None,
    document_name: str = "Text Input",
    progress_callback: Callable[[int, int, str], None] | None = None,
) -> dict:
    """Run a plagiarism check on raw text (no PDF).

    Treats the entire input as a single logical page so the rest of the
    pipeline (sentence splitting, vector comparison, source bucketing,
    AI explanation) works identically to ``run_plagiarism_check``.
    """
    def _emit(step: int, total: int, message: str) -> None:
        if progress_callback is not None:
            progress_callback(step, total, message)

    _emit(1, 5, "Preparing text input...")
    content = unicodedata.normalize("NFKC", text.strip())
    if not content or len(content) < 10:
        return {
            "document_name": document_name,
            "total_pages": 1,
            "total_sentences": 0,
            "total_flagged": 0,
            "overall_plagiarism_percent": 0.0,
            "source_overview": [],
            "all_sources": [],
            "pages": [],
        }

    _emit(2, 5, "Splitting text and comparing sentences...")
    sentences = split_into_sentences(content)
    if not sentences:
        return {
            "document_name": document_name,
            "total_pages": 1,
            "total_sentences": 0,
            "total_flagged": 0,
            "overall_plagiarism_percent": 0.0,
            "source_overview": [],
            "all_sources": [],
            "pages": [],
        }

    valid_sentences: list[str] = []
    for sentence in sentences:
        s_lower = sentence.lower().strip()
        if s_lower in ["references", "references.", "bibliography", "bibliography."]:
            break
        valid_sentences.append(sentence)

    if not valid_sentences:
        return {
            "document_name": document_name,
            "total_pages": 1,
            "total_sentences": 0,
            "total_flagged": 0,
            "overall_plagiarism_percent": 0.0,
            "source_overview": [],
            "all_sources": [],
            "pages": [],
        }

    page_num = 1
    raw_matches, total_words_all = _compare_sentences(
        valid_sentences, page_num, chroma_filter
    )
    total_matched_words_all = sum(m["matched_words"] for m in raw_matches)

    source_overview_buckets: dict[str, dict[str, Any]] = {}
    all_source_buckets: dict[str, dict[str, Any]] = {}

    matches_sorted = sorted(
        raw_matches, key=lambda x: (x["sentence_index"], -x["similarity"])
    )

    for m in matches_sorted:
        overview_bucket = source_overview_buckets.setdefault(
            m["source_id"],
            _init_source_bucket(m["source_file"], m["source_dataset"]),
        )
        overview_bucket["sentence_ids"].add(m["match_id"])
        overview_bucket["pages"].add(page_num)
        overview_bucket["similarities"].append(m["similarity"])
        overview_bucket["matched_words"] += m["matched_words"]
        overview_bucket["highest_similarity"] = max(
            overview_bucket["highest_similarity"], m["similarity"]
        )
        if not overview_bucket["preview_text"]:
            overview_bucket["preview_text"] = m["source_text"][:220]

        for candidate in m["alternatives"]:
            source_bucket = all_source_buckets.setdefault(
                candidate["source_id"],
                _init_source_bucket(
                    candidate["source_file"], candidate["source_dataset"]
                ),
            )
            source_bucket["sentence_ids"].add(m["match_id"])
            source_bucket["pages"].add(page_num)
            source_bucket["similarities"].append(candidate["similarity"])
            source_bucket["matched_words"] += candidate["matched_words"]
            source_bucket["highest_similarity"] = max(
                source_bucket["highest_similarity"], candidate["similarity"]
            )
            if not source_bucket["preview_text"]:
                source_bucket["preview_text"] = candidate["source_text"][:220]

    _emit(3, 5, "Aggregating matched sources and building statistics...")
    ordered_source_keys: list[str] = []
    for source_id, _ in _sort_source_buckets(list(source_overview_buckets.items())):
        ordered_source_keys.append(source_id)
    for source_id, _ in _sort_source_buckets(list(all_source_buckets.items())):
        if source_id not in ordered_source_keys:
            ordered_source_keys.append(source_id)

    source_registry: dict[str, dict[str, Any]] = {}
    for index, source_id in enumerate(ordered_source_keys, start=1):
        source_registry[source_id] = {
            "source_number": index,
            "source_color": SOURCE_COLOR_PALETTE[(index - 1) % len(SOURCE_COLOR_PALETTE)],
        }

    def build_summary(source_id: str, bucket: dict[str, Any]) -> dict[str, Any]:
        denominator = total_words_all or 1
        contribution = round((bucket["matched_words"] / denominator) * 100, 2)
        registry = source_registry[source_id]
        return {
            "source_id": source_id,
            "source_number": registry["source_number"],
            "source_color": registry["source_color"],
            "source_file": bucket["source_file"],
            "source_dataset": bucket["source_dataset"],
            "matched_sentences": len(bucket["sentence_ids"]),
            "matched_pages": sorted(bucket["pages"]),
            "contribution_percent": contribution,
            "average_similarity": round(
                sum(bucket["similarities"]) / len(bucket["similarities"]), 2
            ) if bucket["similarities"] else 0.0,
            "highest_similarity": round(bucket["highest_similarity"], 2),
            "preview_text": bucket["preview_text"],
        }

    source_overview = [
        build_summary(sid, bucket)
        for sid, bucket in _sort_source_buckets(list(source_overview_buckets.items()))
    ]
    all_sources = [
        build_summary(sid, bucket)
        for sid, bucket in _sort_source_buckets(list(all_source_buckets.items()))
    ]

    _emit(4, 5, "Finalizing metrics...")
    match_dicts: list[dict] = []
    for idx, m in enumerate(matches_sorted):

        registry = source_registry[m["source_id"]]
        alternatives = []
        for candidate in m["alternatives"]:
            candidate_registry = source_registry[candidate["source_id"]]
            alternatives.append(
                {
                    "source_id": candidate["source_id"],
                    "source_number": candidate_registry["source_number"],
                    "source_color": candidate_registry["source_color"],
                    "source_file": candidate["source_file"],
                    "source_page": candidate["source_page"],
                    "source_dataset": candidate["source_dataset"],
                    "similarity": candidate["similarity"],
                    "source_text": candidate["source_text"][:300],
                }
            )

        match_dicts.append(
            {
                "match_id": m["match_id"],
                "sentence_index": m["sentence_index"],
                "test_sentence": m["test_sentence"],
                "source_text": m["source_text"][:300],
                "source_id": m["source_id"],
                "source_number": registry["source_number"],
                "source_color": registry["source_color"],
                "source_dataset": m["source_dataset"],
                "source_file": display_source_file(str(m["source_file"])),
                "source_page": m["source_page"],
                "similarity": m["similarity"],
                "label": m["label"],
                "ai_explanation": None,
                "alternatives": alternatives,
            }
        )

    page_results = [
        {
            "page": page_num,
            "total_sentences": len(valid_sentences),
            "flagged_sentences": len(raw_matches),
            "high_similarity": len([m for m in raw_matches if m["similarity"] >= 70]),
            "moderate_similarity": len(
                [m for m in raw_matches if 50 <= m["similarity"] < 70]
            ),
            "matches": match_dicts,
        }
    ]

    overall_plagiarism = 0.0
    if total_words_all > 0:
        overall_plagiarism = round(
            (total_matched_words_all / total_words_all) * 100, 2
        )

    return {
        "document_name": document_name,
        "total_pages": 1,
        "total_sentences": len(valid_sentences),
        "total_flagged": len(raw_matches),
        "overall_plagiarism_percent": overall_plagiarism,
        "source_overview": source_overview,
        "all_sources": all_sources,
        "pages": page_results,
    }