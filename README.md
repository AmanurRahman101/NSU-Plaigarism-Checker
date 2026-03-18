# NSU Plagiarism Checker

<<<<<<< HEAD
AI-powered plagiarism detection for academic PDFs using local embeddings and semantic similarity.  
This project is fully local at runtime (backend, frontend, vector DB, and models run on your machine).

## What this project does

- Upload reference PDFs into:
  - Global admin dataset
  - Private user dataset
- Check a test PDF against one or both datasets
- **Customize which files** to include per check (e.g. use only 3 of 50 PDFs; unselected files stay in the DB)
- Show sentence-level **semantic similarity** results in a report view (embedding-based, not exact text match)
- Save check history per user

## Quickstart (new laptop)

1. Install: Git, Python 3.11/3.12, Node.js 20+, Ollama
2. Clone repo
3. Install backend dependencies
4. Install frontend dependencies
5. Pull Ollama models once
6. Run Ollama + backend + frontend

## Prerequisites

- **Git**
- **Python**: 3.11 or 3.12 (recommended)
- **Node.js**: 20+ (includes npm)
- **Ollama**: https://ollama.ai

Pull required models once:

```bash
ollama pull nomic-embed-text
ollama pull llama3.2:3b
```

## Setup

=======
AI-powered plagiarism detection for academic PDFs using local embeddings and semantic similarity.
This project is fully local at runtime: backend, frontend, SQLite, ChromaDB, and Ollama all run on your machine.

## Features

- Role-based access: the first registered user becomes admin; later users are regular users.
- Reference management: upload PDFs into a global admin dataset or a private per-user dataset.
- Per-check customization: include specific reference files without deleting the rest from ChromaDB.
- Sentence-level semantic similarity with exact-text fallback.
- PDF report viewer with highlight overlays and numbered source badges.
- Downloadable annotated PDFs.
- Single-check and bulk-check history views.
- Dark mode with manual toggle.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript 5.9, Vite 7, Tailwind CSS 4 |
| PDF rendering | react-pdf 10 + pdfjs-dist 5.4.296 |
| PDF annotation | pdf-lib 1.17 |
| Animations | Framer Motion 12 |
| Backend | FastAPI + SQLAlchemy + SQLite |
| Auth | JWT (HS256) |
| Embeddings | Ollama `nomic-embed-text` via LangChain |
| LLM explanations | Ollama `llama3.2:3b` |
| Vector DB | ChromaDB with cosine distance |

## Project structure

```text
backend/
  api/                  FastAPI app, auth, schemas, routes
  core/                 comparison, ingestion, embeddings
  db/                   SQLAlchemy models and session
  data/                 SQLite DB, ChromaDB, generated reports, temp uploads
  config.py             runtime paths and JWT settings
  requirements.txt      backend runtime dependencies
  reset_chroma.py       clear ChromaDB and re-upload references
frontend/
  src/api/              Axios client
  src/components/       layout, upload, report, auth, shared UI
  src/context/          auth and theme providers
  src/lib/              shared animation variants
  src/pages/            route-level pages
  src/types/            frontend API types
  src/utils/            report normalization and PDF annotation helpers
  vite.config.ts        frontend dev server and API proxy
start.bat               Windows launcher for backend + frontend
stop.bat                Windows stop script for backend + frontend
README.md               full project setup and troubleshooting
```

## Clean-machine quickstart

1. Install Git, Python 3.11 or 3.12, Node.js 20+, and Ollama.
2. Clone the repository.
3. Create the backend virtual environment and install `backend/requirements.txt`.
4. Install frontend dependencies with `npm ci`.
5. Pull Ollama models once.
6. Start Ollama, then the backend, then the frontend.
7. Verify the backend health endpoint and the frontend login page open successfully.

## Prerequisites

- Git
- Python 3.11 or 3.12
- Node.js 20+ with npm
- Ollama: https://ollama.ai

Recommended verification on a fresh laptop:

```powershell
git --version
python --version
node --version
npm --version
ollama --version
```

## Setup

>>>>>>> origin/amanur
### 1) Clone repository

```bash
git clone https://github.com/AmanurRahman101/NSU-Plaigarism-Checker.git
cd NSU-Plaigarism-Checker
```

### 2) Backend setup

#### Windows (PowerShell)

```powershell
cd backend
py -3.11 -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

<<<<<<< HEAD
=======
If PowerShell blocks activation:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned -Force
```

>>>>>>> origin/amanur
#### macOS / Linux

```bash
cd backend
python3.11 -m venv venv
source venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
```

<<<<<<< HEAD
=======
`backend/requirements.txt` now lists the direct runtime dependencies needed by the project rather than a full machine-specific freeze. `pip` will resolve the transitive packages during installation.

>>>>>>> origin/amanur
### 3) Frontend setup

```bash
cd frontend
npm ci
```

<<<<<<< HEAD
## Run the application

