#!/usr/bin/env python3
"""tools/wasm/build_wasm.py — Build all 5 polyitch WASM kernels (C99, Zig, Rust, WAT, D)
   and sync byte-identical C99 kernel into ue5/Source/TidalGenesis/Private/tidal_kernel.c."""
import shutil, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
WASM_SRC = ROOT / "tools" / "wasm"
OUT = ROOT / "live" / "wasm"
OUT.mkdir(parents=True, exist_ok=True)

def run(cmd, label):
    print(f"[BUILD {label}] {' '.join(str(x) for x in cmd)}")
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode != 0:
        print(r.stdout)
        print(r.stderr)
        raise SystemExit(f"FAILED: {label} (rc={r.returncode})")

# 1. C99 (clang --target=wasm32)
clang = shutil.which("clang") or r"C:\Program Files\LLVM\bin\clang.exe"
run([
    clang, "--target=wasm32", "-O3", "-nostdlib",
    "-Wl,--no-entry", "-Wl,--export-all",
    str(WASM_SRC / "tidal_kernel.c"),
    "-o", str(OUT / "tidal_kernel.wasm"),
], "C99")

# 2. Zig
zig = r"D:\toolchains\zig\zig.exe"
run([
    zig, "build-exe", "-target", "wasm32-freestanding", "-O", "ReleaseSmall",
    "-fno-entry", "--export=zig_network_pull_x1000", "--export=zig_colony_hardness_div_x100",
    "--export=zig_legendre_p2_x1000", "--export=zig_morale_lethality_x100",
    "--export=zig_fluid_flux_x1000",
    str(WASM_SRC / "tidal_zig.zig"),
    f"-femit-bin={OUT / 'tidal_zig.wasm'}",
], "Zig")

# 3. Rust
rustc = shutil.which("rustc") or r"C:\Users\exede\.cargo\bin\rustc.exe"
run([
    rustc, "--target", "wasm32-unknown-unknown", "--crate-type=cdylib", "-C", "opt-level=z",
    str(WASM_SRC / "tidal_rust.rs"),
    "-o", str(OUT / "tidal_rust.wasm"),
], "Rust")

# 4. WAT (wat2wasm)
wat2wasm = shutil.which("wat2wasm") or r"C:\Users\exede\.cargo\bin\wat2wasm.exe"
run([
    wat2wasm, str(WASM_SRC / "tidal_wat.wat"),
    "-o", str(OUT / "tidal_wat.wasm"),
], "WAT")

# 5. D (ldc2 -betterC -> wasm32 object + wasm-ld)
ldc2 = r"D:\toolchains\ldc2-1.42.0-windows-x64\bin\ldc2.exe"
wasm_ld = shutil.which("wasm-ld") or r"C:\Program Files\LLVM\bin\wasm-ld.exe"
d_obj = WASM_SRC / "_tidal_d.o"
run([
    ldc2, "-mtriple=wasm32-unknown-unknown-wasm", "-betterC", "-O3", "-c",
    str(WASM_SRC / "tidal_d.d"),
    f"-of={d_obj}",
], "D-compile")
run([
    wasm_ld, "--no-entry", "--export-all", "--allow-undefined",
    str(d_obj), "-o", str(OUT / "tidal_d.wasm"),
], "D-link")
if d_obj.exists():
    d_obj.unlink()

# Sync byte-identical C99 kernel into UE5 Private/
ue5_c = ROOT / "ue5" / "Source" / "TidalGenesis" / "Private" / "tidal_kernel.c"
if ue5_c.parent.exists():
    shutil.copyfile(WASM_SRC / "tidal_kernel.c", ue5_c)
    assert (WASM_SRC / "tidal_kernel.c").read_bytes() == ue5_c.read_bytes()
    print(f"[SYNC] Byte-identical C99 kernel synced to {ue5_c}")

for name in ("tidal_kernel.wasm", "tidal_zig.wasm", "tidal_rust.wasm", "tidal_wat.wasm", "tidal_d.wasm"):
    sz = (OUT / name).stat().st_size
    print(f"  OK {name:20s} {sz:6,d} B")
print("ALL 5 POLYITCH WASM KERNELS BUILT OK")
