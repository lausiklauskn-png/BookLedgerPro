#!/usr/bin/env bash
# Emulator-Probe zum halben Inhaltsverzeichnis im Tresorordner (26.12.2026): die ganze App mit ihrem eigenen Tresor-Anschluss.
#   tools/native/tresor-befund-geraet.sh <app.apk> <gegenprobe.apk> <probe.apk>
# Die Gegenprobe-APK ist dieselbe App ohne alleHinweise in den Antworten: dort MUSS die Probe genau daran scheitern.
set -uo pipefail
APP="$1"; GEGEN="$2"; PROBE="$3"; PAKET=de.familyprojekt.bookledgerpro.debug
adb uninstall "$PAKET" > /dev/null 2>&1; adb uninstall "$PAKET.test" > /dev/null 2>&1
laufen() { timeout 600 adb shell am instrument -w -e class de.familyprojekt.bookledgerpro.NativeTresorBefundTest "$PAKET.test/androidx.test.runner.AndroidJUnitRunner" 2>&1; }
adb install -t "$APP" && adb install -t "$PROBE" || exit 1
aus=$(laufen); echo "$aus"
if ! grep -q 'OK (1 test)' <<< "$aus"; then timeout 20 adb logcat -d -s AndroidRuntime:E Capacitor/Console:E chromium:E | tail -40; echo '::error::Tresor-Befund am Emulator ROT'; exit 1; fi
echo '— Gegenprobe: App ohne alleHinweise —'
adb install -r -t "$GEGEN" || exit 1
aus=$(laufen); echo "$aus" | head -30
grep -q 'KEIN HINWEIS GEZEIGT' <<< "$aus" || { echo '::error::Gegenprobe wurde nicht rot'; exit 1; }
echo 'Tresor-Befund am Emulator: grün, Gegenprobe rot wie verlangt'
