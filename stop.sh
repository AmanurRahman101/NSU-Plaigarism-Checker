#!/usr/bin/env bash
# NSU Plagiarism Checker - Linux stop script (equivalent of stop.bat).
# Stops the backend (:8000) and frontend (:5173). Does NOT stop Ollama.
#
# Usage:
#   ./stop.sh

set -uo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RUN_DIR="$ROOT/.run"

echo "============================================"
echo "  NSU Plagiarism Checker - Stopping..."
echo "============================================"
echo

# Kill a process and all of its children (uvicorn --reload / npm spawn children).
kill_tree() {
  local pid="$1"
  [[ -n "$pid" ]] || return 0
  kill -0 "$pid" 2>/dev/null || return 0
  local child
  for child in $(pgrep -P "$pid" 2>/dev/null); do
    kill_tree "$child"
  done
  kill "$pid" 2>/dev/null || true
  sleep 0.3
  kill -9 "$pid" 2>/dev/null || true
}

stop_pidfile() {
  local label="$1" pidfile="$2"
  [[ -f "$pidfile" ]] || return 0
  local pid
  pid="$(tr -dc '0-9' <"$pidfile" 2>/dev/null)"
  rm -f "$pidfile"
  [[ -n "$pid" ]] || return 0
  if kill -0 "$pid" 2>/dev/null; then
    kill_tree "$pid"
    echo "      $label stopped (PID $pid)."
  fi
}

stop_pattern() {
  local pattern="$1"
  command -v pgrep >/dev/null 2>&1 || return 0
  local pid
  for pid in $(pgrep -f "$pattern" 2>/dev/null); do
    kill_tree "$pid"
  done
}

stop_port() {
  local port="$1" label="$2"
  command -v lsof >/dev/null 2>&1 || { command -v fuser >/dev/null 2>&1 && fuser -k "${port}/tcp" >/dev/null 2>&1; return 0; }
  local pid
  for pid in $(lsof -tiTCP:"$port" -sTCP:LISTEN 2>/dev/null); do
    kill_tree "$pid"
  done
}

echo "[1/2] Stopping Backend..."
stop_pidfile "Backend" "$RUN_DIR/backend.pid"
stop_pattern "uvicorn api.main:app"
stop_port 8000 "Backend"
echo "      Backend port 8000 cleared."

echo "[2/2] Stopping Frontend..."
stop_pidfile "Frontend" "$RUN_DIR/frontend.pid"
stop_pattern "$ROOT/frontend/node_modules/.bin/vite"
stop_port 5173 "Frontend"
echo "      Frontend port 5173 cleared."

echo
echo "============================================"
echo "  All app servers stopped."
echo "  NOTE: Ollama is not stopped by this script."
echo "============================================"
echo
read -rp "Press Enter to close this window... " _ </dev/tty 2>/dev/null || true
exit 0
