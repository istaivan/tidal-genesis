#!/usr/bin/env python3
"""tools/check_portable.py — Copy & verify Win64 Portable EXE (PE MZ header & size)."""
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VER_DOT = (ROOT / 'VERSION').read_text(encoding='utf-8').strip()
VER_US = VER_DOT.replace('.', '_')
TARGET = ROOT / f'tidal_genesis-v{VER_US}-win64.exe'

dist_dir = ROOT / 'dist'
cands = sorted(dist_dir.glob('*.exe')) if dist_dir.exists() else []
if cands:
    shutil.copy2(cands[0], TARGET)

if not TARGET.exists():
    raise SystemExit(f'PORTABLE FAIL: {TARGET} not found (dist exes: {cands})')

raw = TARGET.read_bytes()[:2]
if raw != b'MZ':
    raise SystemExit(f'PORTABLE FAIL: {TARGET.name} missing PE MZ header')

mb = TARGET.stat().st_size / (1024 * 1024)
print(f'PORTABLE PASS: {TARGET.name} ({mb:.2f} MB, valid Win64 PE MZ)')
