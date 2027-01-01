# NSU Plagiarism Checker

AI-powered plagiarism detection for academic PDFs using local embeddings and semantic similarity.
This project is fully local at runtime: backend, frontend, SQLite, ChromaDB, and Ollama all run on your machine.

## Features

- Role-based access: the first registered user becomes admin; later users are regular users.
- Reference management: upload PDFs into a global admin dataset or a private per-user dataset.
- Per-check customization: include specific reference files without deleting the rest from ChromaDB.
- Three check modes: Single Checks (PDF), Bulk Checks (multiple PDFs), and Text Checks (paste text).
- Sentence-level semantic similarity with exact-text fallback.
- PDF report viewer with highlight overlays and numbered source badges.
- Downloadable annotated PDFs.
- Persistent background jobs: checks and uploads continue server-side even if you navigate away or log out, and resume in the UI on return.
- Per-user check queue: one running check per user, with queued checks started automatically.
- History views with separate tabs for Single Checks, Bulk Checks, and Text Checks.
- Dark mode with manual toggle.

## Check queue and background jobs

- All checks and reference uploads persist job state in the `background_jobs` SQLite table.
- Check jobs are created as `queued` and processed by a dispatcher that allows only one running check per user at a time.
- Check creation endpoints return queue metadata (`queue_position`, `has_running_job_for_user`) so the UI can immediately show queue status.
- `GET /api/check/jobs/summary` returns running + queued check jobs for the queue panel.
- `GET /api/check/jobs/active` returns the newest check job for restore (queued/running, or recent completed within 24 hours).
- Reference uploads run as background jobs too and are restored via `GET /api/references/jobs/active`.
- On backend restart, stale queued/running jobs are marked failed automatically.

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

If PowerShell blocks activation:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned -Force
```

#### macOS / Linux

```bash
cd backend
python3.11 -m venv venv
source venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
```

`backend/requirements.txt` now lists the direct runtime dependencies needed by the project rather than a full machine-specific freeze. `pip` will resolve the transitive packages during installation.

### 3) Frontend setup

```bash
cd frontend
npm ci
```

If `npm ci` fails because your branch does not have a lockfile, run `npm install` once and commit the generated `package-lock.json`.

### 4) Pull Ollama models once

```bash
ollama pull nomic-embed-text
ollama pull llama3.2:3b
```

## Run the application

Use three terminals and start the services in this order.

### Terminal A: Ollama

```bash
ollama serve
```

### Terminal B: Backend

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

### Terminal C: Frontend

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

- `start.bat`: starts backend and frontend in separate windows.
- `stop.bat`: stops backend and frontend processes.

Important notes:

- `ollama serve` must already be running before you start the backend.
- `start.bat` now checks for a missing backend virtual environment or missing frontend dependencies and stops with a clear message instead of failing silently.
- The helper scripts do not start or stop Ollama.

## Ubuntu / Linux helper scripts

From the project root:

- `./start.sh`: starts Ollama (only if not already running), the backend, the frontend, and the Cloudflare tunnel as background processes. PID files and logs are written to `.run/`.
- `./stop.sh`: stops the frontend, backend, and tunnel. It only stops Ollama if `start.sh` started it (a systemd-managed Ollama is left running).

Make them executable once with `chmod +x start.sh stop.sh`. Override the Cloudflare tunnel name with `CF_TUNNEL_NAME=<name> ./start.sh` (default: `nsu-tunnel`).

For a full Ubuntu deployment runbook (dependencies, Cloudflare tunnel creation, and campus hosting), see **[SETUP-UBUNTU.md](SETUP-UBUNTU.md)**.

## Verification checklist

Use this after setting up a new laptop:

1. Open `http://127.0.0.1:8000/api/health` and confirm it returns `{"status":"ok"...}`.
2. Open `http://localhost:5173` and confirm the login page renders.
3. Register an account.
4. Upload a reference PDF.
5. Run one plagiarism check.
6. Open History and confirm the report is saved.

## Updating an existing clone

```bash
git checkout <your-branch>
git pull
```

Then reinstall what may have changed:

