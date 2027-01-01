#!/usr/bin/env bash
#
# NSU Plagiarism Checker - Ubuntu/Linux stop script
#
# Stops the frontend, backend, and Cloudflare tunnel started by ./start.sh.
# Ollama is only stopped if start.sh started it (tracked via .run/ollama.pid);
# a systemd-managed Ollama is left untouched.
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"
RUN_DIR="$SCRIPT_DIR/.run"

c_reset="\033[0m"; c_bold="\033[1m"; c_green="\033[32m"; c_yellow="\033[33m"; c_cyan="\033[36m"
info()  { echo -e "${c_cyan}[*]${c_reset} $*"; }
ok()    { echo -e "${c_green}[ok]${c_reset} $*"; }
warn()  { echo -e "${c_yellow}[!]${c_reset} $*"; }

# Keep the window open when launched by double-click / file manager so the
# output stays visible. Only pauses on an interactive terminal.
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
echo -e "${c_bold}  NSU Plagiarism Checker - Stopping...${c_reset}"
echo -e "${c_bold}============================================${c_reset}"

# --- Stop a process recorded in a PID file (graceful, then forced) ----------
stop_pidfile() {
  local name="$1" pidfile="$2"
  if [ ! -f "$pidfile" ]; then
    return 1
  fi
  local pid
  pid="$(cat "$pidfile" 2>/dev/null || true)"
  if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then
    info "Stopping $name (pid $pid) ..."
    # Kill the whole process group so child workers (uvicorn, vite, esbuild) die too.
    kill -TERM "-$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null || true
    for _ in $(seq 1 20); do kill -0 "$pid" 2>/dev/null || break; sleep 0.25; done
    if kill -0 "$pid" 2>/dev/null; then
      warn "$name did not exit gracefully; forcing."
      kill -KILL "-$pid" 2>/dev/null || kill -KILL "$pid" 2>/dev/null || true
    fi
    ok "$name stopped."
  fi
  rm -f "$pidfile"
  return 0
}

# --- Fallback: kill whatever is listening on a TCP port ---------------------
stop_port() {
  local name="$1" port="$2" pids=""
  if command -v lsof >/dev/null 2>&1; then
    pids="$(lsof -ti tcp:"$port" -sTCP:LISTEN 2>/dev/null || true)"
  elif command -v fuser >/dev/null 2>&1; then
    pids="$(fuser "$port"/tcp 2>/dev/null || true)"
  fi
  if [ -n "$pids" ]; then
    warn "Found stray $name process on port $port; stopping."
    kill -TERM $pids 2>/dev/null || true
    sleep 1
    kill -KILL $pids 2>/dev/null || true
    ok "$name (port $port) cleared."
  fi
}

# --- Frontend ---------------------------------------------------------------
stop_pidfile "Frontend (vite)" "$RUN_DIR/frontend.pid" || true
stop_port "Frontend" 5173

# --- Backend ----------------------------------------------------------------
stop_pidfile "Backend (uvicorn)" "$RUN_DIR/backend.pid" || true
stop_port "Backend" 8000

# --- Cloudflare tunnel ------------------------------------------------------
if ! stop_pidfile "Cloudflare tunnel" "$RUN_DIR/cloudflared.pid"; then
  if pgrep -x cloudflared >/dev/null 2>&1; then
    warn "PID file missing; stopping cloudflared by name."
    pkill -TERM -x cloudflared 2>/dev/null || true
    sleep 1
    pkill -KILL -x cloudflared 2>/dev/null || true
    ok "Cloudflare tunnel stopped."
  fi
fi

# --- Ollama (only if we started it) -----------------------------------------
if [ -f "$RUN_DIR/ollama.pid" ]; then
  stop_pidfile "Ollama" "$RUN_DIR/ollama.pid" || true
else
  warn "Ollama was not started by start.sh; leaving it running."
fi

echo -e "${c_bold}============================================${c_reset}"
echo -e "${c_bold}  All managed services stopped.${c_reset}"
echo -e "${c_bold}============================================${c_reset}"
