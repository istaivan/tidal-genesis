#!/usr/bin/env python3
"""tools/release_receipt.py — Compute SHA-256 receipt for all 5 Keep-Forever release deliverables."""
import hashlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VER = (ROOT / 'VERSION').read_text(encoding='utf-8').strip().replace('.', '_')
OUT = ROOT / '_out' / f'release-v{VER}.sha256'
OUT.parent.mkdir(parents=True, exist_ok=True)

artifacts = [
    ROOT / f'tidal_genesis-v{VER}-itch.zip',
    ROOT / f'tidal_genesis-v{VER}_FULL.zip',
    ROOT / f'tidal_genesis-v{VER}_ARCHIVE_FULL.zip',
    ROOT / f'tidal_genesis-v{VER}-win-unpacked.zip',
    ROOT / f'tidal_genesis-v{VER}-win64.exe',
]

lines = []
for a in artifacts:
    if not a.exists():
        raise SystemExit(f'RECEIPT FAIL: missing deliverable {a.name}')
    h = hashlib.sha256()
    with open(a, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    mb = a.stat().st_size / (1024 * 1024)
    lines.append(f'{h.hexdigest()}  {a.name}  ({mb:.2f} MB)')

OUT.write_text('\n'.join(lines) + '\n', encoding='utf-8')
print(f'RECEIPT PASS: {OUT.name} written ({len(lines)} SHA-256 deliverables verified).')
