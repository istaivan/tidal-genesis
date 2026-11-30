#!/usr/bin/env python3
"""tools/build_steam_art.py — Generate ALL 15 Exact-Pixel Steam Store Capsules, Library Assets & 1080p Screenshots."""
import subprocess
from pathlib import Path

ROOT  = Path(__file__).resolve().parent.parent
VER   = (ROOT / 'VERSION').read_text(encoding='utf-8').strip()
PROMO = ROOT / 'promo' / f'v{VER}'
STEAM = PROMO / 'steam'
STEAM.mkdir(parents=True, exist_ok=True)


def render_crop_contain(src: Path, dst: Path, w: int, h: int):
    fc = (
        f"[0:v]split[fg][bg];"
        f"[bg]scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},boxblur=24:1,eq=brightness=-0.16[b];"
        f"[fg]scale={w}:{h}:force_original_aspect_ratio=decrease:flags=lanczos[f];"
        f"[b][f]overlay=(W-w)/2:(H-h)/2[v]"
    )
    cmd = ['ffmpeg', '-y', '-i', str(src), '-filter_complex', fc, '-map', '[v]', '-frames:v', '1', str(dst)]
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f'ffmpeg failed for {dst.name}: {r.stderr[-400:]}')


def main():
    title     = PROMO / 'still_01_title.png'
    astrolabe = PROMO / 'still_02_astrolabe_loop.png'
    cryo      = PROMO / 'still_05_cryo_ocean.png'
    codex     = PROMO / 'still_07_field_codex.png'
    shard     = PROMO / 'still_08_shard_passages.png'
    evo       = PROMO / 'still_10_evolution_picker.png'
    gasgiant  = PROMO / 'still_11_chromatic_vanallen.png'

    for req in [title, astrolabe, cryo, codex, shard, evo, gasgiant]:
        if not req.exists():
            raise SystemExit(f'Missing source still: {req}')

    capsules = [
        (title,     'header_capsule_920x430.png',       920,  430),
        (title,     'small_capsule_462x174.png',        462,  174),
        (title,     'main_capsule_1232x706.png',       1232,  706),
        (gasgiant,  'vertical_capsule_748x896.png',     748,  896),
        (title,     'library_capsule_600x900.png',      600,  900),
        (gasgiant,  'library_header_920x430.png',       920,  430),
        (gasgiant,  'library_hero_3840x1240.png',      3840, 1240),
        (title,     'library_logo_1280x720.png',       1280,  720),
        (astrolabe, 'page_background_1438x810.png',    1438,  810),
        (title,     'community_icon_184x184.png',       184,  184),
    ]
    for src, name, w, h in capsules:
        render_crop_contain(src, STEAM / name, w, h)

    shots = [
        (cryo,     'screenshot_01_cryo_ocean_networks_1920x1080.png'),
        (shard,    'screenshot_02_shard_world_carved_passages_1920x1080.png'),
        (codex,    'screenshot_03_field_codex_astrolabe_1920x1080.png'),
        (evo,      'screenshot_04_genesis_evolution_picker_1920x1080.png'),
        (gasgiant, 'screenshot_05_chromatic_giant_van_allen_1920x1080.png'),
    ]
    for src, name in shots:
        render_crop_contain(src, STEAM / name, 1920, 1080)

    print(f'STEAM ART PASS v{VER}: 15 exact-pixel Steam assets written to {STEAM}')


if __name__ == '__main__':
    main()
