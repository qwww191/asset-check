#!/bin/sh
# Runs the emulator build of the app on the running emulator and checks, in a real Android WebView:
#   1. the app opens and its slip reader reads a drawn slip (the SELFTEST line the emulator build shows),
#   2. a picture shared to the app while it is open lands in the add form and its amount is read,
#   3. the same when the share is what starts the app,
#   4. the gallery button opens the phone's photo picker and several pictures picked there all arrive.
# Screenshots (shot-*.png) are attached to the release by the workflow. The script never fails the job.
set -x
PKG=com.personal.expensetracker.offline
HERE=$(dirname "$0")
MEDIA=content://media/external/images/media

pull_ui() { adb shell uiautomator dump /sdcard/ui.xml >/dev/null 2>&1; adb pull /sdcard/ui.xml ui.xml >/dev/null 2>&1 || true; }
# what is on screen, as ui.xml; a system "isn't responding" dialog (a slow emulator shows them) is sent away first
dump() {
  pull_ui
  if grep -q "isn't responding" ui.xml 2>/dev/null; then tap 'text="Wait"'; sleep 3; pull_ui; fi
}
nodes() { grep -o '<node[^>]*>' ui.xml 2>/dev/null; }
# centre of the Nth (default first) node whose attributes match the pattern: "x y", empty when there is none
centre() {
  nodes | grep -E "$1" | sed -n "${2:-1}p" | grep -o 'bounds="\[[0-9]*,[0-9]*\]\[[0-9]*,[0-9]*\]"' | tr -c '0-9' ' ' | awk '{ if (NF >= 4) print int(($1 + $3) / 2), int(($2 + $4) / 2) }'
}
tap() { P=$(centre "$1" "$2"); if [ -n "$P" ]; then adb shell input tap $P; return 0; fi; return 1; }
# waits until the screen holds the pattern: wait_for PATTERN TRIES (5 s apart)
wait_for() { N=0; while [ "$N" -lt "$2" ]; do dump; grep -qE "$1" ui.xml 2>/dev/null && return 0; N=$((N + 1)); sleep 5; done; return 1; }
shot() { adb exec-out screencap -p > "$1"; }
media_id() { adb shell content query --uri "$MEDIA" --projection _id:_display_name 2>/dev/null | grep "$1" | grep -o '_id=[0-9]*' | head -n 1 | cut -d= -f2; }
share() { adb shell am start -n "$PKG/.MainActivity" -a android.intent.action.SEND -t image/png -d "$MEDIA/$1" --eu android.intent.extra.STREAM "$MEDIA/$1" --grant-read-uri-permission; }

sleep 20   # let the freshly booted system settle
adb shell input keyevent 82
adb install -r app-emulator.apk
adb push "$HERE/test-slip-a.png" /sdcard/Pictures/jod-slip-a.png
adb push "$HERE/test-slip-b.png" /sdcard/Pictures/jod-slip-b.png
adb shell content call --uri content://media --method scan_file --arg /storage/emulated/0/Pictures/jod-slip-a.png >/dev/null 2>&1 || true
adb shell content call --uri content://media --method scan_file --arg /storage/emulated/0/Pictures/jod-slip-b.png >/dev/null 2>&1 || true
adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///storage/emulated/0/Pictures/jod-slip-a.png >/dev/null 2>&1 || true
adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///storage/emulated/0/Pictures/jod-slip-b.png >/dev/null 2>&1 || true

# 1. first open: the emulator build reads a drawn slip on start and shows the outcome on screen
adb shell am start -n "$PKG/.MainActivity"
sleep 30
wait_for 'SELFTEST' 42
SELF=$(grep -o 'text="SELFTEST[^"]*"' ui.xml 2>/dev/null | head -n 1)
shot shot-1-first-screen.png
tap 'text="ดูข้อมูลตัวอย่างก่อน"' || adb shell input tap 540 2064   # where that button sits on a 1080 x 2400 screen
sleep 6
shot shot-2-after-tap.png
dump; cp ui.xml ui-home.xml

# 2. a slip shared while the app is open
A=$(media_id jod-slip-a); B=$(media_id jod-slip-b)
WARM="not run (the test pictures are not in the media store: a=$A b=$B)"
if [ -n "$A" ]; then
  share "$A"
  if wait_for 'text="1234"|อ่านยอดได้ ฿1,234' 24; then WARM="ok: the shared slip is in the add form and reads 1,234"; else WARM="FAILED: no amount from the shared slip"; fi
  shot shot-3-shared-while-open.png
  cp ui.xml ui-warm.xml
fi

# 3. a slip shared when the app is not running
COLD="not run"
if [ -n "$B" ]; then
  adb shell am force-stop "$PKG"
  sleep 2
  share "$B"
  if wait_for 'text="500"|อ่านยอดได้ ฿500' 36; then COLD="ok: the share started the app, the slip is in the add form and reads 500"; else COLD="FAILED: no amount from the slip that started the app"; fi
  shot shot-4-shared-at-start.png
  cp ui.xml ui-cold.xml
fi

