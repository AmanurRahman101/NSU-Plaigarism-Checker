"""
Reset the ChromaDB vector store.

Run this after changing the distance metric (L2 -> cosine) or chunk settings.
All references must be re-uploaded after running this script.

Usage:
    cd backend
    python reset_chroma.py
"""

import shutil
import os
from config import CHROMA_DB_DIR


def main():
    if os.path.exists(CHROMA_DB_DIR):
        shutil.rmtree(CHROMA_DB_DIR)
        os.makedirs(CHROMA_DB_DIR, exist_ok=True)
        print(f"ChromaDB cleared: {CHROMA_DB_DIR}")
        print("Re-upload all reference documents before running checks.")
    else:
        print("ChromaDB directory does not exist. Nothing to reset.")


if __name__ == "__main__":
    main()
