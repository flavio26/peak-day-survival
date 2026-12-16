@echo off
cd /d "%~dp0web"
start "" http://localhost:8798/index.html
python -m http.server 8798
