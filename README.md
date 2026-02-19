# NSU Plagiarism Checker

An AI-powered plagiarism detection system that uses vector embeddings and semantic similarity to detect potential plagiarism in academic papers.

## Features

- **Vector-based Similarity Detection**: Uses ChromaDB for efficient vector storage and retrieval
- **Semantic Analysis**: Employs advanced NLP techniques to understand content semantically
- **Local AI Processing**: Runs entirely on your machine using Ollama (no cloud API needed)
- **Automatic Progress Tracking**: Maintains a detailed changelog of all code modifications
- **Query Engine**: Allows searching for similar content across stored papers
- **Flexible Architecture**: Organized backend/frontend structure ready for web deployment

## Technologies

- **Python 3.11+** - Core language
- **LangChain** - LLM orchestration framework
- **ChromaDB** - Vector database for embeddings
- **Ollama** - Local LLM runtime (llama3.2:3b, nomic-embed-text)
- **PyPDF** - PDF document processing
- **FastAPI/Flask** - Future REST API (planned)

## Project Structure

```
nsu-plaigarism-checker/
├── backend/                    # Backend API and logic
│   ├── api/                   # API endpoints (to be developed)
│   ├── core/                  # Core plagiarism detection logic
│   │   ├── ingest.py         # Document ingestion and vectorization
│   │   ├── compare.py        # Similarity comparison between documents
│   │   ├── check_engine.py   # Main plagiarism checking engine
│   │   └── query_engine.py   # Query interface for searching documents
│   ├── data/                  # Data storage
│   │   ├── source_papers/    # Source papers for comparison
│   │   ├── test_zone/        # Test documents to check
│   │   └── chroma_db/        # Vector database (auto-generated)
│   ├── utils/                 # Utility functions
│   ├── requirements.txt       # Python dependencies
│   └── venv/                  # Virtual environment
├── frontend/                   # Frontend web interface (to be developed)
├── update_progress.py         # Automatic progress tracking script
├── PROGRESS.md                # Auto-generated development timeline
└── README.md                  # This file
```

## Prerequisites

- **Python 3.9 - 3.12** (3.11 or 3.12 recommended)
  - ⚠️ **Note:** Python 3.14+ is NOT compatible due to library dependencies
