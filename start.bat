@echo off
title NSU Plagiarism Checker - Launcher
echo ============================================
echo   NSU Plagiarism Checker - Starting...
echo ============================================
echo.

:: Start Backend
echo [1/2] Starting Backend (FastAPI on port 8000)...
cd /d "%~dp0backend"
start "NSU-Backend" cmd /k ".\venv\Scripts\activate.bat && uvicorn api.main:app --reload --host 0.0.0.0 --port 8000"

:: Start Frontend
echo [2/2] Starting Frontend (Vite on port 5173)...
cd /d "%~dp0frontend"
start "NSU-Frontend" cmd /k "npm run dev"

echo.
echo ============================================
echo   Both servers are starting in new windows.
echo   Backend  : http://0.0.0.0:8000
echo   Frontend : http://0.0.0.0:5173
echo   LAN users connect via your IP on port 5173
echo ============================================
echo.
echo You can close this window.
pause
