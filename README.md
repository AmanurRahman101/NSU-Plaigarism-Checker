# NSU Plagiarism Checker

An AI-powered plagiarism detection system that uses vector embeddings and semantic similarity to detect potential plagiarism in academic papers. Features a full-stack web application with a Turnitin-style report viewer.

## Features

- **Vector-based Similarity Detection**: Uses ChromaDB for efficient vector storage and retrieval
- **Semantic Analysis**: Employs advanced NLP techniques to understand content semantically
- **Local AI Processing**: Runs entirely on your machine using Ollama (no cloud API needed)
- **Multi-Tenant Architecture**: Admin global corpus + per-user private datasets in a single ChromaDB collection
- **Role-Based Access**: Admin and user roles with JWT authentication
- **Turnitin-style Report**: Color-coded highlighted sentences with source attribution and AI explanations
- **Dataset Toggles**: Choose to check against admin corpus, private corpus, or both

## Technologies

### Backend
- **Python 3.11+** - Core language
- **FastAPI** - REST API framework
- **LangChain** - LLM orchestration framework
- **ChromaDB** - Vector database for embeddings
- **Ollama** - Local LLM runtime (llama3.2:3b, nomic-embed-text)
- **SQLAlchemy + SQLite** - User authentication database
- **PyJWT + bcrypt** - JWT tokens and password hashing

### Frontend
- **React 18** + **TypeScript**
- **Vite** - Build tool
- **Tailwind CSS** - Styling
- **React Router v6** - Client-side routing
- **Axios** - HTTP client with JWT interceptor

## Project Structure

```
nsu-plaigarism-checker/
├── backend/
│   ├── api/
│   │   ├── main.py              # FastAPI app, CORS, startup
│   │   ├── auth.py              # /api/auth/register, /login
│   │   ├── deps.py              # JWT auth dependency
│   │   ├── schemas.py           # Pydantic request/response models
│   │   └── routes/
│   │       ├── references.py    # POST /api/references/upload
│   │       └── check.py         # POST /api/check
│   ├── core/
│   │   ├── embeddings.py        # Shared Chroma + Ollama init
│   │   ├── ingestion.py         # PDF ingestion with owner metadata
│   │   └── comparison.py        # Plagiarism comparison with filters
│   ├── db/
│   │   ├── database.py          # SQLAlchemy engine + session
│   │   └── models.py            # User model
│   ├── config.py                # Paths, JWT settings, collection name
│   ├── data/
│   │   ├── chroma_db/           # Vector database (auto-generated)
│   │   ├── source_papers/       # Legacy CLI source papers
│   │   └── uploads/             # Temp storage for uploaded PDFs
│   ├── requirements.txt
│   └── venv/
├── frontend/
│   ├── src/
│   │   ├── api/client.ts        # Axios instance with JWT
│   │   ├── components/
│   │   │   ├── layout/Navbar.tsx
│   │   │   ├── auth/ProtectedRoute.tsx
│   │   │   ├── upload/UploadZone.tsx
│   │   │   ├── upload/DatasetToggles.tsx
│   │   │   └── report/
│   │   │       ├── ReportViewer.tsx
│   │   │       ├── DocumentPane.tsx
│   │   │       ├── SourcePane.tsx
│   │   │       ├── HighlightedSentence.tsx
│   │   │       └── SummaryBanner.tsx
│   │   ├── pages/
│   │   │   ├── Login.tsx
│   │   │   ├── Dashboard.tsx
│   │   │   ├── CheckPage.tsx
│   │   │   └── AdminPanel.tsx
│   │   ├── context/AuthContext.tsx
│   │   ├── types/index.ts
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── package.json
│   └── vite.config.ts
└── README.md
```

## Prerequisites

- **Python 3.9 - 3.12** (3.11 or 3.12 recommended)
  - Python 3.14+ is NOT compatible due to library dependencies
- **Node.js 18+** and npm
- **Ollama** - For running local LLM models
  - Download from [ollama.ai](https://ollama.ai)
  - Required models: `llama3.2:3b` and `nomic-embed-text`

## Setup

### 1. Clone the Repository

```bash
git clone https://github.com/AmanurRahman101/NSU-Plaigarism-Checker.git
cd NSU-Plaigarism-Checker
```

### 2. Backend Setup

```bash
cd backend

# Create virtual environment with Python 3.11
py -3.11 -m venv venv        # Windows
python3.11 -m venv venv      # Linux/Mac

# Activate
.\venv\Scripts\Activate.ps1  # Windows PowerShell
source venv/bin/activate      # Linux/Mac

# Install dependencies
pip install -r requirements.txt
```

### 3. Install Ollama Models

```bash
ollama pull llama3.2:3b
ollama pull nomic-embed-text
ollama serve
```

### 4. Frontend Setup

```bash
cd frontend
npm install
```

## Running the Application

### Start the Backend (Terminal 1)

```bash
cd backend
.\venv\Scripts\Activate.ps1
uvicorn api.main:app --reload --port 8000
```

The API will be available at `http://localhost:8000`. Swagger docs at `http://localhost:8000/docs`.

### Start the Frontend (Terminal 2)

```bash
cd frontend
npm run dev
```

The web UI will be available at `http://localhost:5173`.

## API Endpoints

| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/api/auth/register` | POST | No | Create account (username, password, role) |
| `/api/auth/login` | POST | No | Login and receive JWT token |
| `/api/references/upload` | POST | JWT | Upload a reference PDF (admin or private) |
| `/api/check/` | POST | JWT | Upload test PDF and run plagiarism check |

## Usage

1. **Register** an account at the login page (choose admin or user role)
2. **Admin**: Go to Admin Panel to upload reference papers to the global corpus
3. **Check**: Go to Check page, upload a test PDF, select dataset toggles, and run the analysis
4. **Review**: The report shows color-coded highlights with source attribution

### Dataset Toggles

- **Admin Global Dataset** - Papers uploaded by admins, visible to everyone
- **My Private Dataset** - Papers you uploaded, visible only to you
- **Both** - Search across all accessible papers (default)

### Color Coding

| Color | Meaning | Similarity |
|---|---|---|
| Red | Direct Copy | 90%+ |
| Orange | High Similarity | 70-89% |
| Yellow | Moderate Similarity | 50-69% |
| Blue | Low Similarity | 30-49% |

## Architecture

### Multi-Tenant ChromaDB

All documents are stored in a single ChromaDB collection (`nsu_plagiarism_corpus`). Each chunk carries an `owner` metadata tag:

- Admin papers: `{"owner": "admin"}`
- User papers: `{"owner": "user_<id>"}`

The backend constructs metadata filters based on the frontend toggles to scope searches appropriately.

### Authentication

- SQLite database stores users with bcrypt-hashed passwords
- JWT tokens are issued on login/register (24h expiry)
- Every API request includes the token in the `Authorization: Bearer` header

## Troubleshooting

### Python Version Error
Use Python 3.11 or 3.12. Python 3.14+ is not compatible with Pydantic V1.

### Ollama Connection Error
Make sure Ollama is running: `ollama serve`

### Slow Analysis
The AI explanation phase uses the LLM for each page's top match. Large PDFs may take several minutes.

## Contributors

- Amanur Rahman
- Ahnaf Abid

---

**Made with care by the NSU Team** | [Report Issues](https://github.com/AmanurRahman101/NSU-Plaigarism-Checker/issues)