- **Ollama** - For running local LLM models
  - Download from [ollama.ai](https://ollama.ai)
  - Required models: `llama3.2:3b` and `nomic-embed-text`

## Setup

### 1. Check Python Version

```bash
# Check your Python version
python --version

# Or on Windows
py -0

# Should be Python 3.9, 3.10, 3.11, or 3.12
```

### 2. Clone the Repository

```bash
git clone https://github.com/AmanurRahman101/NSU-Plaigarism-Checker.git
cd NSU-Plaigarism-Checker
```

### 3. Set Up Backend Environment

```bash
# Navigate to backend
cd backend

# Create virtual environment with Python 3.11 (Windows)
py -3.11 -m venv venv

# Or on Linux/Mac
python3.11 -m venv venv

# Activate virtual environment
# Windows PowerShell:
.\venv\Scripts\Activate.ps1

# Windows CMD:
venv\Scripts\activate.bat

# Linux/Mac:
source venv/bin/activate

# Install dependencies
pip install -r requirements.txt
```

### 4. Install Ollama Models

```bash
# Pull required models
ollama pull llama3.2:3b
ollama pull nomic-embed-text

# Start Ollama (should run in background)
ollama serve
```

### 5. Add Your Documents

- Place source PDFs in `backend/data/source_papers/`
- Place test PDFs in `backend/data/test_zone/`

## Usage

### Step 1: Ingest Source Documents

Process your reference papers and create the vector database:

```bash
# Navigate to backend core (from project root)
cd backend/core

# Make sure virtual environment is activated
# Then run ingestion
python ingest.py
```

This will:
- Read all PDFs from `backend/data/source_papers/`
- Split them into chunks
- Create embeddings using Ollama
- Store them in ChromaDB (`backend/data/chroma_db/`)

### Step 2: Run Plagiarism Check

Check test documents against your source database:

```bash
# Place test PDFs in backend/data/test_zone/
# Then run comparison
python compare.py
```

This will:
- Analyze documents in `test_zone/`
- Compare against source papers
- Show similarity scores and potential matches

### Step 3: Query the Database (Optional)

Ask questions about your stored documents:

```bash
python query_engine.py
```

Interactive mode allows you to:
- Search for specific content
- Find papers by topic
- Identify authors and titles

### Quick Test

Test the LLM connection:

```bash
python check_engine.py
```

## Troubleshooting

### Python Version Error (Pydantic Compatibility)

**Error:** `Core Pydantic V1 functionality isn't compatible with Python 3.14 or greater`

**Solution:**
1. Check your Python version: `python --version`
2. If using Python 3.14+, install Python 3.11 or 3.12
3. Delete old venv: `rm -rf backend/venv`
4. Create new venv: `py -3.11 -m venv venv`
5. Reinstall dependencies

### Ollama Connection Error

**Error:** Cannot connect to Ollama

**Solution:**
1. Ensure Ollama is installed: [ollama.ai](https://ollama.ai)
2. Start Ollama service: `ollama serve`
3. Pull required models:
   ```bash
   ollama pull llama3.2:3b
   ollama pull nomic-embed-text
   ```

### ONNX Runtime Version Error

**Error:** `Could not find a version that satisfies the requirement onnxruntime==1.23.2`

**Solution:** Already fixed! The requirements.txt now uses `onnxruntime==1.24.1`

### Empty Results from Plagiarism Check

**Issue:** No matches found

**Solution:**
1. Ensure you've run `python ingest.py` first
2. Check that source PDFs exist in `backend/data/source_papers/`
3. Verify ChromaDB was created in `backend/data/chroma_db/`

### Updating Progress Tracking

Before pushing your changes to GitHub, update the progress file:

```bash
python update_progress.py
git add PROGRESS.md
git commit -m "Update progress tracking"
git push
```

This script automatically:
- Reads all commit history from git
- Extracts commit details (date, author, message, files changed)
- Updates `PROGRESS.md` with formatted entries
- Timestamps the update

## Progress Tracking System

### How It Works

The `update_progress.py` script analyzes your git commit history and generates a comprehensive timeline in [PROGRESS.md](PROGRESS.md). Each entry includes:

- **Commit Hash**: Short identifier for the commit
- **Date & Time**: When the change was made
- **Author**: Who made the change
- **Message**: Description of what was changed
- **Files Changed**: List of modified files

### Why Manual Updates?

To avoid infinite commit loops (where each commit triggers a progress update that requires another commit), the update script is designed to be run manually before pushing. This gives you control over when progress tracking is updated.

### Optional: Automatic Updates

If you want automatic updates after each commit (requires manual commit of PROGRESS.md afterward), create this git hook:

**.git/hooks/post-commit**:
```bash
#!/bin/sh
python update_progress.py
```

Make it executable on Unix systems:
```bash
chmod +x .git/hooks/post-commit
```

**Note**: After each commit, you'll need to commit the updated PROGRESS.md separately:
```bash
git add PROGRESS.md
git commit -m "Update progress tracking"
```

## Contributing

When contributing to this project:

1. Create a new branch for your feature
2. Make your changes and commit with descriptive messages
3. Run `python update_progress.py` to update the progress file
4. Commit the updated `PROGRESS.md`
5. Push your branch and create a pull request

## Development Branches

- `main` - Stable production code
- `ahnaf` - Development branch (Ahnaf's work)
- Other feature branches as needed

## License

[Add your license information here]

## Contributors

- Amanur Rahman
- Ahnaf Abid
- [Add other contributors]

## Architecture Details

### Folder Structure Explanation

- **`backend/core/`** - Core plagiarism detection logic (business layer)
- **`backend/api/`** - REST API endpoints (presentation layer) - To be developed
- **`backend/data/`** - Data storage (source papers, test files, databases)
- **`backend/utils/`** - Reusable helper functions - To be developed
- **`frontend/`** - Web interface - To be developed
- **Root files** - Project-wide tools (git automation, documentation)

This separation follows clean architecture principles, making the code:
- ✅ Easy to maintain and test
- ✅ Scalable for future features
- ✅ Independent layers (core logic doesn't depend on API format)

## View Progress

Check [PROGRESS.md](PROGRESS.md) for a complete timeline of all changes and development progress.

---

**Made with ❤️ by the NSU Team** | [Report Issues](https://github.com/AmanurRahman101/NSU-Plaigarism-Checker/issues)
