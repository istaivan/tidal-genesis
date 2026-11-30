#!/usr/bin/env bash
# tools/ship.sh — 9-Step DPS Phaser Games Ship Pipeline for Tidal Genesis (v4.00)
# Streaming (X/9) in ANSI blue + PRIOR-DISPLAY red pre-notes before 3/9, 4/9, 7/9, 8/9!
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

VER_DOT="$(tr -d '\r\n' < VERSION)"
VER="${VER_DOT//./_}"
OUT="$ROOT/_out/ship-v${VER}"
mkdir -p "$OUT"
STATUS="$OUT/SHIP_STATUS.txt"
: > "$STATUS"

BLUE='\033[1;34m'
RED='\033[1;31m'
NC='\033[0m'

SHIP_TOTAL=9
SHIP_DONE=0
EB_CLI="D:/Dps phaser projects/Rider Of The Nine Planes/node_modules/electron-builder/cli.js"
EL_DIST="D:/Dps phaser projects/Rider Of The Nine Planes/node_modules/electron/dist"
EL_VER="43.7.1"

ts() { date +%H:%M:%S; }

prenote() {
  local step="$1" msg="$2"
  local line="[PRE-NOTE: TIME-INTENSIVE] ${step} starting next (${msg}) ... (upcoming $((SHIP_DONE+1))/${SHIP_TOTAL})"
  printf "${RED}%s${NC}\n" "$line"
  echo "$line" >> "$STATUS"
}

run_step() {
  local name="$1"; shift
  "$@" > "$OUT/${name}.log" 2>&1
  local rc=$?
  SHIP_DONE=$((SHIP_DONE + 1))
  local line="[$(ts)] ${name} exit=${rc} (${SHIP_DONE}/${SHIP_TOTAL})"
  printf "${BLUE}%s${NC}\n" "$line"
  echo "$line" >> "$STATUS"
  if [ "$rc" -ne 0 ]; then
    tail -n 25 "$OUT/${name}.log"
    exit "$rc"
  fi
}

# 1/9 preflight
run_step preflight bash -c "node tools/wasm/test_tidal_kernel.mjs && node tools/audit_tidal.mjs && python tools/check_music_db.py && python tools/linecount.py --write"

# 2/9 budget
run_step budget python tools/check_budget.py

# 3/9 zips
prenote "zips" "Packaging itch.io, FULL, and ARCHIVE_FULL keep-forever ZIPs (~20s)"
run_step zips python tools/package_zips.py

# 4/9 dist (electron-builder portable + unpacked using shared Electron 43.7.1 dist!)
prenote "dist" "Building Win64 Electron Portable EXE & win-unpacked (~45s)"
run_step dist bash -c "rm -rf dist && node \"$EB_CLI\" --win portable dir --x64 --config.electronDist=\"$EL_DIST\" --config.electronVersion=\"$EL_VER\" --config.win.signAndEditExecutable=false"

# 5/9 portable
run_step portable python tools/check_portable.py

# 6/9 asar
run_step asar python tools/verify_asar.py

# 7/9 depot
prenote "depot" "Compressing win-unpacked Steam depot ZIP & VDF manifest (~30s)"
run_step depot python tools/package_steam_depot.py

# 8/9 probe (headless muted Win64 Electron boot probe)
prenote "probe" "Booting packaged Win64 Electron EXE under TG_PROBE=1 (~12s)"
run_step probe bash -c "TG_PROBE=1 \"dist/win-unpacked/Tidal Genesis.exe\" --mute-audio"

# 9/9 receipt
run_step receipt python tools/release_receipt.py

DONE_LINE="SHIP DONE v${VER_DOT} (${SHIP_DONE}/${SHIP_TOTAL})"
printf "${BLUE}%s${NC}\n" "$DONE_LINE"
echo "$DONE_LINE" >> "$STATUS"
