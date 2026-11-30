#!/usr/bin/env python3
"""
tools/linecount.py — Tidal Genesis standing line-count block (Riders of the Nine Planes spec).

House convention: every version ships with a fresh breakdown by language at the
TOP of ROADMAP.md (between <!-- LINECOUNT:START --> and <!-- LINECOUNT:END -->)
AND generates live/src/linecount.js in the same pass so ROADMAP.md and the
final Title Splash page ("WHAT THIS IS MADE OF") can never drift apart.

Usage:
    python tools/linecount.py --write    # rewrite ROADMAP.md + live/src/linecount.js
    python tools/linecount.py            # check/print summary (battery check)
    python tools/linecount.py --print    # print ROADMAP markdown table only
"""

import os
import re
import sys
from pathlib import Path

for _s in ('stdout', 'stderr'):
    _st = getattr(sys, _s, None)
    try:
        if _st is not None and hasattr(_st, 'reconfigure'):
            _st.reconfigure(encoding='utf-8', errors='replace')
    except Exception:
        pass

ROOT = Path(__file__).resolve().parent.parent

EXCLUDE_DIRS = {
    'vendor', 'assets', 'node_modules', '_out', 'dist', 'promo',
    'Intermediate', 'Binaries', 'Saved', 'DerivedDataCache', '.git', '.vs', '__pycache__',
    'original rosebud version',
}

# Synced copies (compiled twice: WASM + UE5) are counted ONCE, never double-counted.
SYNCED_COPIES = {
    'ue5/Source/TidalGenesis/Private/tidal_kernel.c',
}

# Generated source emitted by this tool — reported separately from hand-written code.
GENERATED = {
    'live/src/linecount.js',
}

LANGS = [
    ('JavaScript', ('.js', '.mjs'), 'Three.js 3D exo-world client, simulation, AI, WebAudio/Moog synth, UI & E2E harnesses'),
    ('Python',     ('.py',),         '5-WASM build orchestration, asset/packaging pipeline, music audit, linecount & art builders'),
    ('HTML',       ('.html',),       'zero-CDN offline web & desktop shell with harmonized HUD and modals'),
    ('Bash',       ('.sh',),         'RAM-aware 2-lane harness battery & 9-step ship pipeline'),
    ('C99',        ('.c',),          '17-export canonical tidal/solar/syzygy/jet/repair WASM + UE5 kernel (counted once)'),
    ('C++',        ('.cpp', '.h'),   'UE 5.8 C++ L3 native TidalGenesis module & kernel bridge header'),
    ('Rust',       ('.rs',),         '5-export Mulberry32 seed, Van Allen rad, evolution shield & world hazard WASM'),
    ('WAT',        ('.wat',),        '5-export hand-written WebAssembly text: voxel idx, wrap, popcount, overpop & flood'),
    ('Zig',        ('.zig',),        '5-export network pull, colony hardness, Legendre P2 bulge, morale & fluid flux WASM'),
    ('D',          ('.d',),          '5-export Kepler radius, tidal gravity pull, colony yield, bathymetry & mag coherence WASM'),
    ('C#',         ('.cs',),         'UnrealBuildTool target and module rules'),
]

DOC_EXT  = {'.md'}
DATA_EXT = {'.json', '.toml', '.uproject', '.ini', '.vdf', '.csv'}


def read_version() -> str:
    vp = ROOT / 'VERSION'
    return vp.read_text(encoding='utf-8').strip() if vp.exists() else '4.00'


def walk_tree():
    for dirpath, dirnames, filenames in os.walk(ROOT):
        dirnames[:] = [d for d in dirnames if d not in EXCLUDE_DIRS and not d.startswith('steam_depot_')]
        for fn in filenames:
            full = Path(dirpath) / fn
            rel = full.relative_to(ROOT).as_posix()
            if rel.endswith(('.zip', '.exe', '.mp4', '.png', '.webp', '.jpg', '.jpeg', '.ico', '.mp3', '.ogg', '.opus', '.mid', '.wav', '.wasm', '.dll', '.pdb', '.sln', '.slnx')):
                continue
            yield full, rel


