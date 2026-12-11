@echo off
setlocal
cd /d "%~dp0"
if exist ".tools\node-v22.16.0-win-x64\node.exe" set "PATH=%CD%\.tools\node-v22.16.0-win-x64;%PATH%"
where java >nul 2>nul || goto missing
where gradle >nul 2>nul || goto missing
if not defined ANDROID_HOME if not defined ANDROID_SDK_ROOT if not exist android\local.properties goto missing
if not exist node_modules call npm ci
if errorlevel 1 goto fail
call npm run build || goto fail
call gradle -p android :app:assembleDebug --no-daemon || goto fail
if not exist release mkdir release
copy /y "android\app\build\outputs\apk\debug\app-debug.apk" "release\Lolichan3D-debug.apk" >nul || goto fail
echo Debug APK: release\Lolichan3D-debug.apk
pause
exit /b 0
:missing
echo Configure JDK 17, Gradle 8.9, Android SDK 35 and build-tools 35.0.0 first.
:fail
echo Android APK not built.
pause
exit /b 1
