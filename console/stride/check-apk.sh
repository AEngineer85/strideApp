#!/usr/bin/env bash
# Which STRIDE is this APK: the one for a treadmill, or the simulator?
#   ./check-apk.sh file.apk
# Prints "treadmill" or "simulator", read from the code inside rather than the
# file's name. Anything else fails. Needs only unzip.
set -euo pipefail

APK="${1:?usage: check-apk.sh file.apk}"
[ -f "$APK" ] || { echo "No such file: $APK" >&2; exit 1; }
# Counted, not grep -q: that closes the pipe early, which pipefail calls an error.
has() { [ "$(unzip -p "$APK" 'classes*.dex' | LC_ALL=C grep -a -c "$1" || true)" -gt 0 ]; }

SIM=no; has 'Ldev/stride/hud/SimBoard;' && SIM=yes
USB=no; has 'claimInterface' && USB=yes
case "$SIM$USB" in
  noyes) echo treadmill ;;
  yesno) echo simulator ;;
  *) echo "Not a STRIDE build this script knows (pretend board: $SIM, USB board: $USB). Do not install it." >&2
     exit 1 ;;
esac
