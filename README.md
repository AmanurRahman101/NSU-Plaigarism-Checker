# NSU Plagiarism Checker

AI-powered plagiarism detection for academic PDFs using local embeddings and semantic similarity.  
The app includes:

- FastAPI backend
- React + TypeScript frontend
- ChromaDB vector store
- Ollama local models (no paid cloud API required)

## What It Does

- Upload reference papers into:
  - Global admin dataset
  - Private per-user dataset
- Check a PDF against one or both datasets
- View sentence-level plagiarism results with similarity labels
- Save and revisit past check reports

## Current Stack

### Backend
- Python 3.11 or 3.12 (recommended)
- FastAPI
- SQLAlchemy + SQLite
- LangChain + ChromaDB
- Ollama (`nomic-embed-text`, `llama3.2:3b`)
- PyJWT + bcrypt

### Frontend
- React 19 + TypeScript
- Vite
- React Router 7
- Tailwind CSS 4
- Axios

## Prerequisites (Any New Laptop)

Install these first:

1. **Git**
2. **Python 3.11 or 3.12**
3. **Node.js 20+** (includes npm)
4. **Ollama** from https://ollama.ai

Then pull required models:

```bash
ollama pull nomic-embed-text
ollama pull llama3.2:3b
```

## Project Setup

### 1) Clone

```bash
git clone https://github.com/AmanurRahman101/NSU-Plaigarism-Checker.git
cd NSU-Plaigarism-Checker
```

### 2) Backend Setup

#### Windows (PowerShell)

```powershell
cd backend
py -3.11 -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

#### macOS / Linux (bash/zsh)

```bash
cd backend
python3.11 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

### 3) Frontend Setup

```bash
cd frontend
npm install
```

## Run the App

You need three terminals: Ollama, backend, frontend.

### Terminal A: Ollama

```bash
ollama serve
```

### Terminal B: Backend (port 8000)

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

### Terminal C: Frontend (port 5173)

```bash
cd frontend
npm run dev
```

Open:

- Frontend: http://localhost:5173
- Backend docs: http://localhost:8000/docs
- Health check: http://localhost:8000/api/health

## Windows Quick Start Scripts

From project root:

- `start.bat` starts backend and frontend in separate windows
- `stop.bat` stops both services (port/window-title based)

You still need `ollama serve` running.

## First-Time Usage

1. Open the app and register.
2. The **first registered account** becomes `admin`.
3. Upload reference PDFs:
   - Admin can upload to global dataset.
   - Any user can upload to private dataset.
4. Go to **Check** page and run plagiarism analysis.
5. View results and revisit them in **History**.

## API Overview

### Auth
- `POST /api/auth/register` - Register user (role is auto-assigned by backend)
- `POST /api/auth/login` - Login and receive JWT token
- `GET /api/auth/users` - Admin-only list users
- `POST /api/auth/promote?user_id=<id>` - Admin-only promote user

### References
- `POST /api/references/upload` - Upload PDF (`is_admin=true|false`)
- `GET /api/references/mine` - List current user's private references
- `GET /api/references/global` - List global admin references
- `DELETE /api/references/delete` - Delete private reference by filename
- `DELETE /api/references/delete-global` - Delete global reference (admin only)

### Plagiarism Check
- `POST /api/check/` - Run plagiarism check
- `GET /api/check/history` - List past checks for current user
- `GET /api/check/history/{report_id}` - Full saved report

### System
- `GET /` - Root status
- `GET /api/health` - Health/version status

## Important Notes for Portability

- App data is created under `backend/data/` at runtime.
- SQLite DB file: `backend/data/nsu_plagiarism.db`
- ChromaDB files: `backend/data/chroma_db/`
- Uploaded temp files: `backend/data/uploads/`
- For a clean fresh environment, delete `backend/data/` before first run.

## Troubleshooting

### Python install issues
- Use Python 3.11 or 3.12.
- If `py -3.11` fails on Windows, install Python 3.11 and re-open terminal.

### PowerShell activation blocked

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```

Then activate venv again.

### Ollama connection/model errors
- Ensure `ollama serve` is running.
- Ensure both models were pulled:
  - `ollama pull nomic-embed-text`
  - `ollama pull llama3.2:3b`

### Frontend cannot reach backend
- Confirm backend is running on port `8000`.
- `frontend/vite.config.ts` proxies `/api` to `http://localhost:8000`.

### Port already in use
- Backend: change `--port 8000` to another port.
- Frontend: run `npm run dev -- --port 5174` if needed.

## Contributors

- Amanur Rahman
- Ahnaf Abid

---

Issues and feedback: https://github.com/AmanurRahman101/NSU-Plaigarism-Checker/issues
