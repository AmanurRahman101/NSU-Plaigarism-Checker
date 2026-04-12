@echo off
title NSU Plagiarism Checker - Launcher
echo ============================================
echo   NSU Plagiarism Checker - Starting...
echo ============================================
echo.
echo NOTE: Make sure "ollama serve" is already
echo       running in a separate terminal.
echo.

if not exist "%~dp0backend\venv\Scripts\activate.bat" (
echo [ERROR] Backend virtual environment not found.
echo Run this first:
echo   cd backend
echo   py -3.11 -m venv venv
echo   .\venv\Scripts\Activate.ps1
echo   pip install -r requirements.txt
echo.
pause
exit /b 1
)

if not exist "%~dp0frontend\node_modules" (
echo [ERROR] Frontend dependencies are missing.
echo Run this first:
echo   cd frontend
echo   npm ci
echo.
pause
exit /b 1
)

if not exist "%~dp0frontend\node_modules\.bin\vite.cmd" (
echo [ERROR] Frontend dependencies are incomplete: Vite is missing.
echo This usually happens after switching branches or installing with --omit=dev.
echo Run this first:
echo   cd frontend
echo   npm ci
echo.
pause
exit /b 1
)

:: Start Backend
echo [1/2] Starting Backend (FastAPI on port 8000)...
start "NSU-Backend" /D "%~dp0backend" cmd /k "call venv\Scripts\activate.bat && uvicorn api.main:app --reload --host 127.0.0.1 --port 8000"

:: Start Frontend
echo [2/2] Starting Frontend (Vite on port 5173)...
start "NSU-Frontend" /D "%~dp0frontend" cmd /k "npm run dev"

echo.
echo ============================================
echo   Both servers are starting in new windows.
echo   Backend API : http://127.0.0.1:8000
echo   Backend docs: http://127.0.0.1:8000/docs
echo   Frontend    : http://localhost:5173
echo ============================================
echo.
echo You can close this window.
pause
