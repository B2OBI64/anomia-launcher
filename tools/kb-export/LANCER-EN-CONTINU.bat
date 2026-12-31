@echo off
cd /d "%~dp0"
if not exist node_modules call npm install --omit=dev
node kb-export-pc.js --loop
pause