```bash
cd frontend
npm ci
cd ../backend
pip install -r requirements.txt
```

## Dependency policy

| Command | Use when | Result |
|---|---|---|
| `npm ci` | Normal setup, sync, CI | Installs exactly from `package-lock.json` |
| `npm install` | Intentional frontend dependency changes | Updates dependency graph and lockfile |
| `pip install -r requirements.txt` | Backend setup and sync | Installs backend runtime dependencies |

Rules:

- Keep `frontend/package-lock.json` committed.
- Use `npm ci` for reproducible frontend installs.
- If frontend dependencies change, commit both `frontend/package.json` and `frontend/package-lock.json`.

## Backend direct dependencies

From `backend/requirements.txt`:

- `fastapi==0.129.0`
- `uvicorn[standard]==0.40.0`
- `SQLAlchemy==2.0.46`
- `pydantic==2.12.5`
- `python-multipart==0.0.22`
- `bcrypt==5.0.0`
- `PyJWT==2.11.0`
- `chromadb==1.4.1`
- `langchain-chroma==1.1.0`
- `langchain-community==0.4.1`
- `langchain-ollama==1.0.1`
- `langchain-text-splitters==1.1.0`
- `pypdf==6.6.2`

## First-time usage in the app

1. Register an account.
2. The first registered account becomes `admin`.
3. Upload references into the global or private dataset.
4. Run a plagiarism check: Single Check (upload PDF), Bulk Check (multiple PDFs), or Text Check (paste text).
5. Optionally customize which reference files are included for the check.
6. Checks run as background jobs with per-user queueing — you can navigate away and return to see progress.
7. View saved reports in History (separate tabs for each check type).

## API overview

### Auth

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/users`
- `POST /api/auth/promote?user_id=<id>`
- `POST /api/auth/demote?user_id=<id>`

### References

- `POST /api/references/upload` — direct single-file reference upload
- `POST /api/references/upload-job` — start a background reference upload
- `GET /api/references/jobs/active` — list active upload jobs for the current user
- `GET /api/references/jobs/{job_id}` — poll upload job status
- `POST /api/references/jobs/{job_id}/cancel` — cancel an upload job
- `GET /api/references/mine`
- `GET /api/references/global`
- `DELETE /api/references/delete`
- `DELETE /api/references/delete-global`

### Checks

- `POST /api/check/jobs/pdf` — start a single PDF check (background job)
- `POST /api/check/jobs/text` — start a text check (background job)
- `POST /api/check/jobs/bulk` — start a bulk check (background job)
- `GET /api/check/jobs/summary` — running + queued check jobs for queue UI
- `GET /api/check/jobs/active` — newest check job for restore on page load
- `GET /api/check/jobs/{job_id}` — poll check job status
- `POST /api/check/jobs/{job_id}/cancel` — cancel a check job
- `GET /api/check/history`
- `GET /api/check/history/{report_id}`
- `GET /api/check/history/{report_id}/pdf`

### System

- `GET /`
- `GET /api/health`

## Hosting & Campus Deployment

This project uses **Cloudflare Tunnels** and **Zero Trust Access Policies** to securely expose the application to the NSU Campus Network without exposing local ports or modifying router firewalls.

For full architectural details, setup instructions from scratch, and IP firewalling procedures, please read the master runbook: **[SETUP.md](SETUP.md)**.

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

### Frontend keeps polling a job that never finishes

- The backend thread for that job likely died during a server restart.
- Restart the backend — on startup it automatically marks orphaned "running"/"queued" jobs as "failed", which stops the polling.

### History or bulk behavior looks outdated after backend changes

- Restart the FastAPI server so startup migrations run.
- Create a fresh bulk run after backend schema changes; older reports do not gain new metadata automatically.

### Dataset

- Gdrive link: https://drive.google.com/drive/folders/1_FcBZpTDX6Kx8CHHLOt0_SPLTuqG3O5h

## Contributors

- Amanur Rahman
- Ahnaf Abid


---

Issues and feedback: https://github.com/AmanurRahman101/NSU-Plaigarism-Checker/issues