Use 3 terminals.
=======
If `npm ci` fails because your branch does not have a lockfile, run `npm install` once and commit the generated `package-lock.json`.

### 4) Pull Ollama models once

```bash
ollama pull nomic-embed-text
ollama pull llama3.2:3b
```

## Run the application

Use three terminals and start the services in this order.
>>>>>>> origin/amanur

### Terminal A (Ollama)

```bash
ollama serve
```

<<<<<<< HEAD
### Terminal B (Backend, port 8000)
=======
### Terminal B: Backend
>>>>>>> origin/amanur

#### Windows (PowerShell)

```powershell
cd backend
.\venv\Scripts\Activate.ps1
uvicorn api.main:app --reload --host 127.0.0.1 --port 8000
```

#### macOS / Linux

```bash
cd backend
source venv/bin/activate
uvicorn api.main:app --reload --host 127.0.0.1 --port 8000
```

<<<<<<< HEAD
### Terminal C (Frontend, port 5173)
=======
### Terminal C: Frontend
>>>>>>> origin/amanur

```bash
cd frontend
npm run dev
```

Open these URLs:

- Frontend: http://localhost:5173
- Backend docs: http://127.0.0.1:8000/docs
- Backend health: http://127.0.0.1:8000/api/health

## Windows helper scripts

From the project root:

<<<<<<< HEAD
- `start.bat` starts backend and frontend in separate windows
- `stop.bat` stops both services

Note: `ollama serve` must still be running.

## Team workflow (safe updates without breakage)

### Daily update workflow

=======
- `start.bat`: starts backend and frontend in separate windows.
- `stop.bat`: stops backend and frontend processes.

Important notes:

- `ollama serve` must already be running before you start the backend.
- `start.bat` now checks for a missing backend virtual environment or missing frontend dependencies and stops with a clear message instead of failing silently.
- The helper scripts do not start or stop Ollama.

## Verification checklist

Use this after setting up a new laptop:

1. Open `http://127.0.0.1:8000/api/health` and confirm it returns `{"status":"ok"...}`.
2. Open `http://localhost:5173` and confirm the login page renders.
3. Register an account.
4. Upload a reference PDF.
5. Run one plagiarism check.
6. Open History and confirm the report is saved.

## Updating an existing clone

>>>>>>> origin/amanur
```bash
git checkout <your-branch>
git pull
```

<<<<<<< HEAD
Then reinstall only what changed:
=======
Then reinstall what may have changed:
>>>>>>> origin/amanur

```bash
cd frontend
npm ci
cd ../backend
pip install -r requirements.txt
```

<<<<<<< HEAD
### Commit workflow (recommended)

Before committing:

```bash
# frontend
cd frontend
npm run build

# backend (if backend changes made)
cd ../backend
python -m compileall .
```

Commit with focused changes:

```bash
git add <files>
git commit -m "clear, scoped commit message"
git push
```

### Branch sync guidance

Use normal merge/pull by default.

- Safe default:
  - `git pull` (preserves history)
- Force overwrite (advanced, destructive):
  - `git reset --hard origin/<source-branch>`
  - `git push --force`
  - Use only when intentionally replacing a branch.

## Dependency policy (important)

| Command | Use when | Result |
|---|---|---|
| `npm ci` | Normal setup, teammate sync, CI | Installs exactly from `package-lock.json` |
| `npm install` | You intentionally update dependencies | Re-resolves and updates lockfile |
| `npm audit fix` | Non-breaking security patch attempts | May update lockfile/package graph |
| `npm audit fix --force` | Last resort only | Can introduce breaking changes |
=======
## Dependency policy

| Command | Use when | Result |
|---|---|---|
| `npm ci` | Normal setup, sync, CI | Installs exactly from `package-lock.json` |
| `npm install` | Intentional frontend dependency changes | Updates dependency graph and lockfile |
| `pip install -r requirements.txt` | Backend setup and sync | Installs backend runtime dependencies |
>>>>>>> origin/amanur

Rules:

- Keep `frontend/package-lock.json` committed.
<<<<<<< HEAD
- Teammates should use `npm ci` to avoid dependency drift.
- If you change dependencies, commit both:
  - `frontend/package.json`
  - `frontend/package-lock.json`

## First-time usage in app

1. Register an account.
2. First registered account becomes `admin`.
3. Upload references (global/private based on role).
4. Run plagiarism check from the Check page.
5. Optionally **customize** which reference files to include (Admin Global and My Private each have a "Customize" option).
=======
- Use `npm ci` for reproducible frontend installs.
- If frontend dependencies change, commit both `frontend/package.json` and `frontend/package-lock.json`.

## First-time usage in the app

1. Register an account.
2. The first registered account becomes `admin`.
3. Upload references into the global or private dataset.
4. Run a single or bulk plagiarism check.
5. Optionally customize which reference files are included for the check.
>>>>>>> origin/amanur
6. View saved reports in History.

