# Project-local Android build; the installed toolchain and caches are deliberately retained.
[CmdletBinding()]
param([switch]$Install,[switch]$SkipWeb,[switch]$Release)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
$portable = Join-Path $root '.tools\android-build'
$mapped = $null
$createdMapping = $false
Push-Location $root
try {
    if (Test-Path -LiteralPath $portable) {
        # The Android toolchain contains deeply nested paths. Reuse an existing
        # exact mapping, or create a short-lived drive mapping for this build.
        foreach ($line in (& subst.exe)) {
            if ($line -match '^([A-Z]):\\:\s*=>\s*(.+)$' -and $Matches[2].TrimEnd('\') -eq $root.TrimEnd('\')) {
                $mapped = $Matches[1] + ':'
                break
            }
        }
        if (!$mapped) {
            foreach ($letter in 'L','M','N','P','Q','R','S','T','U','V','W','X','Y','Z') {
                $candidate = "${letter}:"
                if (!(Test-Path "$candidate\")) {
                    & subst.exe $candidate $root
                    if ($LASTEXITCODE -eq 0) { $mapped=$candidate; $createdMapping=$true; break }
                }
            }
        }
        if (!$mapped) { throw 'No free drive letter for the portable Android build.' }
        Set-Location "$mapped\"
        $portable = Join-Path (Get-Location).Path '.tools\android-build'
        $jdk = Get-ChildItem -LiteralPath $portable -Directory -Filter 'jdk-*' | Sort-Object Name -Descending | Select-Object -First 1
        if (!$jdk) { throw 'Portable JDK is missing.' }
        $env:JAVA_HOME = $jdk.FullName
        $env:ANDROID_HOME = Join-Path $portable 'sdk'
        $env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
        $env:ANDROID_USER_HOME = Join-Path $portable 'android-user'
        $env:GRADLE_USER_HOME = Join-Path $portable 'gradle-cache'
        $env:TEMP = Join-Path $portable 'tmp'
        $env:TMP = $env:TEMP
        New-Item -ItemType Directory -Force $env:TEMP,$env:ANDROID_USER_HOME | Out-Null
        $gradle = Join-Path $portable 'gradle-8.9\bin\gradle.bat'
        $env:PATH = "$env:JAVA_HOME\bin;$env:PATH"
    } else {
        $gradle = (Get-Command gradle -ErrorAction Stop).Source
        if (!$env:ANDROID_HOME) { $env:ANDROID_HOME=$env:ANDROID_SDK_ROOT }
    }
    $node = Join-Path (Get-Location).Path '.tools\node-v22.16.0-win-x64'
    if (Test-Path "$node\node.exe") { $env:PATH="$node;$env:PATH" }
    if (!$SkipWeb) {
        if (!(Test-Path 'node_modules')) { & npm.cmd ci; if($LASTEXITCODE -ne 0){throw 'npm ci failed'} }
        & npm.cmd run build
        if ($LASTEXITCODE -ne 0) { throw 'Web build failed.' }
    }
    if (!(Test-Path 'dist/index.html')) { throw 'Missing compiled web assets.' }
    if ($Release -and !(Test-Path '.tools/android-signing/debug.keystore')) { throw 'Existing local signing key required for compatible release.' }
    $task=if($Release){':app:assembleRelease'}else{':app:assembleDebug'}
    & $gradle -p android $task --no-daemon --max-workers=2 --console=plain
    if ($LASTEXITCODE -ne 0) { throw 'Android build failed.' }
    $apk=if($Release){'android/app/build/outputs/apk/release/app-release.apk'}else{'android/app/build/outputs/apk/debug/app-debug.apk'}
    $signer=Join-Path $env:ANDROID_HOME 'build-tools\35.0.0\apksigner.bat'
    & $signer verify --verbose $apk
    if ($LASTEXITCODE -ne 0) { throw 'APK signature verification failed.' }
    $version=(Get-Content package.json -Raw | ConvertFrom-Json).version
    New-Item -ItemType Directory -Force release | Out-Null
    $output=if($Release){"release/Lolichan3D-$version.apk"}else{"release/Lolichan3D-$version-debug.apk"}
    Copy-Item -LiteralPath $apk -Destination $output -Force
    $file=Get-Item -LiteralPath $output
    Write-Output "APK: $($file.FullName)"
    Write-Output "Size: $($file.Length) bytes"
    Write-Output "SHA256: $((Get-FileHash $output -Algorithm SHA256).Hash)"
    if ($Install) {
        $adb=Join-Path $env:ANDROID_HOME 'platform-tools\adb.exe'
        $devices=@(& $adb devices | Select-String '\tdevice$')
        if ($devices.Count -ne 1) { throw 'Connect exactly one authorized Android device.' }
        & $adb install -r $output
        if ($LASTEXITCODE -ne 0) { throw 'ADB install failed.' }
        & $adb shell am start -W -n com.darkorbitweaver.lolichan3d/.MainActivity
        if ($LASTEXITCODE -ne 0) { throw 'Android launch failed.' }
    }
} finally {
    Pop-Location
    if ($createdMapping -and $mapped) { & subst.exe $mapped /D }
}
