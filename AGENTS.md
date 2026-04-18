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
  - Terminal 2: `uvicorn api.main:app --reload --host 127.0.0.1 --port 8000`
  - Terminal 3: `npm run dev`
- Windows convenience scripts:
  - `start.bat` to start backend + frontend (Ollama must already be running)
  - `stop.bat` to stop backend + frontend (does not stop Ollama)
- Proxy configuration:
  - Vite proxies `/api` to `http://127.0.0.1:8000` (explicit IPv4 to avoid Windows IPv6 ECONNREFUSED).
  - Override via `VITE_API_PROXY_TARGET` env var if needed.
- Network & Public Hosting:
  - See `SETUP.md` for complete NSU PC deployment, Cloudflare Tunnel, and Zero Trust policies. When deploying, do NOT attempt to open router ports.
- Dependency consistency rule:
  - Keep `frontend/package-lock.json` tracked in git.
  - When dependencies are intentionally changed, commit both:
    - `frontend/package.json`
    - `frontend/package-lock.json`
- Dataset customization (Check page):
  - Admin Global and My Private datasets support per-file selection via "Customize".
  - Unselected files remain in ChromaDB; only the similarity search filter excludes them.

## Background job architecture

- Job state is persisted in the `background_jobs` SQLite table (`db/models.py` → `BackgroundJob`).
- Check jobs (`check_pdf`, `check_text`, `check_bulk`) are created as `queued` jobs first.
- A dispatcher thread (`core/dispatcher.py`) scans queued check jobs every 2 seconds and starts at most one running check per user.
- Check job creation responses include `queue_position` and `has_running_job_for_user` for immediate queue feedback in the UI.
- Check queue summary endpoint: `GET /check/jobs/summary`.
- `GET /check/jobs/active` returns the newest check job for restore (queued/running, or recent within 24h), not the full queue.
- Reference uploads (`reference_upload`) run in background threads from `POST /references/upload-job` and are polled via `GET /references/jobs/{job_id}`.
- Frontend polls job status endpoints every 1.5 s for live progress updates.
- **Stale job cleanup**: `_cleanup_stale_jobs()` in `api/main.py` marks any "running"/"queued" jobs as "failed" on server startup, because worker threads do not survive a process restart.

### Frontend polling stability

- `CheckPage.tsx` polls `GET /check/jobs/summary` every 3 seconds while queued/running check jobs exist.
- `startJobPolling` and `loadReportFromHistory` in `CheckPage.tsx` are stabilized with `useRef` to avoid unstable `useCallback` dependency chains that would re-fire the restore effect on every render.
- The restore-active-job effect runs **once on mount** (`[]` deps) and immediately sets `progressStep` + `loading` from the fetched job to prevent a flash of step 0.
- The progress timer effect includes `activeCheckJob` in its dependency array so server-driven progress always takes precedence over the local 4-second fallback timer.
- The same ref-stabilization and mount-only-restore pattern is applied in `MyReferences.tsx` and `AdminPanel.tsx` for upload job polling (`GET /references/jobs/active` + 1.5 s status polling).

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
- Ingestion: 500-char chunks with 200-char overlap (`ingestion.py`).
- Comparison: k=10 nearest neighbours per sentence; exact-match fallback concatenates retrieved chunks per source to catch sentences spanning chunk boundaries.
- Similarity display per match uses `(1 - cosine_distance) * 100`.
- Textual evidence requires exact contiguous phrase runs (minimum 8 matched words).
- Common short text suppression: exact matches are ignored when the same short sentence appears in 3+ sources.
- If textual evidence is weak/absent, semantic matches below 85% are discarded; 85%+ is labeled `PARAPHRASED`.
- Standard similarity labels still apply for evidence-backed matches: DIRECT_COPY (≥90%), HIGH_SIMILARITY (70–89%), MODERATE (50–69%), LOW (30–49%), filtered below 30%.
- Overall plagiarism percent is coverage-based: matched words / total words × 100.
- Reset utility: `backend/reset_chroma.py` — clears ChromaDB; run after changing distance metric or chunk settings. All references must be re-uploaded afterward.

## Testing instructions

- Mirror CI checks from `.github/workflows` if present.
- Frontend checks (from `frontend`):  
  - `npm run build`
  - `npm run lint` (if configured and in use)
  - `npm test` (if test runner is configured)
- Backend checks (from `backend`):
  - `python -m compileall .`
  - Run project tests if present (for example, `pytest`).
- End-to-end sanity after API changes:
  - Login/register works
  - Upload reference works (My References and Admin Panel)
  - Check flow works for all three modes: Single Checks, Bulk Checks, Text Checks
  - Dataset customization: select specific files per check
  - Background job persistence: navigate away during a check, return, and confirm progress resumes
  - History page loads saved reports (Single Checks, Bulk Checks, Text Checks tabs)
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
