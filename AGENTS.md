# AGENTS — working on Tidal Genesis (v4.00)

Read `ROADMAP.md` first (the line-count block, forensic audit, and standing rules).

- Additive only; keep-forever on every prior ZIP, EXE, and `original rosebud version/`. Never overwrite or delete prior releases (`Tidal_Genesis_1_57..2_48.zip`, `tidal_genesis-v2_60-*.zip`).
- Bump `VERSION` (and `live/version.js`, `package.json`) by `0.01 × magnitude` and log the arithmetic in `ROADMAP.md`.
- Every 5-language WASM kernel export (`C99`, `Zig`, `Rust`, `WAT`, `D`) has a bit-exact JS twin in `live/tidal-kernel.js`; run `node tools/wasm/test_tidal_kernel.mjs` after touching any kernel.
- `tools/wasm/tidal_kernel.c` is synced byte-identically to `ue5/Source/TidalGenesis/Private/tidal_kernel.c` (`tools/wasm/test_tidal_kernel.mjs` verifies byte identity).
- After changing code: run `python tools/linecount.py --write` so `ROADMAP.md` and `live/src/linecount.js` (final Splash page `WHAT THIS IS MADE OF`) stay 100% locked together.
- Zero external CDN dependencies in `live/index.html` — Three.js is vendored locally (`live/vendor/three.module.min.js`) and SFX/ambient run on pure offline WebAudio + `abyssal_hall_ir.wav`.
- Music uses Douglas P. Stoothoff's calm ambient/oceanic originals (32 tracks) + 6 Baroque Moog synthesizer pieces (38 total), mixed gently (`0.22` default + `-4.5 dB` SFX ducking) so spatial SFX (`0.88`) always remain clearly louder than music.
- Heavy work (battery, Chrome CDP, Electron packaging, video capture) runs through `python "D:/dps phaser projects/tools/gentle.py"`; relay every `GENTLE-RELEASE RAM before X GB available -> after Y GB available` line verbatim in chat.