## API overview

### Auth
<<<<<<< HEAD
- `POST /api/auth/register` - Register user (role auto-assigned by backend)
- `POST /api/auth/login` - Login, return JWT token
- `GET /api/auth/users` - Admin only
- `POST /api/auth/promote?user_id=<id>` - Admin only

### References
- `POST /api/references/upload` - Upload reference (`is_admin=true|false`)
- `GET /api/references/mine` - My private references
- `GET /api/references/global` - Global references
- `DELETE /api/references/delete` - Delete from private dataset
- `DELETE /api/references/delete-global` - Delete from global dataset (admin)

### Checks
- `POST /api/check/` - Run check (optional `admin_files`, `private_files` as JSON arrays to limit which files are queried)
- `GET /api/check/history` - List check history
- `GET /api/check/history/{report_id}` - Get saved report detail

### System
- `GET /` - Root status
- `GET /api/health` - Health/version

## Project data locations

- SQLite DB: `backend/data/nsu_plagiarism.db`
- Chroma DB: `backend/data/chroma_db/`
- Upload temp files: `backend/data/uploads/`

For a clean local reset, remove `backend/data/` (this deletes local DB/history/index data).

## Troubleshooting

### `npm` not recognized

- Install Node.js 20+ and reopen terminal.
- Verify:

```powershell
node -v
npm -v
```

### PowerShell blocks venv activation

Run once:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned -Force
```

Then reopen terminal and activate:

```powershell
.\venv\Scripts\Activate.ps1
```

### venv not activating

- Confirm path:
  - `backend\venv\Scripts\Activate.ps1`
- If missing, recreate:

```powershell
cd backend
py -3.11 -m venv venv
```

### Vulnerabilities appear after install

This can happen even if install succeeds because audit databases change over time.

Safe approach:

```bash
cd frontend
npm audit
npm audit fix
npm run build
```

Avoid `npm audit fix --force` unless you are ready to handle breaking changes.

### Frontend cannot reach backend

- Ensure backend is running on `http://localhost:8000`.
- Vite proxy is configured to forward `/api` to backend.

### Reference upload fails

- **File type**: Only PDFs are accepted.
- **File size**: Max 20 MB per file.
- **Global corpus**: Only admins can upload; use Admin Panel.
- **Ollama**: Must be running (`ollama serve`) for embeddings; pull `nomic-embed-text` if missing.
=======

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/users`
- `POST /api/auth/promote?user_id=<id>`
- `POST /api/auth/demote?user_id=<id>`

### References

- `POST /api/references/upload`
- `GET /api/references/mine`
- `GET /api/references/global`
- `DELETE /api/references/delete`
- `DELETE /api/references/delete-global`

### Checks

- `POST /api/check/`
- `GET /api/check/history`
- `GET /api/check/history/{report_id}`
- `GET /api/check/history/{report_id}/pdf`

### System

- `GET /`
- `GET /api/health`

## Local data locations

- SQLite DB: `backend/data/nsu_plagiarism.db`
- Chroma DB: `backend/data/chroma_db/`
- Generated checked PDFs: `backend/data/check_reports/`
- Temporary uploads: `backend/data/uploads/`

## Clean reinstall / reset

If an existing laptop has stale local state and you want a clean reset:

1. Delete `backend/venv/` and recreate it.
2. Run `npm ci` again in `frontend/`.
3. If you want a clean embedding index, run `python reset_chroma.py` from `backend/`.
4. Re-upload reference PDFs after resetting ChromaDB.

## Troubleshooting

### `npm` is not recognized

- Install Node.js 20+.
- Reopen the terminal.
- Verify with `node -v` and `npm -v`.

### PowerShell blocks virtual environment activation

Run once:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned -Force
```

### Vite proxy shows `ECONNREFUSED 127.0.0.1:8000`

- The backend is not running.
- Start it on `127.0.0.1:8000`.
- Keep the frontend proxy target aligned with `frontend/vite.config.ts`.

### Vite cannot resolve frontend imports

- Run `npm ci` inside `frontend/`.
- Restart `npm run dev` if Vite cached a stale module graph.

### Backend starts but plagiarism checks fail

- Make sure `ollama serve` is running.
- Confirm the required models exist with `ollama list`.
- Pull missing models with `ollama pull nomic-embed-text` and `ollama pull llama3.2:3b`.

### Reference upload fails

- Only PDF files are accepted.
- Maximum file size is 20 MB per file.
- Global uploads are admin-only.

### History or bulk behavior looks outdated after backend changes

- Restart the FastAPI server so startup migrations run.
- Create a fresh bulk run after backend schema changes; older reports do not gain new metadata automatically.
>>>>>>> origin/amanur

## Contributors

- Amanur Rahman
- Ahnaf Abid

---

Issues and feedback: https://github.com/AmanurRahman101/NSU-Plaigarism-Checker/issues
