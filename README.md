# NSU Plagiarism Checker

An AI-powered plagiarism detection system that uses vector embeddings and semantic similarity to detect potential plagiarism in academic papers.

## Features

- **Vector-based Similarity Detection**: Uses ChromaDB for efficient vector storage and retrieval
- **Semantic Analysis**: Employs advanced NLP techniques to understand content semantically
- **Automatic Progress Tracking**: Maintains a detailed changelog of all code modifications
- **Query Engine**: Allows searching for similar content across stored papers

## Project Structure

- `ingest.py` - Document ingestion and vectorization
- `compare.py` - Similarity comparison between documents
- `check_engine.py` - Main plagiarism checking engine
- `query_engine.py` - Query interface for searching documents
- `update_progress.py` - Automatic progress tracking script
- `PROGRESS.md` - Auto-generated development timeline

## Setup

1. Clone the repository:
```bash
git clone https://github.com/AmanurRahman101/NSU-Plaigarism-Checker.git
cd NSU-Plaigarism-Checker
```

2. Install dependencies:
```bash
pip install -r requirements.txt
```

3. Add your source papers to the `source_papers/` directory

## Usage

### Running the Plagiarism Checker

```python
from check_engine import check_plagiarism

# Check a document for plagiarism
result = check_plagiarism("path/to/document.pdf")
```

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

## View Progress

Check [PROGRESS.md](PROGRESS.md) for a complete timeline of all changes and development progress.