def count_lines(p: Path) -> int:
    try:
        return len(p.read_text(encoding='utf-8', errors='replace').splitlines())
    except Exception:
        return 0


def gather():
    by_lang = {name: [0, 0] for name, _, _ in LANGS}
    ext_to_lang = {}
    for name, exts, _ in LANGS:
        for e in exts:
            ext_to_lang[e] = name

    generated = [0, 0]
    docs = [0, 0]
    data = [0, 0]
    copies = [0, 0]

    for full, rel in walk_tree():
        ext = full.suffix.lower()
        relevant = (
            rel in SYNCED_COPIES or rel in GENERATED
            or ext in ext_to_lang or ext in DOC_EXT or ext in DATA_EXT
        )
        if not relevant:
            continue
        top = rel.split('/', 1)[0]
        if ext in ext_to_lang and top not in {'live', 'desktop', 'tools', 'ue5'}:
            continue
        n = count_lines(full)
        if rel in SYNCED_COPIES:
            copies[0] += n
            copies[1] += 1
            continue
        if rel in GENERATED:
            generated[0] += n
            generated[1] += 1
            continue
        if ext in ext_to_lang:
            b = by_lang[ext_to_lang[ext]]
            b[0] += n
            b[1] += 1
        elif ext in DOC_EXT:
            docs[0] += n
            docs[1] += 1
        elif ext in DATA_EXT:
            data[0] += n
            data[1] += 1

    return by_lang, generated, docs, data, copies


def render_roadmap_block(by_lang, generated, docs, data, copies, ver: str) -> str:
    code_lines = sum(v[0] for v in by_lang.values())
    code_files = sum(v[1] for v in by_lang.values())
    grand = code_lines + generated[0] + docs[0] + data[0]
    grand_files = code_files + generated[1] + docs[1] + data[1]

    rows = []
    for name, _exts, what in LANGS:
        lines, files = by_lang[name]
        if lines > 0:
            rows.append((name, lines, files, what))
    rows.sort(key=lambda r: -r[1])

    out = [
        '<!-- LINECOUNT:START -->',
        '',
        f'## Line count — v{ver}',
        '',
        '*Regenerated every version by `tools/linecount.py --write`, in this spot — and mirrored verbatim on the final Title Splash page (`WHAT THIS IS MADE OF`).*',
        '',
        '| Language | Lines | Files | What it is |',
        '|---|---:|---:|---|',
    ]
    for name, lines, files, what in rows:
        out.append(f'| **{name}** | {lines:,} | {files} | {what} |')
    out.append('| | | | |')
    out.append(f'| **HAND-WRITTEN CODE** | **{code_lines:,}** | **{code_files}** | every language above |')
    out.append('')
    out.append('| Also in the tree | Lines | Files | |')
    out.append('|---|---:|---:|---|')
    out.append(f'| Generated source | {generated[0]:,} | {generated[1]} | `live/src/linecount.js`, generated by `tools/linecount.py` |')
    out.append(f'| Documentation | {docs[0]:,} | {docs[1]} | ROADMAP, AGENTS, CHANGELOG & UE5 notes |')
    out.append(f'| Data & config | {data[0]:,} | {data[1]} | `package.json`, `polyitch.toml`, `TidalGenesis.uproject`, UE5 CSV datatables |')
    out.append('')
    out.append(f'**GRAND TOTAL: {grand:,} lines** across {grand_files} files.')
    out.append('')
    out.append(
        'Not counted: `live/vendor/three.module.min.js` (Three.js, vendored verbatim), `original rosebud version/`, and binary art/audio/WASM/data packs. '
        f'The C99 kernel is counted **once**, though compiled twice — its byte-identical synced copy under `ue5/` ({copies[0]:,} lines) is not double-counted.'
    )
    out.append('')
    out.append('<!-- LINECOUNT:END -->')
    return '\n'.join(out)


