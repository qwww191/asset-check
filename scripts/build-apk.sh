#!/usr/bin/env bash
# บิลด์ไฟล์ APK แบบ Release บนเครื่องนี้ (macOS / Linux)
#   1) ตรวจ Node, JDK 17 และ Android SDK (ANDROID_HOME)
#   2) npx expo prebuild --platform android
#   3) ./gradlew assembleRelease
#   4) ก๊อปปี้ app-release.apk ออกมาเป็น app-expense.apk ที่โฟลเดอร์นอกสุดของโปรเจกต์
# วิธีใช้:  bash scripts/build-apk.sh
set -euo pipefail

cd "$(dirname "$0")/.."
PROJECT_ROOT="$(pwd)"
# สถาปัตยกรรม CPU ที่จะบิลด์: มือถือ Android จริงใช้ arm ทั้งหมด จึงตัด x86 (อีมูเลเตอร์) ออกเพื่อให้ไฟล์เล็กและบิลด์เร็ว
ARCHS="${ARCHS:-armeabi-v7a,arm64-v8a}"

say()  { printf '\n\033[1;32m==> %s\033[0m\n' "$1"; }
fail() { printf '\n\033[1;31mผิดพลาด: %s\033[0m\n' "$1" >&2; exit 1; }

say "1/5 ตรวจเครื่องมือที่ต้องมี"

command -v node >/dev/null 2>&1 || fail "ไม่พบ Node.js ติดตั้ง Node 22.13 ขึ้นไปก่อน (https://nodejs.org)"
NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
[ "$NODE_MAJOR" -ge 22 ] || fail "Node.js เวอร์ชัน $(node -v) เก่าเกินไป Expo SDK 58 ต้องใช้ Node 22.13 ขึ้นไป"
echo "Node.js $(node -v)"

command -v java >/dev/null 2>&1 || fail "ไม่พบ Java ติดตั้ง JDK 17 ก่อน
  macOS:   brew install --cask zulu@17
  Ubuntu:  sudo apt install openjdk-17-jdk"
JAVA_MAJOR="$(java -version 2>&1 | grep -i 'version' | head -n 1 | sed -E 's/.*version "([0-9]+).*/\1/')"
if [ "$JAVA_MAJOR" -lt 17 ] 2>/dev/null; then
  fail "พบ Java $JAVA_MAJOR แต่ต้องใช้ JDK 17 ติดตั้ง JDK 17 แล้วตั้ง JAVA_HOME ให้ชี้ไปที่ตัวนั้น"
elif [ "$JAVA_MAJOR" != "17" ]; then
  echo "คำเตือน: พบ Java $JAVA_MAJOR เอกสาร Expo แนะนำ JDK 17 ถ้าบิลด์ไม่ผ่านให้สลับ JAVA_HOME ไปที่ JDK 17"
else
  echo "JDK $JAVA_MAJOR"
fi

if [ -z "${ANDROID_HOME:-}" ]; then
  for candidate in "$HOME/Library/Android/sdk" "$HOME/Android/Sdk"; do
    if [ -d "$candidate" ]; then export ANDROID_HOME="$candidate"; break; fi
  done
fi
[ -n "${ANDROID_HOME:-}" ] && [ -d "$ANDROID_HOME" ] || fail "ไม่พบ Android SDK (ANDROID_HOME)
  ติดตั้ง Android Studio แล้วเปิด SDK Manager เลือก Android 17.0 (API 37) และ Android SDK Build-Tools
  จากนั้นตั้งค่า เช่น
    macOS:  export ANDROID_HOME=\$HOME/Library/Android/sdk
    Linux:  export ANDROID_HOME=\$HOME/Android/Sdk"
echo "ANDROID_HOME=$ANDROID_HOME"
[ -d "$ANDROID_HOME/platforms/android-37" ] || echo "หมายเหตุ: ยังไม่มี SDK Platform 37 (Android 17) Gradle จะพยายามดาวน์โหลดให้เอง ถ้าไม่สำเร็จให้ติดตั้งผ่าน SDK Manager"

say "2/5 ติดตั้งไลบรารีและจัดเวอร์ชันให้ตรงกับ Expo SDK"
[ -d node_modules ] || npm install
npx expo install --check || npx expo install --fix
npx tsc --noEmit

say "3/5 สร้างโฟลเดอร์ android (expo prebuild)"
EXPO_NO_GIT_STATUS=1 npx expo prebuild --platform android --clean

say "4/5 บิลด์ Release APK (ครั้งแรกใช้เวลานาน เพราะต้องดาวน์โหลดไลบรารีของ Gradle)"
cd android
./gradlew assembleRelease "-PreactNativeArchitectures=$ARCHS"
cd "$PROJECT_ROOT"

say "5/5 ก๊อปปี้ไฟล์ APK"
APK="android/app/build/outputs/apk/release/app-release.apk"
[ -f "$APK" ] || fail "บิลด์จบแล้วแต่ไม่พบ $APK"
cp "$APK" "$PROJECT_ROOT/app-expense.apk"
echo "เสร็จแล้ว: $PROJECT_ROOT/app-expense.apk ($(du -h app-expense.apk | cut -f1))"
echo "ลงมือถือ: ส่งไฟล์นี้เข้าเครื่องแล้วแตะเปิด หรือเสียบสาย USB แล้วรัน adb install -r app-expense.apk"
