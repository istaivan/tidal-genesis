#!/usr/bin/env python3
"""tools/check_music_db.py — Verify all 38 calm tracks in live/music/musicDb.js exist on disk (.opus/.ogg/.mp3 or .mid)."""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIVE = ROOT / 'live'
DB = LIVE / 'music' / 'musicDb.js'

text = DB.read_text(encoding='utf-8')
urls = re.findall(r'["\']url["\']\s*:\s*["\']([^"\']+)["\']', text)
missing = []
opus_ok = 0
ogg_ok = 0
mp3_ok = 0
midi_ok = 0

for u in urls:
    rel = u.lstrip('./')
    p = LIVE / rel
    if not p.exists():
        missing.append(rel)
    elif p.suffix.lower() == '.mid':
        midi_ok += 1
    else:
        mp3_ok += 1
        base = p.with_suffix('')
        if base.with_suffix('.opus').exists():
            opus_ok += 1
        else:
            missing.append(str(base.with_suffix('.opus').relative_to(LIVE)))
        if base.with_suffix('.ogg').exists():
            ogg_ok += 1
        else:
            missing.append(str(base.with_suffix('.ogg').relative_to(LIVE)))

for must_mid in ('assets/music/bwv1087.mid', 'assets/music/bwv793.mid', 'assets/music/bach sinfonia 29.mid'):
    if must_mid not in urls or not (LIVE / must_mid).exists():
        missing.append(f'REQUIRED_MIDI:{must_mid}')

if missing or len(urls) < 38 or midi_ok < 6:
    print(f'MUSIC CHECK FAIL: total={len(urls)}, opus={opus_ok}, ogg={ogg_ok}, mp3={mp3_ok}, midi={midi_ok}, missing={len(missing)} -> {missing[:8]}')
    sys.exit(1)

print(f'MUSIC CHECK PASS: {len(urls)} calm tracks verified ({opus_ok} .opus + {ogg_ok} .ogg + {mp3_ok} .mp3 + {midi_ok} Baroque Moog .mid).')
