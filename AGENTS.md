# AGENTS.md

## Dev environment tips

- Always confirm your branch before working:
  - `git status`
  - `git branch`
- Backend workflow (Python/FastAPI):
  - Windows PowerShell:
    - `cd backend`
    - `.\venv\Scripts\Activate.ps1`
  - macOS/Linux:
    - `cd backend`
    - `source venv/bin/activate`
- Frontend workflow (React/Vite):
  - `cd frontend`
  - `npm ci` for reproducible installs
- Run services consistently:
  - Terminal 1: `ollama serve`
  - Terminal 2: `uvicorn api.main:app --reload --host 0.0.0.0 --port 8000`
  - Terminal 3: `npm run dev`
- Windows convenience scripts:
<<<<<<< HEAD
  - `start.bat` to start backend + frontend
  - `stop.bat` to stop backend + frontend
  - Keep `ollama serve` running separately.
=======
  - `start.bat` to start backend + frontend (Ollama must already be running)
  - `stop.bat` to stop backend + frontend (does not stop Ollama)
- Proxy configuration:
  - Vite proxies `/api` to `http://127.0.0.1:8000` (explicit IPv4 to avoid Windows IPv6 ECONNREFUSED).
  - Override via `VITE_API_PROXY_TARGET` env var if needed.
>>>>>>> origin/amanur
- Dependency consistency rule:
  - Keep `frontend/package-lock.json` tracked in git.
  - When dependencies are intentionally changed, commit both:
    - `frontend/package.json`
    - `frontend/package-lock.json`
- Dataset customization (Check page):
  - Admin Global and My Private datasets support per-file selection via "Customize".
  - Unselected files remain in ChromaDB; only the similarity search filter excludes them.

<<<<<<< HEAD
## Testing instructions

- Mirror CI checks from `.github/workflows` if present.
- Frontend checks (from `frontend`):
=======
## Report viewer architecture

- PDF rendering: `react-pdf` v10 with `pdfjs-dist` 5.4.296 (pinned in `package.json`).
- Worker import uses Vite `?url` suffix: `import pdfWorkerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url"`.
- Highlight approach: **overlay div** method (iThenticate-style).
  - Canvas renders the PDF page (z-index 1).
  - Invisible text layer sits above for text selection (z-index 2, `pointer-events: none`).
  - Semi-transparent colored `<div>` overlays are absolutely positioned over the canvas at text coordinates (z-index 3).
  - Source-number badges sit on top (z-index 4).
- String matching: **multi-strategy fuzzy matching** — 6 strategies attempted in order:
  1. Exact `indexOf` (forward from cursor)
  2. Exact `indexOf` (from start)
  3. Punctuation-stripped fuzzy match (handles hyphens, quotes, ligatures)
  4. Prefix match (first 60%)
  5. Suffix match (last 60%)
  6. Middle chunk match (middle 50%)
- This handles text extraction differences between PyPDFLoader (backend) and PDF.js (frontend).
- Downloadable annotated PDF: `frontend/src/utils/annotatePdf.ts` using `pdf-lib` + `pdfjs-dist` `getTextContent()`.
- Backend assigns per-source colors from an 8-color palette (not per-similarity-score).

## Comparison engine

- ChromaDB uses **cosine** distance (`collection_metadata={"hnsw:space": "cosine"}` in `embeddings.py`).
- Similarity formula: `(1 - cosine_distance) * 100` → accurate percentage (0–100%).
- Ingestion: 500-char chunks with 200-char overlap (`ingestion.py`).
- Comparison: k=10 nearest neighbours per sentence; exact-match fallback concatenates retrieved chunks per source to catch sentences spanning chunk boundaries.
- Thresholds: DIRECT_COPY (≥90%), HIGH_SIMILARITY (70–89%), MODERATE (50–69%), LOW (30–49%), filtered below 30%.
- Reset utility: `backend/reset_chroma.py` — clears ChromaDB; run after changing distance metric or chunk settings. All references must be re-uploaded afterward.

## Testing instructions

- Mirror CI checks from `.github/workflows` if present.
- Frontend checks (from `frontend`):  
>>>>>>> origin/amanur
  - `npm run build`
  - `npm run lint` (if configured and in use)
  - `npm test` (if test runner is configured)
- Backend checks (from `backend`):
  - `python -m compileall .`
  - Run project tests if present (for example, `pytest`).
- End-to-end sanity after API changes:
  - Login/register works
  - Upload reference works
  - Check flow works (including dataset customization: select specific files per check)
  - History page loads saved reports
- Fix errors before commit; do not defer known build/lint failures.

## PR instructions

- Title format:
  - `[nsu-plagiarism-checker] <short title>`
- Keep PR scope focused and reviewable.
- Before commit/push:
  - Pull latest branch changes.
  - Run local checks listed above.
  - Verify app starts without runtime errors.
- Branch update policy:
  - Default: merge/rebase (`git pull`) to preserve history.
  - Use hard reset + force push only for intentional branch replacement and after team agreement.
- Do not run `npm audit fix --force` on shared branches unless explicitly planned and fully tested.
