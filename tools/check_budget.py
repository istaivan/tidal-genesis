#!/usr/bin/env python3
"""tools/check_budget.py — Verify Itch.io file/MB budgets and all 6 live Polyasset house formats."""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LIVE = ROOT / 'live'
PA_DIR = LIVE / 'assets' / 'polyasset'
MANIFEST = LIVE / 'polyasset' / 'manifest.json'

# 1. Verify Polyasset manifest & all 6 live house formats
if not MANIFEST.exists():
    raise SystemExit('BUDGET FAIL: live/polyasset/manifest.json missing')
mf = json.loads(MANIFEST.read_text(encoding='utf-8'))
required_pa = [
    'tidal_bathymetry.geo', 'orbital_resonance.ndc', 'astrolabe_plates.dxf',
    'genesis_seals.doi', 'tidal_chimes.doa', 'abyssal_hall_ir.wav',
]
pa_bytes = 0
for fn in required_pa:
    fp = PA_DIR / fn
    if not fp.exists() or fp.stat().st_size == 0:
        raise SystemExit(f'BUDGET FAIL: missing polyasset {fn}')
    pa_bytes += fp.stat().st_size

# 2. Project Itch.io web zip budget (live/ excluding desktop-only .opus files)
itch_files = 0
itch_bytes = 0
for p in LIVE.rglob('*'):
    if not p.is_file():
        continue
    rel = p.relative_to(LIVE).as_posix()
    if rel.startswith('assets/music/') and p.suffix.lower() == '.opus':
        continue
    itch_files += 1
    itch_bytes += p.stat().st_size

itch_mb = itch_bytes / (1024 * 1024)
if itch_files >= 1000:
    raise SystemExit(f'BUDGET FAIL: itch file count {itch_files} >= 1000 cap')
if itch_mb >= 490.0:
    raise SystemExit(f'BUDGET FAIL: itch uncompressed size {itch_mb:.1f} MB >= 490 MB safety cap')

print(f'BUDGET PASS: itch web payload {itch_files} files / {itch_mb:.2f} MB (<1000 files, <500 MB) | 6/6 polyasset house formats ({pa_bytes:,} B, manifest v{mf.get("version", "4.00")}).')
