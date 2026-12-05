#!/bin/sh
# Runs the emulator build of the app on the running emulator and checks, in a real Android WebView:
#   1. the app opens and its slip reader reads a drawn slip (the SELFTEST line the emulator build shows),
#   2. a picture shared to the app while it is open lands in the add form and its amount is read,
#   3. the same when the share is what starts the app,
#   4. the gallery button opens the phone's photo picker and several pictures picked there all arrive,
#   5. a share that Android repeats after restarting the app is not attached a second time.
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
# three-button navigation: with gesture navigation every touch also goes through the launcher, and on a slow
# emulator the launcher then stops responding and its dialog swallows the touches meant for the app
adb shell cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.threebutton || true
sleep 5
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
N=0; P=""
while [ "$N" -lt 6 ]; do
  dump
  P=$(centre "$GALLERY"); Y=$(echo "$P" | awk '{print $2}')
  echo "gallery button at '$P' after $N swipes"
  if [ -n "$P" ] && [ "$Y" -gt 250 ] && [ "$Y" -lt 1850 ]; then break; fi
  if [ -n "$P" ] && [ "$Y" -ge 1850 ]; then adb shell input swipe 540 1400 540 1000 1200; else adb shell input swipe 540 1500 540 600 1200; fi
  sleep 3
  [ "$N" -lt 2 ] && shot "shot-5a-after-swipe-$N.png"
  N=$((N + 1)); P=""
done
OPENED=""
if [ -n "$P" ]; then
  adb shell input tap $P; OPENED="tap at $P"
else
  # no luck with touch: move the keyboard focus to the button and press enter
  K=0
  while [ "$K" -lt 45 ]; do
    adb shell input keyevent 61; K=$((K + 1))
    dump
    if nodes | grep -E "$GALLERY" | grep -q 'focused="true"'; then adb shell input keyevent 66; OPENED="keyboard, $K tab keys"; break; fi
  done
fi
echo "gallery button opened by: $OPENED"
# highest slip number in the form (the remove button of slip N says so; the dump holds off-screen parts too)
slips_seen() {
  MAX=0
  dump
  for K in $(nodes | grep -oE 'เอาสลิปที่ [0-9]+ ออก' | grep -oE '[0-9]+'); do [ "$K" -gt "$MAX" ] && MAX=$K; done
  echo "$MAX"
}
if [ -n "$OPENED" ]; then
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
  PICK="not run: the gallery button could not be reached"
fi

# 5. Android hands a share over again when it restarts an app that a share had started: the repeat must not attach
#    the slip a second time, while sharing the same slip again with the app open must still work
AGAIN="not run"
if [ -n "$B" ]; then
  adb shell am force-stop "$PKG"
  sleep 2
  share "$B"
  sleep 45
  shot shot-8-repeated-share.png
  REPEAT=$(slips_seen); cp ui.xml ui-repeat.xml
  share "$B"
  if wait_for 'text="500"|อ่านยอดได้ ฿500' 24; then LATER=1; else LATER=0; fi
  if [ "$REPEAT" -eq 0 ] && [ "$LATER" -eq 1 ]; then AGAIN="ok: the repeat at start attached nothing, the same slip shared with the app open was attached"; else AGAIN="FAILED: slips after the repeat at start=$REPEAT (want 0), attached when shared again while open=$LATER (want 1)"; fi
fi

adb shell pidof "$PKG" > pid.txt || echo "app is not running" > pid.txt
adb logcat -d -t 600 '*:E' chromium:V ReactNativeJS:V > logcat.txt 2>&1 || true
set +x
echo "--- running: $(cat pid.txt)"
echo "--- slip reader self-check: $SELF"
echo "--- share while open: $WARM"
echo "--- share at start: $COLD"
echo "--- photo picker: $PICK"
echo "--- repeated share: $AGAIN"
echo "--- media ids: a=$A b=$B"
echo "--- texts on the home screen:"; grep -o 'text="[^"]\{1,60\}"' ui-home.xml 2>/dev/null | head -n 12
echo "--- texts after the share while open:"; grep -o 'text="[^"]\{1,70\}"' ui-warm.xml 2>/dev/null | head -n 40
echo "--- texts after the share at start:"; grep -o 'text="[^"]\{1,70\}"' ui-cold.xml 2>/dev/null | head -n 40
echo "--- photo picker nodes:"; grep -o '<node[^>]*>' ui-picker.xml 2>/dev/null | grep -oE '(text|resource-id|content-desc)="[^"]{1,80}"' | sort | uniq -c | sort -rn | head -n 40
echo "--- texts after the picker:"; grep -o 'text="[^"]\{1,70\}"' ui-after-picker.xml 2>/dev/null | head -n 40
echo "--- texts after the repeated share at start:"; grep -o 'text="[^"]\{1,70\}"' ui-repeat.xml 2>/dev/null | head -n 14
echo "--- page and app messages:"; grep -iE "chromium|ReactNativeJS|FATAL|AndroidRuntime" logcat.txt | tail -n 30
exit 0
