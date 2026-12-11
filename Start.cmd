@echo off
setlocal
cd /d "%~dp0"
if exist ".tools\node-v22.16.0-win-x64\node.exe" set "PATH=%CD%\.tools\node-v22.16.0-win-x64;%PATH%"
where node >nul 2>nul || (echo Install Node.js 22.12 or newer.& pause & exit /b 1)
if not exist node_modules call npm ci
if errorlevel 1 (pause & exit /b 1)
call npm run dev -- --port 5173 --strictPort --open
pause
