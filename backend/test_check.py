import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from core.ingestion import ingest_pdf
from core.comparison import run_plagiarism_check

print("Indexing BERT...")
ingest_pdf("../bert.pdf", "test_owner", "bert.pdf")
print("--- Starting Check ---")
run_plagiarism_check("../robert.pdf")