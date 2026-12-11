@echo off
setlocal
cd /d "%~dp0"
if exist ".tools\node-v22.16.0-win-x64\node.exe" set "PATH=%CD%\.tools\node-v22.16.0-win-x64;%PATH%"
call npm ci || goto fail
call npm test || goto fail
call npm run build || goto fail
echo Web build: dist\
where gradle >nul 2>nul || (echo Android build requires JDK 17, Android SDK 35 and Gradle 8.9.& pause & exit /b 0)
call gradle -p android :app:assembleDebug --no-daemon || goto fail
echo Debug APK: android\app\build\outputs\apk\debug\app-debug.apk
pause
exit /b 0
:fail
echo Build failed.
pause
exit /b 1
