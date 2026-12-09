# Signs the Capacitor app's release APK (phone test) and AAB (Play Store) with the upload key.
# make-cap.mjs copies this to C:\Users\leejj\bbtools\cap\sign.ps1. Run it in a terminal:
#   powershell -ExecutionPolicy Bypass -File 'C:\Users\leejj\bbtools\cap\sign.ps1'
# You type the key password when asked (3 times); it is never written to a file.
$ErrorActionPreference = 'Stop'
$env:JAVA_HOME = 'C:\Users\leejj\bbtools\jdk-21.0.13.1+2'
$env:Path = "$env:JAVA_HOME\bin;$env:Path"
$bt = 'C:\Users\leejj\bbtools\android-sdk\build-tools\36.1.0'
Set-Location $PSScriptRoot
$ver = [regex]::Match((Get-Content android/app/build.gradle -Raw), 'versionName "([^"]+)"').Groups[1].Value

$keySrc = Join-Path ([Environment]::GetFolderPath('Desktop')) 'claude\mybowling\android\bestbowling-upload.jks'
Copy-Item $keySrc .\bestbowling-upload.jks -Force

New-Item -ItemType Directory -Force .\out | Out-Null
& "$bt\zipalign.exe" -f -p 4 android\app\build\outputs\apk\release\app-release-unsigned.apk out\aligned.apk
if ($LASTEXITCODE -ne 0) { throw 'zipalign failed' }

Write-Host ''
Write-Host '[1/3] APK signing - type your key password' -ForegroundColor Yellow
& "$bt\apksigner.bat" sign --ks bestbowling-upload.jks --ks-key-alias bestbowling --out out\BestBowling-$ver.apk out\aligned.apk
if ($LASTEXITCODE -ne 0) { throw 'apksigner failed' }
Remove-Item out\aligned.apk, out\BestBowling-$ver.apk.idsig -ErrorAction SilentlyContinue

Write-Host ''
Write-Host '[2/3] AAB signing - type your key password' -ForegroundColor Yellow
Copy-Item android\app\build\outputs\bundle\release\app-release.aab out\BestBowling-$ver.aab -Force
jarsigner -keystore bestbowling-upload.jks -sigalg SHA256withRSA -digestalg SHA-256 out\BestBowling-$ver.aab bestbowling
if ($LASTEXITCODE -ne 0) { throw 'jarsigner failed' }

Write-Host ''
Write-Host '[3/3] Key fingerprint - type your key password' -ForegroundColor Yellow
keytool -list -v -keystore bestbowling-upload.jks -alias bestbowling | Select-String 'SHA256:' | Out-File -Encoding ascii out\fingerprint.txt

$dest = Join-Path ([Environment]::GetFolderPath('Desktop')) 'claude\mybowling\android\out'
New-Item -ItemType Directory -Force $dest | Out-Null
Copy-Item out\* $dest -Force
Remove-Item .\bestbowling-upload.jks
Write-Host ''
Write-Host "Done. Files copied to $dest" -ForegroundColor Green
