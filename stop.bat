@echo off
title NSU Plagiarism Checker - Stopping
echo ============================================
echo   NSU Plagiarism Checker - Stopping...
echo ============================================
echo.

:: Kill uvicorn (backend)
echo [1/2] Stopping Backend (uvicorn)...
taskkill /FI "WINDOWTITLE eq NSU-Backend*" /F >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :8000 ^| findstr LISTENING') do (
    taskkill /PID %%a /F >nul 2>&1
)
echo       Backend stopped.

:: Kill node/vite (frontend)
echo [2/2] Stopping Frontend (vite)...
taskkill /FI "WINDOWTITLE eq NSU-Frontend*" /F >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :5173 ^| findstr LISTENING') do (
    taskkill /PID %%a /F >nul 2>&1
)
echo       Frontend stopped.

echo.
echo ============================================
echo   All servers stopped.
echo   NOTE: "ollama serve" is not stopped by
echo         this script. Close it manually if
echo         needed.
echo ============================================
echo.
pause
