@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\BuildAndroid.ps1"
set "RESULT=%ERRORLEVEL%"
if not "%RESULT%"=="0" echo Android build failed.
pause
exit /b %RESULT%
