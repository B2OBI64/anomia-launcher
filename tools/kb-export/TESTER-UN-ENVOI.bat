@echo off
cd /d "%~dp0"
if not exist node_modules (
  echo Installation des composants, patiente...
  call npm install --omit=dev
)
echo.
echo === TEST : un seul envoi ===
node kb-export-pc.js
echo.
pause
