# NSU Plagiarism Checker

AI-powered plagiarism detection for academic PDFs using local embeddings and semantic similarity.  
This project is fully local at runtime — backend, frontend, vector DB, and LLM all run on your machine.

## Features

- **Role-based access** — first registered user becomes admin; others are regular users
- **Reference management** — upload PDFs into a global admin dataset or a private per-user dataset
- **Per-check customization** — select specific reference files per check (unselected files stay in the DB)
- **Sentence-level semantic similarity** — cosine-distance embedding comparison with exact-match text fallback
- **iThenticate-style report viewer** — rendered PDF with color-coded highlight overlays and numbered source badges
- **Downloadable annotated PDF** — highlighted PDF export via pdf-lib
- **Check history** — saved reports accessible from the History page
- **Dark mode** — system-aware with manual toggle
- **LAN accessible** — Vite and FastAPI bind to `0.0.0.0` so teammates on the same network can connect

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript 5.9, Vite 7, Tailwind CSS 4 |
| PDF rendering | react-pdf 10 + pdfjs-dist 5.4.296 (pinned) |
| PDF annotation | pdf-lib 1.17 |
| Animations | Framer Motion 12 |
| HTTP client | Axios |
| Backend | Python, FastAPI |
| Auth | JWT (HS256, 24 h expiry) |
| Embeddings | Ollama `nomic-embed-text` via LangChain |
| LLM explanations | Ollama `llama3.2:3b` |
| Vector DB | ChromaDB (local, persistent, cosine distance) |
| Relational DB | SQLite (via SQLAlchemy) |

## Project structure

```
├── backend/
│   ├── api/              # FastAPI app, auth, route handlers
│   │   ├── main.py       # App entry, middleware, routers
│   │   ├── auth.py       # Register / login / JWT
│   │   ├── routes/
│   │   │   ├── check.py       # Plagiarism check + history endpoints
│   │   │   └── references.py  # Upload / list / delete reference PDFs
│   │   ├── deps.py       # Dependency injection (current user)
│   │   └── schemas.py    # Pydantic request/response models
│   ├── core/             # Business logic
│   │   ├── comparison.py # Sentence splitting, similarity search, LLM explanation
│   │   ├── ingestion.py  # PDF → ChromaDB ingestion pipeline (500-char chunks, 200-char overlap)
│   │   └── embeddings.py # Ollama embedding + ChromaDB init (cosine distance)
│   ├── db/               # SQLAlchemy models & session
│   ├── data/             # Runtime data (SQLite DB, ChromaDB, uploads)
│   ├── config.py         # Paths, JWT settings
│   └── reset_chroma.py   # Utility: clear ChromaDB for re-ingestion
├── frontend/
│   ├── src/
│   │   ├── api/client.ts          # Axios instance with JWT interceptor
│   │   ├── components/
│   │   │   ├── report/            # PDF viewer, source pane, summary banner
│   │   │   ├── upload/            # Upload zone, dataset toggles
│   │   │   ├── auth/              # Protected route wrapper
│   │   │   ├── layout/            # Navbar, footer
│   │   │   └── ui/                # Shared UI (modals, skeletons, etc.)
│   │   ├── pages/                 # Route-level page components
│   │   ├── context/               # Auth & theme React context
│   │   ├── types/index.ts         # TypeScript interfaces
│   │   └── utils/                 # Helpers (PDF annotation, animations)
│   └── vite.config.ts             # Dev server, proxy, Tailwind plugin
├── start.bat              # Windows: launch backend + frontend
├── stop.bat               # Windows: stop backend + frontend
├── AGENTS.md              # Agent / CI guidance
└── README.md
```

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
pip install -r requirements.txt
```

#### macOS / Linux

```bash
cd backend
python3.11 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

### 3) Frontend setup

```bash
cd frontend
npm ci
```

## Run the application

Use 3 terminals.

### Terminal A (Ollama)

```bash
ollama serve
```

### Terminal B (Backend, port 8000)

#### Windows (PowerShell)

```powershell
cd backend
.\venv\Scripts\Activate.ps1
uvicorn api.main:app --reload --host 0.0.0.0 --port 8000
```

#### macOS / Linux

```bash
cd backend
source venv/bin/activate
uvicorn api.main:app --reload --host 0.0.0.0 --port 8000
```

### Terminal C (Frontend, port 5173)

```bash
cd frontend
npm run dev
```

Open:

- Frontend: http://localhost:5173
- Backend API docs: http://127.0.0.1:8000/docs
- Health check: http://127.0.0.1:8000/api/health

## Windows helper scripts

From project root:

- `start.bat` — opens backend + frontend in separate cmd windows
- `stop.bat` — kills both processes (by window title and listening port)

> **Important:** `ollama serve` must already be running before you launch the backend.
> The helper scripts do not start or stop Ollama.

## Team workflow (safe updates without breakage)

### Daily update workflow

```bash
git checkout <your-branch>
git pull
```

Then reinstall only what changed:

```bash
cd frontend
npm ci
cd ../backend
pip install -r requirements.txt
```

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

Rules:

- Keep `frontend/package-lock.json` committed.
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
6. View saved reports in History.

## API overview

### Auth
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

## Contributors

- Amanur Rahman
- Ahnaf Abid

---

Issues and feedback: https://github.com/AmanurRahman101/NSU-Plaigarism-Checker/issues