def write_linecount_js(by_lang, generated, docs, data, copies, ver: str):
    code_lines = sum(v[0] for v in by_lang.values())
    code_files = sum(v[1] for v in by_lang.values())
    rows = []
    for name, _exts, what in LANGS:
        lines, files = by_lang[name]
        if lines > 0:
            rows.append((name, lines, files, what))
    rows.sort(key=lambda r: -r[1])

    def js_esc(t: str) -> str:
        return t.replace('\\', '\\\\').replace("'", "\\'")

    dest = ROOT / 'live' / 'src' / 'linecount.js'
    dest.parent.mkdir(parents=True, exist_ok=True)
    gen_lines = generated[0] if generated[0] > 0 else (18 + len(rows))
    gen_files = max(1, generated[1])
    grand = code_lines + gen_lines + docs[0] + data[0]
    grand_files = code_files + gen_files + docs[1] + data[1]

    out = [
        '// ' + '=' * 74,
        '// THE TALLY — GENERATED by tools/linecount.py --write. Do not hand-edit.',
        '// Written in the same pass that refreshes ROADMAP.md so the document and',
        '// the final Splash page ("WHAT THIS IS MADE OF") can never drift apart.',
        '// ' + '=' * 74,
        '',
        f"export const TALLY_VERSION = '{js_esc(ver)}';",
        'export const TALLY_ROWS = [',
    ]
    for name, lines, files, what in rows:
        out.append(f"  {{ lang: '{js_esc(name)}', lines: {lines}, files: {files}, what: '{js_esc(what)}' }},")
    out.append('];')
    out.append('')
    out.append('export const TALLY_TOTALS = {')
    out.append(f'  codeLines: {code_lines}, codeFiles: {code_files},')
    out.append(f'  generated: {gen_lines}, docs: {docs[0]}, data: {data[0]},')
    out.append(f'  ue5SyncedC99: {copies[0]},')
    out.append(f'  grand: {grand}, grandFiles: {grand_files},')
    out.append('};')
    out.append('')
    dest.write_text('\n'.join(out), encoding='utf-8', newline='\n')
    return len(out), len(rows)


def main():
    write_flag = '--write' in sys.argv
    print_flag = '--print' in sys.argv
    ver = read_version()

    if write_flag:
        by_lang, generated, docs, data, copies = gather()
        write_linecount_js(by_lang, generated, docs, data, copies, ver)
        by_lang, generated, docs, data, copies = gather()
        write_linecount_js(by_lang, generated, docs, data, copies, ver)
    else:
        by_lang, generated, docs, data, copies = gather()

    block = render_roadmap_block(by_lang, generated, docs, data, copies, ver)
    roadmap = ROOT / 'ROADMAP.md'

    if write_flag and roadmap.exists():
        text = roadmap.read_text(encoding='utf-8')
        new_text, count = re.subn(
            r'<!-- LINECOUNT:START -->.*?<!-- LINECOUNT:END -->',
            block,
            text,
            flags=re.DOTALL,
        )
        if count == 0:
            new_text = block + '\n\n' + text
        roadmap.write_text(new_text, encoding='utf-8', newline='\n')

    if print_flag:
        print(block)
        return

    code_lines = sum(v[0] for v in by_lang.values())
    code_files = sum(v[1] for v in by_lang.values())
    grand = code_lines + generated[0] + docs[0] + data[0]

    # Verify sync if not writing
    if not write_flag:
        lc_js = (ROOT / 'live' / 'src' / 'linecount.js').read_text(encoding='utf-8')
        m = re.search(r'codeLines:\s*(\d+)', lc_js)
        if not m or int(m.group(1)) != code_lines:
            print(f'LINECOUNT DRIFT: live/src/linecount.js has {m.group(1) if m else "?"} vs disk {code_lines} — run python tools/linecount.py --write')
            sys.exit(1)

    ordered = sorted(((n, v[0]) for n, v in by_lang.items() if v[0] > 0), key=lambda kv: -kv[1])
    top = ', '.join(f'{n} {c:,}' for n, c in ordered[:6])
    print(f'LINECOUNT OK v{ver}: {code_lines:,} code lines ({code_files} files) | grand {grand:,} | {top}')


if __name__ == '__main__':
    main()
