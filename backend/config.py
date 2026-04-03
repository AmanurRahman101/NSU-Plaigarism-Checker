import os

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
DATA_DIR = os.path.join(BACKEND_DIR, "data")
CHROMA_DB_DIR = os.path.join(DATA_DIR, "chroma_db")
UPLOADS_DIR = os.path.join(DATA_DIR, "uploads")
SOURCE_PAPERS_DIR = os.path.join(DATA_DIR, "source_papers")
CHECK_REPORTS_DIR = os.path.join(DATA_DIR, "check_reports")
SQLITE_DB_PATH = os.path.join(DATA_DIR, "nsu_plagiarism.db")

COLLECTION_NAME = "nsu_plagiarism_corpus"

JWT_SECRET = os.getenv("JWT_SECRET", "nsu-plagiarism-checker-secret-key-change-in-production")
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

# Ensure directories exist
for d in [DATA_DIR, CHROMA_DB_DIR, UPLOADS_DIR, SOURCE_PAPERS_DIR, CHECK_REPORTS_DIR]:
    os.makedirs(d, exist_ok=True)
