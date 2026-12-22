#!/usr/bin/env bash
# Android-Pakete für den Emulator VOR dem Emulator-Schritt holen, mit Wiederholung. Grund: am 22.12.2026 kam das Systemabbild
# unlesbar an („Error on ZipFile unknown archive“, Job 157946710974), der Emulator startete nie und die Veröffentlichung hing.
# Schlägt ein Paket fehl oder ist es unvollständig, wird das Angefangene verworfen und neu geladen; nach dem letzten Versuch bleibt es rot.
# Geprüft wird hier nur das Laden, nie die App: ein roter Emulator-Schritt wird davon nicht wiederholt.
# Aufruf: bash tools/ci/android-sdk-holen.sh <Paket> [<Paket> …]   Pause: WIEDERHOLUNG_PAUSE Sekunden × Versuch (Vorgabe 30).
set -uo pipefail
: "${ANDROID_HOME:?ANDROID_HOME fehlt}"
sdkmanager="${SDKMANAGER:-$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager}"
pause="${WIEDERHOLUNG_PAUSE:-30}"
[ "$#" -gt 0 ] || { echo "::error::Kein Paket genannt"; exit 2; }
yes 2>/dev/null | "$sdkmanager" --licenses > /dev/null || true   # wie der Emulator-Schritt selbst; fehlt eine Zustimmung, scheitert das Laden unten

vollstaendig() {   # $1 Ordner des Pakets, $2 Paketname
  [ -s "$1/package.xml" ] || return 1
  case "$2" in system-images\;*) [ -s "$1/system.img" ];; esac
}

for paket in "$@"; do
  [[ "$paket" =~ ^[A-Za-z0-9._-]+(\;[A-Za-z0-9._-]+)*$ && "$paket" != *..* ]] || { echo "::error::Ungültiger Paketname: $paket"; exit 2; }
  ordner="$ANDROID_HOME/${paket//;//}"
  for versuch in 1 2 3; do
    if "$sdkmanager" --install "$paket" --channel=0 > /dev/null && vollstaendig "$ordner" "$paket"; then echo "$paket geladen (Versuch $versuch)"; continue 2; fi
    rm -rf "$ordner" "$ANDROID_HOME/.temp" "$ANDROID_HOME/.downloadIntermediates"
    [ "$versuch" -lt 3 ] || break
    echo "::warning::$paket kam nicht heil an – Versuch $versuch von 3, verworfen, neuer Versuch in $((pause * versuch)) s"
    sleep $((pause * versuch))
  done
  echo "::error::$paket kam nach 3 Versuchen nicht heil an"
  exit 1
done
