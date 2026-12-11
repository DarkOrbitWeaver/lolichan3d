@echo off
setlocal
cd /d "%~dp0"
if exist ".tools\node-v22.16.0-win-x64\node.exe" set "PATH=%CD%\.tools\node-v22.16.0-win-x64;%PATH%"
call npm ci || goto fail
call npm audit || goto fail
call npm test || goto fail
call npm run build || goto fail
echo Web build: dist\
echo For Android, run BuildAndroid.cmd after configuring its SDK.
pause
exit /b 0
:fail
echo Build failed.
pause
exit /b 1
