# NSU Plagiarism Checker

**Local-first, AI-powered plagiarism detection for academic PDFs and text — built for North South University.**

[![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript 5.9](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite 7](https://img.shields.io/badge/Vite-7-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.129-009688?logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![ChromaDB](https://img.shields.io/badge/ChromaDB-1.4-orange)](https://www.trychroma.com/)
[![Ollama](https://img.shields.io/badge/Ollama-nomic--embed--text-000000)](https://ollama.ai/)

---

## Overview

**NSU Plagiarism Checker** is a full-stack academic integrity platform that detects exact copying, chunk-spanning matches, and paraphrased content against curated reference corpora. Every component — the React frontend, FastAPI backend, SQLite database, ChromaDB vector store, and Ollama embedding server — runs entirely on local hardware with no external AI API dependencies, keeping student submissions and faculty papers private.

> **Branch Note:** The `main` branch contains the consolidated production codebase (previously developed on `archive/release-candidate-2026-06`) with full development history preserved.

---

## What We Built

- **End-to-end semantic plagiarism engine** combining batched local vector search (`nomic-embed-text` + ChromaDB cosine similarity) with exact-text matching, contiguous phrase coverage, common-text suppression, and paraphrase detection.
- **Multi-tenant reference management** separating a global admin-managed corpus from private per-user datasets, with folder-structure preservation (`relative_paths`) and per-check file-level inclusion/exclusion.
- **Three checking workflows** — **Single PDF Check**, **Bulk PDF Check** (grouped by `bulk_run_id`), and **Raw Text Check**.
- **Interactive side-by-side report viewer** featuring color-coded PDF highlight overlays (`react-pdf` + `pdfjs-dist`), numbered source cards, match tooltips, breakdown analytics, and **downloadable annotated PDFs** (`pdf-lib`).
- **Persistent background job queue** backed by SQLite with a per-user concurrency dispatcher (one active check per user, FIFO queue for additional jobs), cancellation support, live progress polling, automatic recovery across refreshes/logouts, and stale-job cleanup on backend restart.
- **Role-based authentication & admin panel** using 10-digit NSU ID login, `bcrypt` password hashing, and HS256 JWT tokens. The first registered account is automatically assigned `admin` and `is_owner` privileges and can promote/demote other users.
- **Campus-ready deployment stack** with cross-platform launcher/stopper scripts (`start.bat`/`stop.bat` for Windows, `start.sh`/`stop.sh` for Ubuntu/Linux) and runbooks for exposing the app securely to the NSU campus network via Cloudflare Tunnels and WAF IP allowlisting.
- **Polished UI/UX** with responsive navigation, dark mode toggle, toast notifications, resizable split panes, error boundaries, skeleton loaders, Framer Motion transitions, and categorized report history tabs.

---

## Architecture

```mermaid
flowchart LR
    U[Browser / Campus Client] -->|HTTPS via Cloudflare Tunnel| FE[React + Vite Frontend :5173]
    FE -->|/api proxy| BE[FastAPI Backend :8000]
    BE --> AUTH[JWT Auth & RBAC]
    BE --> DISP[Per-User Job Dispatcher]
    DISP --> ENG[Comparison & Ingestion Engine]
    ENG --> OLL[Ollama Embeddings: nomic-embed-text]
    ENG --> CHR[(ChromaDB Vector Store)]
    BE --> DB[(SQLite: Users, Reports, Jobs)]
    BE --> FS[(Local Storage: Checked PDFs & Uploads)]
```

---

## How the Detection Engine Works

1. **Ingestion (`backend/core/ingestion.py`):** Uploaded reference PDFs (max **20 MB**, PDF only) are loaded with `PyPDFLoader` and split using `RecursiveCharacterTextSplitter` (`chunk_size=500`, `chunk_overlap=200`). Each chunk is tagged with its tenant `owner` (`admin` or `user_<id>`) and normalized logical `source` path, then indexed in ChromaDB using cosine distance (`hnsw:space: cosine`).
2. **Pre-processing (`backend/core/comparison.py`):** Submitted documents/text are split into sentences (discarding fragments shorter than 10 characters), normalized (`NFKC`, lowercased, whitespace-collapsed), and tokenized. Sentences wrapped entirely in quotation marks are excluded from flagging.
3. **Batched Semantic Retrieval:** Non-quoted sentences are embedded in batches (`_BATCH_QUERY_SIZE = 64`) via Ollama `nomic-embed-text` and queried against ChromaDB (`k=10`) with optional tenant and file-level filters.
4. **Match Classification & False-Positive Controls:**
   - **Exact Copy (`DIRECT_COPY`, 100%):** Caught both within single chunks and across concatenated chunks from the same source (handles sentences straddling chunk boundaries).
   - **Common-Text Suppression:** Short exact matches (≤ 20 words) appearing verbatim across ≥ 3 distinct sources are suppressed to avoid flagging boilerplate/standard phrases.
   - **Phrase Evidence Check:** Requires at least **8 contiguous matched words** (`MIN_MATCH_PHRASE_WORDS = 8`) for textual-overlap matches; sentences under 6 words are excluded from word-coverage scoring.
   - **Paraphrase Fallback (`PARAPHRASED`):** Sentences without sufficient contiguous word overlap are still flagged if semantic similarity reaches **≥ 85.0%** (`PARAPHRASE_SIMILARITY_THRESHOLD`).
5. **Similarity Labels:**

| Similarity Range | Label |
|---|---|
| `>= 90%` (or exact match) | `DIRECT_COPY` |
| `70% – 89.99%` | `HIGH_SIMILARITY` |
| `50% – 69.99%` | `MODERATE_SIMILARITY` |
| `30% – 49.99%` | `LOW_SIMILARITY` |
| `< 30%` | `MINIMAL_MATCH` |

---

## Tech Stack

| Layer | Technology |
|---|---|
| **Frontend** | React 19, TypeScript 5.9, Vite 7, Tailwind CSS 4, React Router 7 |
| **PDF Viewer & Export** | `react-pdf` 10, `pdfjs-dist` 5.4.296, `pdf-lib` 1.17 |
| **UI & Motion** | Framer Motion 12, Lucide React, `react-hot-toast`, `@fontsource/inter` |
| **HTTP Client** | Axios 1.13 |
| **Backend** | FastAPI 0.129, Uvicorn 0.40, Pydantic 2.12, SQLAlchemy 2.0 |
| **Database** | SQLite (users, `check_reports`, `background_jobs`) |
| **Vector Store** | ChromaDB 1.4.1 (cosine distance) via `langchain-chroma` 1.1 |
| **Embeddings** | Ollama `nomic-embed-text` via `langchain-ollama` 1.0 |
| **PDF Parsing** | `pypdf` 6.6.2, `langchain-community` 0.4.1, `langchain-text-splitters` 1.1 |
| **Authentication** | `PyJWT` 2.11 (HS256, 24h expiry), `bcrypt` 5.0 |
| **Campus Ingress** | Cloudflare Tunnels (`cloudflared`) + WAF IP allowlisting |

---

## Project Structure

```text
NSU-Plaigarism-Checker/
├── backend/
│   ├── api/
│   │   ├── main.py             # FastAPI app, startup migrations, stale-job cleanup, health
│   │   ├── auth.py             # Register/login, user listing, promote/demote endpoints
│   │   ├── deps.py             # Auth dependencies (JWT extraction & verification)
│   │   ├── schemas.py          # Pydantic request/response models & NSU ID validation
│   │   └── routes/
│   │       ├── check.py        # Sync + background PDF/text/bulk checks, queue, history
│   │       └── references.py   # Global & private PDF ingestion, folder paths, delete
│   ├── core/
│   │   ├── comparison.py       # Semantic + exact-text comparison engine & report builder
│   │   ├── dispatcher.py       # Background thread enforcing 1 running check per user
│   │   ├── embeddings.py       # Singleton OllamaEmbeddings + ChromaDB initialization
│   │   ├── ingestion.py        # PDF chunking, owner tagging, ChromaDB add/delete
│   │   └── source_paths.py     # Logical path normalization & display helpers
│   ├── db/
│   │   ├── database.py         # SQLAlchemy engine & session factory
│   │   └── models.py           # User, CheckReport, BackgroundJob tables
│   ├── data/                   # Runtime SQLite DB, ChromaDB, reports, temp uploads (gitignored)
│   ├── config.py               # Runtime directories, collection name, JWT settings
│   ├── requirements.txt        # Pinned direct Python dependencies
│   └── reset_chroma.py         # Utility to clear ChromaDB before re-uploading references
├── frontend/
│   ├── public/                 # Static assets (including nsu-logo.svg)
│   ├── src/
│   │   ├── api/                # Axios client
│   │   ├── components/         # auth, layout, references, report, ui, upload
│   │   ├── context/            # Auth, References, Theme, UploadQueue providers
│   │   ├── lib/                # Shared Framer Motion animation presets
│   │   ├── pages/              # Dashboard, CheckPage, MyReferences, History, AdminPanel, Login
│   │   ├── types/              # Shared TypeScript API contracts
│   │   ├── utils/              # PDF annotation, report normalization, file-tree helpers
│   │   └── App.tsx             # Route configuration & providers
│   ├── package.json
│   ├── package-lock.json
│   └── vite.config.ts          # Dev server, allowedHosts, /api proxy
├── start.bat / stop.bat        # Windows launcher & stop scripts
├── start.sh / stop.sh          # Ubuntu/Linux launcher & stop scripts (with .run/ logs & PIDs)
├── SETUP.md                    # Windows campus deployment runbook (Cloudflare Tunnel + WAF)
├── SETUP-UBUNTU.md             # Ubuntu/Debian campus deployment runbook
└── README.md
```

---

## Quick Start

### Prerequisites

- **Git**
- **Python 3.11 or 3.12** (check *"Add python.exe to PATH"* on Windows)
- **Node.js 20+** with `npm`
- **Ollama** — [ollama.ai](https://ollama.ai)

Verify your environment:

```bash
git --version
python --version   # or python3 --version
node --version
npm --version
ollama --version
```

### 1. Clone the repository

```bash
git clone https://github.com/AmanurRahman101/NSU-Plaigarism-Checker.git
cd NSU-Plaigarism-Checker
```

### 2. Set up the backend

**Windows (PowerShell):**

```powershell
cd backend
py -3.11 -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
```

> If PowerShell blocks script activation, run once:
> `Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned -Force`

**macOS / Linux:**

```bash
cd backend
python3.11 -m venv venv
source venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements.txt
```

### 3. Set up the frontend

```bash
cd frontend
npm ci
```

### 4. Pull the Ollama embedding model

```bash
ollama pull nomic-embed-text
```

### 5. Run the application

Start the three services in separate terminals:

```bash
# Terminal 1 — Ollama
ollama serve

# Terminal 2 — Backend (from backend/ with venv activated)
uvicorn api.main:app --reload --host 127.0.0.1 --port 8000

# Terminal 3 — Frontend (from frontend/)
npm run dev
```

| Service | URL |
|---|---|
| Frontend | `http://localhost:5173` |
| Backend API Docs (Swagger) | `http://127.0.0.1:8000/docs` |
| Backend Health Check | `http://127.0.0.1:8000/api/health` |

---

## Helper Scripts

| Platform | Start | Stop | Notes |
|---|---|---|---|
| **Windows** | `start.bat` | `stop.bat` | Requires `ollama serve` to already be running; starts backend, frontend, and `cloudflared tunnel run nsu-tunnel` in separate windows. |
| **Ubuntu / Linux** | `./start.sh` | `./stop.sh` | Run `chmod +x start.sh stop.sh` once. Starts Ollama (only if not already running), backend, frontend, and Cloudflare tunnel in the background; writes PIDs & logs to `.run/`. Override tunnel name with `CF_TUNNEL_NAME=<name> ./start.sh`. |

---

## First-Time Usage

1. Open `http://localhost:5173` and register with a **10-digit NSU ID**, full name, email, and password.
2. The **first registered account** automatically becomes `admin` (and owner/central admin). Subsequent accounts are standard users.
3. Upload reference PDFs (up to 20 MB each) into your **private dataset** or (for admins) the **global dataset**.
4. Navigate to **Check** and pick **Single Check** (PDF), **Bulk Check** (multiple PDFs), or **Text Check** (paste text).
5. Optionally filter which reference files are searched for that specific check.
6. Monitor progress live in the queue panel — jobs continue server-side even if you switch pages or log out.
7. Inspect interactive highlights, jump to sources, download the **annotated PDF**, and revisit past reports anytime under **History**.

---

## API Overview

### Auth (`/api/auth`)

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/auth/register` | Register a new account (first user becomes admin/owner) |
| `POST` | `/api/auth/login` | Authenticate with 10-digit NSU ID and password |
| `GET` | `/api/auth/users` | List registered users (admin) |
| `POST` | `/api/auth/promote?user_id=<id>` | Promote a user to admin |
| `POST` | `/api/auth/demote?user_id=<id>` | Demote an admin to regular user |

### References (`/api/references`)

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/references/upload` | Synchronous single-PDF reference upload |
| `POST` | `/api/references/upload-job` | Start a background reference upload job (supports `relative_paths`) |
| `GET` | `/api/references/jobs/active` | List active upload jobs for the current user |
| `GET` | `/api/references/jobs/{job_id}` | Poll reference upload job status |
| `POST` | `/api/references/jobs/{job_id}/cancel` | Cancel an in-progress upload job |
| `GET` | `/api/references/mine` | List current user's private reference files |
| `GET` | `/api/references/global` | List global (admin) reference files |
| `DELETE` | `/api/references/delete` | Delete a private reference file |
| `DELETE` | `/api/references/delete-global` | Delete a global reference file (admin) |

### Checks (`/api/check`)

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/check/` | Synchronous single PDF check |
| `POST` | `/api/check/text` | Synchronous raw text check |
| `POST` | `/api/check/jobs/pdf` | Queue a background single PDF check |
| `POST` | `/api/check/jobs/text` | Queue a background text check |
| `POST` | `/api/check/jobs/bulk` | Queue a background bulk PDF check |
| `GET` | `/api/check/jobs/summary` | Retrieve running + queued check summary for queue UI |
| `GET` | `/api/check/jobs/active` | Restore newest check job (queued/running or completed within 24h) |
| `GET` | `/api/check/jobs/{job_id}` | Poll check job status and progress |
| `POST` | `/api/check/jobs/{job_id}/cancel` | Cancel a queued or running check job |
| `GET` | `/api/check/history` | List saved reports for the current user |
| `GET` | `/api/check/history/{report_id}` | Fetch full JSON details for a saved report |
| `GET` | `/api/check/history/{report_id}/pdf` | Download the stored PDF associated with a report |

### System

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/` | Root status banner |
| `GET` | `/api/health` | Health check (`{"status": "ok", "version": "1.0.0"}`) |

---

## Configuration & Local Data

### Environment Variables

| Variable | Default | Purpose |
|---|---|---|
| `JWT_SECRET` | Built-in dev fallback | **Set a strong secret in production** for signing JWTs |
| `VITE_API_PROXY_TARGET` | `http://127.0.0.1:8000` | Backend target for Vite's `/api` proxy |
| `CF_TUNNEL_NAME` | `nsu-tunnel` | Cloudflare tunnel name used by `start.sh` |

### Runtime Data Locations (gitignored)

- **SQLite DB:** `backend/data/nsu_plagiarism.db`
- **ChromaDB Index:** `backend/data/chroma_db/`
- **Checked PDFs:** `backend/data/check_reports/`
- **Temporary Uploads:** `backend/data/uploads/`
- **Linux Script PIDs & Logs:** `.run/`

### Clean Reset

To rebuild local state cleanly:

1. Recreate `backend/venv/` and reinstall `pip install -r requirements.txt`.
2. Reinstall frontend packages with `npm ci` inside `frontend/`.
3. Reset the vector index by running `python reset_chroma.py` from `backend/`, then re-upload reference PDFs.

---

## Campus Deployment

This application is deployed to the NSU campus network using **Cloudflare Tunnels** and **WAF IP allowlisting** (blocking off-campus traffic without opening router ports).

- **Windows deployment runbook:** [SETUP.md](SETUP.md)
- **Ubuntu / Debian deployment runbook:** [SETUP-UBUNTU.md](SETUP-UBUNTU.md)

---

## Dependency Policy

- Keep `frontend/package-lock.json` committed and always use `npm ci` for reproducible installs.
- Only use `npm install` when intentionally changing frontend dependencies; commit both `package.json` and `package-lock.json`.
- `backend/requirements.txt` pins direct runtime dependencies; `pip` resolves transitive packages.

---

## Troubleshooting

- **`ECONNREFUSED 127.0.0.1:8000` from Vite:** The FastAPI backend is not running on port `8000`. Start it and verify `/api/health`.
- **Checks fail immediately:** Ensure `ollama serve` is running and `nomic-embed-text` is installed (`ollama list` / `ollama pull nomic-embed-text`).
- **Reference upload rejected:** Only PDF files up to **20 MB** per file are accepted. Global uploads require `admin` privileges.
- **UI keeps polling a stuck job:** Restart the FastAPI server — startup cleanup automatically marks orphaned `queued`/`running` jobs as `failed`.
- **Vite cannot resolve imports / missing `vite`:** Run `npm ci` inside `frontend/` and restart `npm run dev`.
- **Schema mismatch after pulling updates:** Restart the backend so startup migrations (`_migrate_owner_flag`, `_migrate_check_report_assets`) run automatically.

---

## Contributors

- **Amanur Rahman** ([@AmanurRahman101](https://github.com/AmanurRahman101))
- **Ahnaf Abid** ([@ahnafabid02](https://github.com/ahnafabid02))
- **Akash Costa** ([@Akashcos23](https://github.com/Akashcos23))
- **Kamrul Zaman Nishad** ([@kamrulzamannishad](https://github.com/kamrulzamannishad))

---

Issues and feedback: [GitHub Issues](https://github.com/AmanurRahman101/NSU-Plaigarism-Checker/issues)
