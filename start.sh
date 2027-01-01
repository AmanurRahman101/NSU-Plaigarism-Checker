#!/usr/bin/env bash
#
# NSU Plagiarism Checker - Ubuntu/Linux launcher
#
# Starts the full stack as background processes:
#   1. Ollama        (only if it is not already running)
#   2. Backend       FastAPI / uvicorn  on 127.0.0.1:8000
#   3. Frontend      Vite               on 0.0.0.0:5173
#   4. Cloudflare    named tunnel -> https://nsu-plagiarism-checker.me
#
# PID files and logs are written to ./.run/. Use ./stop.sh to stop everything.
#
# Environment overrides:
#   CF_TUNNEL_NAME   Cloudflare tunnel name (default: nsu-tunnel)
#
set -euo pipefail

# --- Resolve project root (works regardless of where the script is invoked) ---
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

RUN_DIR="$SCRIPT_DIR/.run"
CF_TUNNEL_NAME="${CF_TUNNEL_NAME:-nsu-tunnel}"
OLLAMA_HOST_URL="http://127.0.0.1:11434"

# --- Pretty output helpers ---
c_reset="\033[0m"; c_bold="\033[1m"; c_green="\033[32m"; c_yellow="\033[33m"; c_red="\033[31m"; c_cyan="\033[36m"
info()  { echo -e "${c_cyan}[*]${c_reset} $*"; }
ok()    { echo -e "${c_green}[ok]${c_reset} $*"; }
warn()  { echo -e "${c_yellow}[!]${c_reset} $*"; }
err()   { echo -e "${c_red}[ERROR]${c_reset} $*" >&2; }

# When launched by double-click / file manager ("Run in Terminal"), the window
# closes the instant this script finishes. Keep it open so the user can read the
# output (whether it succeeded or exited on an error). Only pauses when attached
# to an interactive terminal, so piped/CI usage is unaffected.
pause_on_exit() {
  local code=$?
  trap - EXIT
  if [ -t 0 ] && [ -t 1 ]; then
    echo
    read -rp "Press Enter to close this window..." _ || true
  fi
  exit "$code"
}
trap pause_on_exit EXIT

echo -e "${c_bold}============================================${c_reset}"
echo -e "${c_bold}  NSU Plagiarism Checker - Starting...${c_reset}"
echo -e "${c_bold}============================================${c_reset}"

# --- Preflight checks -------------------------------------------------------
if [ ! -f "$SCRIPT_DIR/backend/venv/bin/activate" ]; then
  err "Backend virtual environment not found."
  echo "Run this first:"
  echo "  cd backend"
  echo "  python3 -m venv venv"
  echo "  source venv/bin/activate"
  echo "  pip install -r requirements.txt"
  exit 1
fi

if [ ! -d "$SCRIPT_DIR/frontend/node_modules" ]; then
  err "Frontend dependencies are missing."
  echo "Run this first:"
  echo "  cd frontend"
  echo "  npm ci"
  exit 1
fi

if [ ! -x "$SCRIPT_DIR/frontend/node_modules/.bin/vite" ]; then
  err "Frontend dependencies are incomplete: Vite is missing."
  echo "This usually happens after switching branches or installing with --omit=dev."
  echo "Run this first:"
  echo "  cd frontend"
  echo "  npm ci"
  exit 1
fi

if ! command -v cloudflared >/dev/null 2>&1; then
  err "cloudflared is not installed. See SETUP-UBUNTU.md (Phase 1)."
  exit 1
fi

mkdir -p "$RUN_DIR"

# --- Helper: is a recorded PID still alive? ---------------------------------
is_running() {
  local pidfile="$1"
  [ -f "$pidfile" ] || return 1
  local pid
  pid="$(cat "$pidfile" 2>/dev/null || true)"
  [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null
}

start_service() {
  # start_service <name> <pidfile> <logfile> <command...>
  local name="$1" pidfile="$2" logfile="$3"; shift 3
  if is_running "$pidfile"; then
    warn "$name already running (pid $(cat "$pidfile")). Skipping. Run ./stop.sh first to restart."
    return 0
  fi
  info "Starting $name ..."
  # setsid makes the child a process-group leader so stop.sh can kill the
  # whole group (npm -> node, venv -> uvicorn) in one shot.
  setsid nohup "$@" >"$logfile" 2>&1 &
  echo $! >"$pidfile"
  ok "$name started (pid $(cat "$pidfile")) -> ${logfile#$SCRIPT_DIR/}"
}

# --- 1) Ollama (only if not already up) -------------------------------------
ollama_up() {
  curl -fsS "$OLLAMA_HOST_URL/api/tags" >/dev/null 2>&1 || pgrep -x ollama >/dev/null 2>&1
}

if ollama_up; then
  ok "Ollama is already running. Leaving it as-is."
  # Make sure stop.sh does not touch an Ollama it did not start.
  rm -f "$RUN_DIR/ollama.pid"
else
  if command -v ollama >/dev/null 2>&1; then
    start_service "Ollama" "$RUN_DIR/ollama.pid" "$RUN_DIR/ollama.log" ollama serve
    # Give Ollama a moment to bind its port before the backend needs it.
    for _ in $(seq 1 20); do ollama_up && break; sleep 0.5; done
  else
    warn "Ollama binary not found; skipping. Plagiarism checks will fail without it."
  fi
fi

# --- 2) Backend (FastAPI / uvicorn) -----------------------------------------
start_service "Backend (uvicorn :8000)" \
  "$RUN_DIR/backend.pid" "$RUN_DIR/backend.log" \
  bash -c 'cd "'"$SCRIPT_DIR"'/backend" && source venv/bin/activate && exec uvicorn api.main:app --host 127.0.0.1 --port 8000'

# --- 3) Frontend (Vite) -----------------------------------------------------
start_service "Frontend (vite :5173)" \
  "$RUN_DIR/frontend.pid" "$RUN_DIR/frontend.log" \
  bash -c 'cd "'"$SCRIPT_DIR"'/frontend" && exec npm run dev'

# --- 4) Cloudflare tunnel ---------------------------------------------------
start_service "Cloudflare tunnel ($CF_TUNNEL_NAME)" \
  "$RUN_DIR/cloudflared.pid" "$RUN_DIR/cloudflared.log" \
  cloudflared tunnel run "$CF_TUNNEL_NAME"

# --- Brief readiness wait ---------------------------------------------------
info "Waiting for services to come up ..."
for _ in $(seq 1 20); do
  curl -fsS "http://127.0.0.1:8000/api/health" >/dev/null 2>&1 && break
  sleep 0.5
done
if curl -fsS "http://127.0.0.1:8000/api/health" >/dev/null 2>&1; then
  ok "Backend health check passed."
else
  warn "Backend health check did not pass yet. Check .run/backend.log"
fi

echo -e "${c_bold}============================================${c_reset}"
echo -e "${c_bold}  All services launched.${c_reset}"
echo -e "  Backend API : http://127.0.0.1:8000"
echo -e "  Backend docs: http://127.0.0.1:8000/docs"
echo -e "  Frontend    : http://localhost:5173"
echo -e "  Public URL  : https://nsu-plagiarism-checker.me"
echo -e ""
echo -e "  Logs        : ${RUN_DIR#$SCRIPT_DIR/}/*.log"
echo -e "  Stop all    : ./stop.sh"
echo -e "${c_bold}============================================${c_reset}"
