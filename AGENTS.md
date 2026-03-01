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
  - `start.bat` to start backend + frontend
  - `stop.bat` to stop backend + frontend
  - Keep `ollama serve` running separately.
- Dependency consistency rule:
  - Keep `frontend/package-lock.json` tracked in git.
  - When dependencies are intentionally changed, commit both:
    - `frontend/package.json`
    - `frontend/package-lock.json`
- Dataset customization (Check page):
  - Admin Global and My Private datasets support per-file selection via "Customize".
  - Unselected files remain in ChromaDB; only the similarity search filter excludes them.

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
