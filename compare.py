import os
import re
from langchain_core.prompts import ChatPromptTemplate
from langchain_ollama import OllamaLLM, OllamaEmbeddings
from langchain_chroma import Chroma
from langchain_community.document_loaders import PyPDFLoader
from langchain_text_splitters import RecursiveCharacterTextSplitter

# ============================================================
# Configuration
# ============================================================
DB_DIR = "../data/chroma_db"
TEST_DIR = "../data/test_zone"

llm = OllamaLLM(model="llama3.2:1b")
embeddings = OllamaEmbeddings(model="nomic-embed-text")
vector_db = Chroma(persist_directory=DB_DIR, embedding_function=embeddings)


def split_into_sentences(text):
    """Split text into individual sentences for granular comparison."""
    # Split on period, question mark, exclamation mark followed by space or end
    sentences = re.split(r'(?<=[.!?])\s+', text.strip())
    # Filter out very short fragments (less than 20 chars) and empty strings
    return [s.strip() for s in sentences if len(s.strip()) > 20]


def get_similarity_label(score):
    """Return a human-readable label based on the similarity score."""
    similarity = round((1 - score) * 100, 2)
    if similarity >= 90:
        return similarity, "DIRECT COPY"
    elif similarity >= 70:
        return similarity, "HIGH SIMILARITY"
    elif similarity >= 50:
        return similarity, "MODERATE SIMILARITY"
    elif similarity >= 30:
        return similarity, "LOW SIMILARITY"
    else:
        return similarity, "MINIMAL MATCH"


def compare_sentences(test_sentences, page_num):
    """Compare individual sentences against the database and return matches."""
    matches = []

    for sentence in test_sentences:
        # Search for similar content in the database
        results = vector_db.similarity_search_with_score(sentence, k=1)

        for doc, score in results:
            similarity, label = get_similarity_label(score)

            if similarity >= 30:  # Only report matches above 30%
                matches.append({
                    "test_sentence": sentence,
                    "source_text": doc.page_content,
                    "source_file": doc.metadata.get("source", "Unknown"),
                    "source_page": doc.metadata.get("page", "N/A"),
                    "similarity": similarity,
                    "label": label,
                    "page": page_num
                })

    return matches


def print_match_details(match, index):
    """Print detailed information about a single match."""
    print(f"\n  [{index}] Similarity: {match['similarity']}% ({match['label']})")
    print(f"      Source: {os.path.basename(match['source_file'])} (Page {match['source_page']})")
    print(f"      ┌─ Checked Text:")
    print(f"      │  \"{match['test_sentence'][:200]}\"")
    print(f"      ├─ Matched Source Text:")

    # Extract the most relevant portion of source text
    source_snippet = match["source_text"][:200]
    print(f"      │  \"{source_snippet}\"")
    print(f"      └─────────────────────────")


def ai_extract_similar_phrases(test_text, source_text):
    """Use AI to extract specific similar phrases between two texts."""
    prompt = f"""You are a plagiarism detection assistant. Compare these two text segments carefully.

TEXT A (Source Document):
\"{source_text[:600]}\"

TEXT B (Document Being Checked):
\"{test_text[:600]}\"

Instructions:
1. List ONLY the specific sentences or phrases from Text B that are similar to Text A.
2. For each match, show the original from Text A and the similar version from Text B.
3. If no significant similarities exist, say "No significant matches found."

Format each match as:
- Source: "[exact phrase from Text A]"
  Match:  "[similar phrase from Text B]"
  Type: [Direct Copy / Paraphrased / Similar Idea]
"""
    return llm.invoke(prompt)


