@echo off
REM ==============================================================
REM  IZZ store: open the new website on this computer
REM  Double-click this file.
REM
REM  It starts two windows and opens the store in your browser:
REM    "IZZ AI service"  Python (FastAPI) assistant, port 8000
REM    "IZZ store"       the website (Next.js), port 3000
REM  Close those two windows to stop everything.
REM  First run installs what's needed (a few minutes, once).
REM ==============================================================

setlocal
cd /d "%~dp0site"


REM --------------------------------------------------------------
REM  Tools this needs: Node.js and Python
REM --------------------------------------------------------------
where npm >nul 2>nul || (echo Node.js is required. Install it from https://nodejs.org and try again. & pause & exit /b 1)
where python >nul 2>nul || (echo Python is required. Install it from https://python.org and try again. & pause & exit /b 1)


REM --------------------------------------------------------------
REM  Keys: site\.env.local must exist and hold the Supabase keys
REM --------------------------------------------------------------
if not exist ".env.local" copy ".env.example" ".env.local" >nul
findstr /r /c:"^NEXT_PUBLIC_SUPABASE_URL=https://[a-z0-9]*\.supabase\.co" ".env.local" >nul
if errorlevel 1 (
    echo.
    echo The store needs your Supabase keys first.
    echo Notepad is opening site\.env.local: fill in the Supabase lines, save, close it,
    echo then double-click open-store.bat again. SETUP.md explains where to find each key.
    echo.
    start "" notepad ".env.local"
    pause
    exit /b 1
)


REM --------------------------------------------------------------
REM  First run only: website packages and the Python environment
REM --------------------------------------------------------------
if not exist "node_modules" (
    echo Installing website packages...
    call npm install || (echo Installing packages failed. & pause & exit /b 1)
)
if not exist "ai\.venv\Scripts\python.exe" (
    echo Setting up the Python AI service...
    python -m venv ai\.venv || (echo Creating the Python environment failed. & pause & exit /b 1)
    ai\.venv\Scripts\python -m pip install --quiet -r ai\requirements.txt -r scripts\requirements.txt || (echo Installing Python libraries failed. & pause & exit /b 1)
)


REM --------------------------------------------------------------
REM  Start the AI service, then the store, then open the browser
REM --------------------------------------------------------------
start "IZZ AI service" /d "%CD%\ai" cmd /k .venv\Scripts\python -m uvicorn app:app --host 127.0.0.1 --port 8000
start "IZZ store" cmd /k npm run dev

echo Starting the store...
timeout /t 8 /nobreak >nul
start "" "http://localhost:3000"
exit /b 0
