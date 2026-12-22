@echo off
cd /d "%~dp0"
start "" /b node offline.mjs
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:4178/"
echo Keep this window open during installation.
pause