def run_plagiarism_check(test_file):
    """Run a comprehensive plagiarism check on a test document."""
    file_path = os.path.join(TEST_DIR, test_file)
    loader = PyPDFLoader(file_path)
    pages = loader.load()

    print(f"\n{'='*70}")
    print(f"  PLAGIARISM CHECK REPORT")
    print(f"  Document: {test_file}")
    print(f"  Total Pages: {len(pages)}")
    print(f"{'='*70}")

    all_matches = []
    page_results = []

    for i, page in enumerate(pages):
        content = page.page_content.strip()
        if not content or len(content) < 50:
            continue

        # Split page content into sentences
        sentences = split_into_sentences(content)
        if not sentences:
            continue

        # Compare each sentence against the database
        matches = compare_sentences(sentences, i + 1)
        all_matches.extend(matches)

        # Calculate page-level statistics
        total_sentences = len(sentences)
        flagged_sentences = len(matches)
        high_similarity = len([m for m in matches if m["similarity"] >= 70])
        moderate_similarity = len([m for m in matches if 50 <= m["similarity"] < 70])

        page_results.append({
            "page": i + 1,
            "total_sentences": total_sentences,
            "flagged": flagged_sentences,
            "high": high_similarity,
            "moderate": moderate_similarity
        })

        # Print page header
        print(f"\n{'─'*70}")
        print(f"  PAGE {i + 1} | Sentences: {total_sentences} | "
              f"Flagged: {flagged_sentences} | "
              f"High: {high_similarity} | Moderate: {moderate_similarity}")
        print(f"{'─'*70}")

        if not matches:
            print(f"  ✓ No significant similarities found on this page.")
        else:
            # Sort matches by similarity (highest first)
            matches_sorted = sorted(matches, key=lambda x: x["similarity"], reverse=True)

            for idx, match in enumerate(matches_sorted, 1):
                print_match_details(match, idx)

            # Use AI for detailed phrase extraction on the most similar match
            top_match = matches_sorted[0]
            if top_match["similarity"] >= 50:
                print(f"\n  ── AI Detailed Analysis (Top Match) ──")
                ai_analysis = ai_extract_similar_phrases(
                    top_match["test_sentence"],
                    top_match["source_text"]
                )
                # Indent the AI output
                for line in ai_analysis.strip().split("\n"):
                    print(f"      {line}")

    # ============================================================
    # SUMMARY REPORT
    # ============================================================
    total_sentences_all = sum(p["total_sentences"] for p in page_results)
    total_flagged_all = sum(p["flagged"] for p in page_results)
    total_high = sum(p["high"] for p in page_results)

    if total_sentences_all > 0:
        overall_plagiarism = round((total_flagged_all / total_sentences_all) * 100, 2)
    else:
        overall_plagiarism = 0

    print(f"\n\n{'='*70}")
    print(f"  SUMMARY REPORT")
    print(f"{'='*70}")
    print(f"  Document:             {test_file}")
    print(f"  Pages Analyzed:       {len(page_results)}")
    print(f"  Total Sentences:      {total_sentences_all}")
    print(f"  Flagged Sentences:    {total_flagged_all}")
    print(f"  High Similarity:      {total_high}")
    print(f"  Overall Plagiarism:   {overall_plagiarism}%")
    print(f"{'─'*70}")

    if overall_plagiarism >= 50:
        print(f"  ⚠️  WARNING: High plagiarism detected ({overall_plagiarism}%)")
        print(f"  This document has significant overlap with source materials.")
    elif overall_plagiarism >= 25:
        print(f"  ⚠️  CAUTION: Moderate plagiarism detected ({overall_plagiarism}%)")
        print(f"  Some sections may need revision or proper citation.")
    elif overall_plagiarism > 0:
        print(f"  ✓  LOW: Minor similarities found ({overall_plagiarism}%)")
        print(f"  A few sentences may need review.")
    else:
        print(f"  ✓  CLEAN: No significant plagiarism detected.")

    print(f"{'='*70}")

    # Page-by-page breakdown
    if page_results:
        print(f"\n  PAGE BREAKDOWN:")
        print(f"  {'Page':<8} {'Sentences':<12} {'Flagged':<10} {'High':<8} {'Status'}")
        print(f"  {'─'*55}")
        for p in page_results:
            if p["flagged"] == 0:
                status = "✓ Clean"
            elif p["high"] > 0:
                status = "⚠️ Review"
            else:
                status = "~ Minor"
            print(f"  {p['page']:<8} {p['total_sentences']:<12} {p['flagged']:<10} {p['high']:<8} {status}")

    return overall_plagiarism, all_matches


if __name__ == "__main__":
    if not os.path.exists(TEST_DIR):
        os.makedirs(TEST_DIR)
        print(f"Created '{TEST_DIR}'. Place test PDFs there and run again.")
    else:
        files = [f for f in os.listdir(TEST_DIR) if f.endswith(".pdf")]
        if not files:
            print("No PDFs found in 'test_zone'. Drop a PDF there to check it.")
        else:
            print(f"\nFound {len(files)} file(s) to check.")
            for file in files:
                run_plagiarism_check(file)
