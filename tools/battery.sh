#!/usr/bin/env bash
# tools/battery.sh — RAM-Aware 2-Lane Harness Battery for Tidal Genesis
# Streaming (X/Y) in ANSI blue + PRIOR-DISPLAY red pre-note before Lane 2 + midstride gentle.py release!
set -u
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

VER_DOT="$(tr -d '\r\n' < VERSION)"
VER="${VER_DOT//./_}"
OUT="${1:-$ROOT/_out/battery-v${VER}}"
mkdir -p "$OUT"
SUMMARY="$OUT/SUMMARY"
GLOG="$OUT/GENTLE.log"
: > "$SUMMARY"
: > "$GLOG"

BLUE='\033[1;34m'
RED='\033[1;31m'
NC='\033[0m'

TOTAL=5
DONE=0
OK=0
NOT=0

emit_line() {
  local name="$1" rc="$2" msg="$3"
  DONE=$((DONE + 1))
  if [ "$rc" -eq 0 ]; then OK=$((OK + 1)); else NOT=$((NOT + 1)); fi
  local line="${name} exit=${rc} :: ${msg} (${DONE}/${TOTAL})"
  printf "${BLUE}%s${NC}\n" "$line"
  echo "$line" >> "$SUMMARY"
}

# === LANE 1: Light Checks (Bounded Parallel via gentle.py headroom) ===
WORKERS=$(python "D:/dps phaser projects/tools/gentle.py" headroom --per-gb 1.0 --floor-gb 3 --most 4 2>/dev/null || echo 2)
WORKERS=$(echo "$WORKERS" | grep -oE '[0-9]+' | head -n1)
[ -z "$WORKERS" ] && WORKERS=2

run_light() {
  local name="$1"; shift
  "$@" > "$OUT/${name}.log" 2>&1
  echo $? > "$OUT/${name}.rc"
}

LANE1=(
  "kernel_parity|node tools/wasm/test_tidal_kernel.mjs"
  "audit_tidal|node tools/audit_tidal.mjs"
  "check_music_db|python tools/check_music_db.py"
  "linecount_sync|python tools/linecount.py"
)

running=0
names=()
for entry in "${LANE1[@]}"; do
  name="${entry%%|*}"
  cmd="${entry#*|}"
  run_light "$name" bash -c "$cmd" &
  names+=("$name")
  running=$((running + 1))
  if [ "$running" -ge "$WORKERS" ]; then
    wait -n 2>/dev/null || true
    running=$((running - 1))
  fi
done
wait

for name in "${names[@]}"; do
  rc=$(cat "$OUT/${name}.rc" 2>/dev/null || echo 1)
  tailmsg=$(tail -n 1 "$OUT/${name}.log" 2>/dev/null | tr -d '\r')
  [ -z "$tailmsg" ] && tailmsg="ok"
  emit_line "$name" "$rc" "$tailmsg"
done

# === MIDSTRIDE EASYBUTTON (pre-lane2 RAM release — NEVER written to SUMMARY!) ===
python "D:/dps phaser projects/tools/gentle.py" release 2>&1 | tee -a "$GLOG" || true

# === PRIOR-DISPLAY RED PRE-NOTE BEFORE LANE 2 ===
PRENOTE="[PRE-NOTE: TIME-INTENSIVE] ui_tidal_harness starting next (Headless Chrome WebGL 3D E2E across 10-page Splash, Lobby, Shard World, Shop Repair, Dustlands Blowholes, Neptunian Vortices, Chromatic Giant & Round History ~30s) ... (upcoming 5/${TOTAL})"
printf "${RED}%s${NC}\n" "$PRENOTE"
echo "$PRENOTE" >> "$SUMMARY"

# === LANE 2: Heavy Serialized WebGL E2E Harness (max=1) ===
node tools/ui_tidal_harness.mjs > "$OUT/ui_tidal_harness.log" 2>&1
rc=$?
tailmsg=$(tail -n 1 "$OUT/ui_tidal_harness.log" 2>/dev/null | tr -d '\r')
[ -z "$tailmsg" ] && tailmsg="done"
emit_line "ui_tidal_harness" "$rc" "$tailmsg"

FIN="BATTERY DONE ${OK} ok / ${NOT} not"
printf "${BLUE}%s${NC}\n" "$FIN"
echo "$FIN" >> "$SUMMARY"
[ "$NOT" -eq 0 ]
