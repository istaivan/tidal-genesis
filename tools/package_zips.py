#!/usr/bin/env python3
"""tools/package_zips.py — Build Keep-Forever Release ZIPs for Tidal Genesis v4.00
(itch.zip strictly <1000 files & <500 MB; FULL & ARCHIVE_FULL unrestricted; never overwrites prior versions)."""
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VER = (ROOT / 'VERSION').read_text(encoding='utf-8').strip().replace('.', '_')

SKIP_DIRS = {
    'node_modules', 'dist', '_out', 'promo', 'Intermediate', 'Saved', 'DerivedDataCache',
    '.git', '.vs', '__pycache__', 'original rosebud version',
}
SKIP_EXTS = {'.zip', '.exe', '.mp4', '.pdb'}


def build_zip(out_path: Path, root_dirs, extra_files=None, itch_optimize=False):
    seen = set()
    written = 0
    with zipfile.ZipFile(out_path, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        def add_file(fp: Path, arc: str):
            nonlocal written
            arc_norm = arc.replace('\\', '/').lstrip('/')
            if arc_norm in seen:
                return
            seen.add(arc_norm)
            zf.write(fp, arc_norm)
            written += 1

        for base_rel, prefix in root_dirs:
            base = ROOT / base_rel
            if not base.exists():
                continue
            for p in sorted(base.rglob('*')):
                if not p.is_file():
                    continue
                rel_parts = p.relative_to(ROOT).parts
                if any(part in SKIP_DIRS or part.startswith('steam_depot_') for part in rel_parts):
                    continue
                if p.suffix.lower() in SKIP_EXTS:
                    continue
                if itch_optimize:
                    rel_posix = p.relative_to(base).as_posix()
                    # Desktop Electron uses .opus; Itch.io web uses .ogg primary + .mp3 fallback!
                    if rel_posix.startswith('assets/music/') and p.suffix.lower() == '.opus':
                        continue
                rel = p.relative_to(base).as_posix()
                arc = f'{prefix}/{rel}' if prefix else rel
                add_file(p, arc)

        for ef in (extra_files or []):
            fp = ROOT / ef
            if fp.exists() and fp.is_file():
                add_file(fp, ef)

    with zipfile.ZipFile(out_path, 'r') as zf:
        names = zf.namelist()
        dups = len(names) - len(set(names))
        assert dups == 0, f'DUPLICATE ENTRY IN {out_path.name}: {dups}'
    mb = out_path.stat().st_size / (1024 * 1024)
    if itch_optimize:
        assert written < 1000, f'ITCH FILE CAP EXCEEDED: {written} >= 1000'
        assert mb < 495.0, f'ITCH SIZE CAP EXCEEDED: {mb:.2f} MB >= 500 MB'
    print(f'ZIP OK: {out_path.name} ({written} files, {mb:.2f} MB, dups=0{" [ITCH BUDGET PASS]" if itch_optimize else ""})')


def main():
    extra = [
        'VERSION', 'package.json', 'polyitch.toml', 'ROADMAP.md', 'AGENTS.md',
        'ue5/TidalGenesis.uproject', 'ue5/BUILD_RECEIPT_L3.txt', 'ue5/STEAM_PLAY_REMASTER.md',
    ]
    # 1. Itch.io Web ZIP
    build_zip(ROOT / f'tidal_genesis-v{VER}-itch.zip', [('live', '')], itch_optimize=True)

    # 2. FULL Source + Web + Desktop + UE5 Source & Datatables ZIP
    build_zip(
        ROOT / f'tidal_genesis-v{VER}_FULL.zip',
        [('live', 'live'), ('desktop', 'desktop'), ('tools', 'tools'), ('ue5/Source', 'ue5/Source'), ('ue5/datatables', 'ue5/datatables'), ('ue5/Config', 'ue5/Config')],
        extra_files=extra,
    )

    # 3. ARCHIVE_FULL ZIP (includes compiled UE5 L3 DLL!)
    build_zip(
        ROOT / f'tidal_genesis-v{VER}_ARCHIVE_FULL.zip',
        [('live', 'live'), ('desktop', 'desktop'), ('tools', 'tools'), ('ue5/Source', 'ue5/Source'), ('ue5/datatables', 'ue5/datatables'), ('ue5/Config', 'ue5/Config'), ('ue5/Binaries', 'ue5/Binaries')],
        extra_files=extra,
    )


if __name__ == '__main__':
    main()
