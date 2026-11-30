#!/usr/bin/env python3
"""tools/package_steam_depot.py — Package dist/win-unpacked into Keep-Forever win-unpacked.zip & Steam depot VDF."""
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VER = (ROOT / 'VERSION').read_text(encoding='utf-8').strip().replace('.', '_')
UNPACKED = ROOT / 'dist' / 'win-unpacked'
OUT_ZIP = ROOT / f'tidal_genesis-v{VER}-win-unpacked.zip'
DEPOT_DIR = ROOT / f'steam_depot_v{VER}'

if not UNPACKED.exists():
    raise SystemExit(f'Missing {UNPACKED}')

seen = set()
count = 0
with zipfile.ZipFile(OUT_ZIP, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=5) as zf:
    for p in sorted(UNPACKED.rglob('*')):
        if not p.is_file():
            continue
        arc = p.relative_to(UNPACKED).as_posix()
        if arc in seen:
            continue
        seen.add(arc)
        zf.write(p, arc)
        count += 1

with zipfile.ZipFile(OUT_ZIP, 'r') as zf:
    names = zf.namelist()
    assert len(names) == len(set(names)), 'Duplicate paths in win-unpacked zip!'

DEPOT_DIR.mkdir(parents=True, exist_ok=True)
(DEPOT_DIR / 'depot_build.vdf').write_text(
    '"DepotBuildConfig"\n{\n'
    '  "DepotID" "0"\n'
    f'  "ContentRoot" "{UNPACKED.as_posix()}"\n'
    '  "FileMapping"\n  {\n    "LocalPath" "*"\n    "DepotPath" "."\n    "recursive" "1"\n  }\n'
    '}\n',
    encoding='utf-8',
)

mb = OUT_ZIP.stat().st_size / (1024 * 1024)
print(f'DEPOT OK: {OUT_ZIP.name} ({count} files, {mb:.2f} MB, dups=0) + {DEPOT_DIR.name}/depot_build.vdf')
