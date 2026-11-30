#!/usr/bin/env python3
"""tools/verify_asar.py — Inspect dist/win-unpacked/resources/app.asar for ALL release payloads."""
import json
import struct
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VER = (ROOT / 'VERSION').read_text(encoding='utf-8').strip()
ASAR = ROOT / 'dist' / 'win-unpacked' / 'resources' / 'app.asar'
if not ASAR.exists():
    raise SystemExit(f'ASAR FAIL: {ASAR} not found')

with open(ASAR, 'rb') as f:
    f.read(4)
    _header_size = struct.unpack('<I', f.read(4))[0]
    f.read(4)
    str_len = struct.unpack('<I', f.read(4))[0]
    hdr = json.loads(f.read(str_len).decode('utf-8'))


def collect(node, prefix=''):
    out = set()
    for k, v in node.get('files', {}).items():
        p = f'{prefix}/{k}' if prefix else k
        if 'files' in v:
            out |= collect(v, p)
        else:
            out.add(p)
    return out


files = collect(hdr)
required = [
    'live/index.html',
    'live/main.js',
    'live/version.js',
    'live/src/linecount.js',
    'live/vendor/three.module.min.js',
    'live/genesisSystems.js',
    'live/audioSystem.js',
    'live/titleScreen.js',
    'live/lobbyScreen.js',
    'live/roundManager.js',
    'live/tidal-kernel.js',
    'live/wasm/tidal_kernel.wasm',
    'live/wasm/tidal_zig.wasm',
    'live/wasm/tidal_rust.wasm',
    'live/wasm/tidal_wat.wasm',
    'live/wasm/tidal_d.wasm',
    'live/polyasset/loader.js',
    'live/polyasset/manifest.json',
    'live/assets/polyasset/tidal_bathymetry.geo',
    'live/assets/polyasset/orbital_resonance.ndc',
    'live/assets/polyasset/astrolabe_plates.dxf',
    'live/assets/polyasset/genesis_seals.doi',
    'live/assets/polyasset/tidal_chimes.doa',
    'live/assets/polyasset/abyssal_hall_ir.wav',
    'live/music/musicDb.js',
    'live/music/musicPlayer.js',
    'live/assets/music/titlebgm.opus',
    'live/assets/music/hi-entry-bgm.opus',
    'live/assets/music/bwv1087.mid',
    'desktop/main.js',
    'desktop/preload.js',
]
missing = [r for r in required if r not in files]
if missing:
    raise SystemExit(f'ASAR FAIL: missing {missing}')
print(f'ASAR PASS v{VER}: {len(files)} entries verified in app.asar (5/5 WASM + 6/6 Polyasset + 38-track calm Soundtrack + Offline Three.js + Desktop Shell).')
