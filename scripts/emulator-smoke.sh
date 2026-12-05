#!/bin/sh
# Installs the APK on the running emulator, opens it and saves what is on screen, so a blank screen is caught.
set -x
PKG=com.personal.expensetracker.offline
adb install -r app-emulator.apk
adb shell am start -n "$PKG/.MainActivity"
# the emulator build reads a test slip on start and shows the outcome on screen: wait for that line, up to 4 minutes
sleep 30
N=0
while [ "$N" -lt 14 ]; do
  adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1
  adb pull /sdcard/ui.xml ui.xml >/dev/null 2>&1 || true
  grep -q 'SELFTEST' ui.xml 2>/dev/null && break
  N=$((N + 1)); sleep 15
done
adb exec-out screencap -p > shot-1-first-screen.png
B=$(grep -o 'text="ดูข้อมูลตัวอย่างก่อน"[^>]*bounds="\[[0-9]*,[0-9]*\]\[[0-9]*,[0-9]*\]"' ui.xml 2>/dev/null | grep -o '\[[0-9]*,[0-9]*\]\[[0-9]*,[0-9]*\]' | head -n 1)
if [ -n "$B" ]; then
  set -- $(echo "$B" | tr -c '0-9' ' ')
  adb shell input tap $(( ($1 + $3) / 2 )) $(( ($2 + $4) / 2 ))
else
  adb shell input tap 540 2064   # where that button sits on a 1080 x 2400 screen, if the page is not in the UI dump
fi
sleep 8
adb exec-out screencap -p > shot-2-after-tap.png
adb shell pidof "$PKG" > pid.txt || echo "app is not running" > pid.txt
adb logcat -d -t 400 '*:E' chromium:V ReactNativeJS:V > logcat.txt 2>&1 || true
set +x
echo "--- running: $(cat pid.txt)"
echo "--- slip reader self-check: $(grep -o 'text="SELFTEST[^"]*"' ui.xml 2>/dev/null | head -n 1)"
echo "--- texts on the first screen:"; grep -o 'text="[^"]\{1,60\}"' ui.xml 2>/dev/null | head -n 30
echo "--- page and app messages:"; grep -iE "chromium|ReactNativeJS|FATAL" logcat.txt | tail -n 25
exit 0
