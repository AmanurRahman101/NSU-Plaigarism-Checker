#!/usr/bin/env bash
# NSU Plagiarism Checker - Linux launcher (equivalent of start.bat).
# Starts the backend (FastAPI :8000) and frontend (Vite :5173).
# Ollama must already be running separately.
#
# Usage:
#   ./start.sh

set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RUN_DIR="$ROOT/.run"
mkdir -p "$RUN_DIR"

echo "============================================"
echo "  NSU Plagiarism Checker - Starting..."
echo "============================================"
echo
echo "NOTE: Make sure Ollama is already running."
echo

# --- Checks ---------------------------------------------------------------
if [[ ! -f "$ROOT/backend/venv/bin/activate" ]]; then
  echo "[ERROR] Backend virtual environment not found."
  echo "Run this first:"
  echo "  cd backend"
  echo "  python3.12 -m venv venv     # 3.11/3.12 only (3.14 breaks ChromaDB)"
  echo "  source venv/bin/activate"
  echo "  pip install -r requirements.txt"
  read -rp "Press Enter to close... " _ </dev/tty 2>/dev/null || true
  exit 1
fi

if [[ ! -x "$ROOT/frontend/node_modules/.bin/vite" ]]; then
  echo "[ERROR] Frontend dependencies are missing."
  echo "Run this first:"
  echo "  cd frontend"
  echo "  npm ci"
  read -rp "Press Enter to close... " _ </dev/tty 2>/dev/null || true
  exit 1
fi

port_in_use() {
  local port="$1"
  if command -v ss >/dev/null 2>&1; then
    ss -ltn "( sport = :$port )" 2>/dev/null | grep -q LISTEN
  elif command -v lsof >/dev/null 2>&1; then
    lsof -iTCP:"$port" -sTCP:LISTEN -t >/dev/null 2>&1
  else
    return 1
  fi
}

if port_in_use 8000; then
  echo "[ERROR] Port 8000 is already in use. Run ./stop.sh first."
  read -rp "Press Enter to close... " _ </dev/tty 2>/dev/null || true
  exit 1
fi
if port_in_use 5173; then
  echo "[ERROR] Port 5173 is already in use. Run ./stop.sh first."
  read -rp "Press Enter to close... " _ </dev/tty 2>/dev/null || true
  exit 1
fi

if command -v curl >/dev/null 2>&1 && ! curl -sf http://127.0.0.1:11434/api/tags >/dev/null 2>&1; then
  echo "[WARN] Ollama not detected on http://127.0.0.1:11434."
  echo "       Plagiarism checks will fail until 'ollama serve' is running."
  echo
fi

# --- Start servers in the background -------------------------------------
run_bg() {
  if command -v setsid >/dev/null 2>&1; then
    setsid bash -c "$1" >>"$2" 2>&1 &
  else
    bash -c "$1" >>"$2" 2>&1 &
  fi
  echo $!
}

echo "[1/2] Starting Backend (FastAPI on port 8000)..."
run_bg "cd \"$ROOT/backend\" && source venv/bin/activate && exec uvicorn api.main:app --reload --host 127.0.0.1 --port 8000" \
  "$RUN_DIR/backend.log" >"$RUN_DIR/backend.pid"

echo "[2/2] Starting Frontend (Vite on port 5173)..."
run_bg "cd \"$ROOT/frontend\" && exec npm run dev" \
  "$RUN_DIR/frontend.log" >"$RUN_DIR/frontend.pid"

sleep 2

echo
echo "============================================"
echo "  Servers are starting in the background."
echo "  Frontend    : http://localhost:5173"
echo "  Backend API : http://127.0.0.1:8000"
echo "  Backend docs: http://127.0.0.1:8000/docs"
echo "  Logs        : $RUN_DIR/backend.log , $RUN_DIR/frontend.log"
echo "  Stop        : ./stop.sh"
echo "============================================"
echo
read -rp "Press Enter to close this window... " _ </dev/tty 2>/dev/null || true
