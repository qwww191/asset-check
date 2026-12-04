# บิลด์ไฟล์ APK แบบ Release บน Windows (PowerShell)
#   1) ตรวจ Node, JDK 17 และ Android SDK (ANDROID_HOME)
#   2) npx expo prebuild --platform android
#   3) gradlew.bat assembleRelease
#   4) ก๊อปปี้ app-release.apk ออกมาเป็น app-expense.apk ที่โฟลเดอร์นอกสุดของโปรเจกต์
# วิธีใช้:  powershell -ExecutionPolicy Bypass -File scripts\build-apk.ps1
$ErrorActionPreference = 'Stop'

$ProjectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $ProjectRoot
# มือถือ Android จริงใช้ arm ทั้งหมด จึงตัด x86 (อีมูเลเตอร์) ออกเพื่อให้ไฟล์เล็กและบิลด์เร็ว
$Archs = if ($env:ARCHS) { $env:ARCHS } else { 'armeabi-v7a,arm64-v8a' }

function Say($text) { Write-Host "`n==> $text" -ForegroundColor Green }
function Fail($text) { Write-Host "`nผิดพลาด: $text" -ForegroundColor Red; exit 1 }
function Run($command) {
  Invoke-Expression $command
  if ($LASTEXITCODE -ne 0) { Fail "คำสั่งไม่สำเร็จ: $command" }
}

Say '1/5 ตรวจเครื่องมือที่ต้องมี'

if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Fail 'ไม่พบ Node.js ติดตั้ง Node 22.13 ขึ้นไปก่อน (https://nodejs.org)' }
$nodeMajor = [int](node -p 'process.versions.node.split(".")[0]')
if ($nodeMajor -lt 22) { Fail "Node.js เก่าเกินไป Expo SDK 58 ต้องใช้ Node 22.13 ขึ้นไป" }
Write-Host "Node.js $(node -v)"

if (-not (Get-Command java -ErrorAction SilentlyContinue)) {
  Fail "ไม่พบ Java ติดตั้ง JDK 17 ก่อน เช่น  choco install -y microsoft-openjdk17  แล้วเปิด PowerShell ใหม่"
}
$javaLine = (cmd /c 'java -version 2>&1' | Select-String 'version' | Select-Object -First 1).ToString()
if ($javaLine -match 'version "(\d+)') { $javaMajor = [int]$Matches[1] } else { $javaMajor = 0 }
if ($javaMajor -lt 17) { Fail "พบ Java $javaMajor แต่ต้องใช้ JDK 17 ติดตั้ง JDK 17 แล้วตั้ง JAVA_HOME ให้ชี้ไปที่ตัวนั้น" }
elseif ($javaMajor -ne 17) { Write-Host "คำเตือน: พบ Java $javaMajor เอกสาร Expo แนะนำ JDK 17 ถ้าบิลด์ไม่ผ่านให้สลับ JAVA_HOME ไปที่ JDK 17" -ForegroundColor Yellow }
else { Write-Host "JDK $javaMajor" }

if (-not $env:ANDROID_HOME) {
  $candidate = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
  if (Test-Path $candidate) { $env:ANDROID_HOME = $candidate }
}
if (-not $env:ANDROID_HOME -or -not (Test-Path $env:ANDROID_HOME)) {
  Fail "ไม่พบ Android SDK (ANDROID_HOME) ติดตั้ง Android Studio แล้วเปิด SDK Manager เลือก Android 17.0 (API 37) และ Android SDK Build-Tools จากนั้นตั้งตัวแปร ANDROID_HOME เป็น %LOCALAPPDATA%\Android\Sdk"
}
Write-Host "ANDROID_HOME=$($env:ANDROID_HOME)"
if (-not (Test-Path (Join-Path $env:ANDROID_HOME 'platforms\android-37'))) {
  Write-Host 'หมายเหตุ: ยังไม่มี SDK Platform 37 (Android 17) Gradle จะพยายามดาวน์โหลดให้เอง ถ้าไม่สำเร็จให้ติดตั้งผ่าน SDK Manager' -ForegroundColor Yellow
}

Say '2/5 ติดตั้งไลบรารีและจัดเวอร์ชันให้ตรงกับ Expo SDK'
if (-not (Test-Path 'node_modules')) { Run 'npm install' }
npx expo install --check
if ($LASTEXITCODE -ne 0) { Run 'npx expo install --fix' }
Run 'npx tsc --noEmit'

Say '3/5 สร้างโฟลเดอร์ android (expo prebuild)'
$env:EXPO_NO_GIT_STATUS = '1'
Run 'npx expo prebuild --platform android --clean'

Say '4/5 บิลด์ Release APK (ครั้งแรกใช้เวลานาน เพราะต้องดาวน์โหลดไลบรารีของ Gradle)'
Set-Location (Join-Path $ProjectRoot 'android')
& .\gradlew.bat assembleRelease "-PreactNativeArchitectures=$Archs"
if ($LASTEXITCODE -ne 0) { Set-Location $ProjectRoot; Fail 'Gradle บิลด์ไม่ผ่าน อ่านข้อความ error ด้านบน' }
Set-Location $ProjectRoot

Say '5/5 ก๊อปปี้ไฟล์ APK'
$apk = 'android\app\build\outputs\apk\release\app-release.apk'
if (-not (Test-Path $apk)) { Fail "บิลด์จบแล้วแต่ไม่พบ $apk" }
Copy-Item $apk (Join-Path $ProjectRoot 'app-expense.apk') -Force
Write-Host "เสร็จแล้ว: $(Join-Path $ProjectRoot 'app-expense.apk')"
Write-Host 'ลงมือถือ: ส่งไฟล์นี้เข้าเครื่องแล้วแตะเปิด หรือเสียบสาย USB แล้วรัน adb install -r app-expense.apk'
