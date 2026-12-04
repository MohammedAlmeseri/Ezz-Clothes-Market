@echo off
REM ==============================================================
REM  IZZ local launcher
REM  Double-click this file to run the project on this computer.
REM
REM  - The store (site\) is not built yet: serves the project
REM    folder and opens the identity boards and the copy of the
REM    current shop.
REM  - Once site\ exists: installs packages on first run, starts
REM    the Next.js dev server and opens the store in the browser.
REM ==============================================================

setlocal
REM Run from the folder this file is in, whatever the current folder is.
cd /d "%~dp0"


REM --------------------------------------------------------------
REM  Store mode: site\ exists
REM --------------------------------------------------------------
if not exist "site\package.json" goto preview

REM The store and its Python AI service start from one place: open-store.bat.
call "%~dp0open-store.bat"
exit /b %errorlevel%


REM --------------------------------------------------------------
REM  Preview mode: no store yet
REM --------------------------------------------------------------
:preview

where python >nul 2>nul
if errorlevel 1 (
    echo Python is required to preview the design boards. Install it from https://python.org and try again.
    pause
    exit /b 1
)

REM Two local-only file servers; close their windows to stop them.
REM Ports 5180-5181 keep clear of the preview servers used while designing.
REM The shop copy gets its own server because its links start at "/".
start "IZZ identity boards" python -I -m http.server 5180 --bind 127.0.0.1
start "IZZ current shop copy" python -I -m http.server 5181 --bind 127.0.0.1 --directory izz-original

timeout /t 2 /nobreak >nul
start "" "http://localhost:5180/identity/presence.html#c2"
start "" "http://localhost:5181/"
exit /b 0