# 4. the gallery button: the phone's photo picker, two pictures picked at once
PICK="not run"
GALLERY='เลือกรูปสลิปจากแกลเลอรี|text="เลือกรูปเพิ่ม"|text="เลือกจากแกลเลอรี"'
on_screen() { P=$(centre "$GALLERY"); Y=$(echo "$P" | awk '{print $2}'); [ -n "$P" ] && [ "$Y" -gt 250 ] && [ "$Y" -lt 1900 ]; }
N=0; HOW=""
while [ "$N" -lt 9 ]; do
  dump
  if on_screen; then break; fi
  P=""
  case "$N" in
    0|1|2) HOW="swipe"; adb shell input swipe 540 1500 540 500 700 ;;
    3) HOW="page down"; adb shell input tap 540 300; adb shell input keyevent 93; adb shell input keyevent 93 ;;
    *) HOW="tab keys"; for K in 1 2 3 4 5 6; do adb shell input keyevent 61; done ;;
  esac
  sleep 2
  [ "$N" -eq 0 ] && shot shot-5a-after-first-swipe.png
  N=$((N + 1))
done
echo "gallery button: found at '$P' after $N moves (last move: $HOW)"
nodes | grep -E "$GALLERY" | head -n 3
# highest slip number on screen (the remove button of slip N says so), looking at the whole form
slips_seen() {
  MAX=0
  adb shell input swipe 540 700 540 1900 300; sleep 1; adb shell input swipe 540 700 540 1900 300; sleep 1
  for STEP in 1 2 3 4 5; do
    dump
    for K in $(nodes | grep -oE 'เอาสลิปที่ [0-9]+ ออก' | grep -oE '[0-9]+'); do [ "$K" -gt "$MAX" ] && MAX=$K; done
    adb shell input swipe 540 1700 540 1100 300; sleep 1
  done
  echo "$MAX"
}
if [ -n "$P" ]; then
  adb shell input tap $P
  sleep 6
  dump; cp ui.xml ui-picker.xml
  shot shot-5-photo-picker.png
  TOP=$(adb shell dumpsys activity activities 2>/dev/null | grep -E 'topResumedActivity|mResumedActivity' | head -n 1)
  THUMB='resource-id="[^"]*icon_thumbnail"'
  COUNT=$(nodes | grep -cE "$THUMB")
  if [ "$COUNT" -eq 0 ]; then THUMB='content-desc="[^"]*taken[^"]*"'; COUNT=$(nodes | grep -cE "$THUMB"); fi
  echo "picker: $COUNT thumbnails by '$THUMB'"
  nodes | grep -E "$THUMB" | head -n 3
  tap "$THUMB" 1 || adb shell input tap 180 900; sleep 2
  dump; tap "$THUMB" 2 || adb shell input tap 540 900; sleep 2
  dump; cp ui.xml ui-picked.xml; shot shot-6-two-picked.png
  nodes | grep -iE 'text="[^"]*(add|done|select)[^"]*"' | head -n 5
  tap 'resource-id="[^"]*button_add[^"]*"|text="(Add|ADD|Done)[^"]*"' || adb shell input tap 900 2270
  sleep 50
  shot shot-7-after-picker.png
  AFTER=$(slips_seen)
  dump; cp ui.xml ui-after-picker.xml
  WANT=2; case "$COLD" in ok*) WANT=3 ;; esac
  if [ "$AFTER" -ge "$WANT" ]; then PICK="ok: two pictures picked in one go, both arrived ($AFTER slips in the form)"; else PICK="FAILED or not automated: thumbnails seen=$COUNT, slips in the form=$AFTER (wanted $WANT), top=$TOP"; fi
else
  PICK="not run: the gallery button was not found on screen"
fi

adb shell pidof "$PKG" > pid.txt || echo "app is not running" > pid.txt
adb logcat -d -t 600 '*:E' chromium:V ReactNativeJS:V > logcat.txt 2>&1 || true
set +x
echo "--- running: $(cat pid.txt)"
echo "--- slip reader self-check: $SELF"
echo "--- share while open: $WARM"
echo "--- share at start: $COLD"
echo "--- photo picker: $PICK"
echo "--- media ids: a=$A b=$B"
echo "--- texts on the home screen:"; grep -o 'text="[^"]\{1,60\}"' ui-home.xml 2>/dev/null | head -n 12
echo "--- texts after the share while open:"; grep -o 'text="[^"]\{1,70\}"' ui-warm.xml 2>/dev/null | head -n 40
echo "--- texts after the share at start:"; grep -o 'text="[^"]\{1,70\}"' ui-cold.xml 2>/dev/null | head -n 40
echo "--- photo picker nodes:"; grep -o '<node[^>]*>' ui-picker.xml 2>/dev/null | grep -oE '(text|resource-id|content-desc)="[^"]{1,80}"' | sort | uniq -c | sort -rn | head -n 40
echo "--- texts after the picker:"; grep -o 'text="[^"]\{1,70\}"' ui-after-picker.xml 2>/dev/null | head -n 40
echo "--- page and app messages:"; grep -iE "chromium|ReactNativeJS|FATAL|AndroidRuntime" logcat.txt | tail -n 30
exit 0
