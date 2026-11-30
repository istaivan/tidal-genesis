// tools/wasm/test_tidal_kernel.mjs — Bit-exact parity verifier across all 5 WASM backends
// (C99, Zig, Rust, WAT, D) against JS twins in live/tidal-kernel.js + UE5 C99 byte-identity check!
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const WASM_DIR = path.join(ROOT, 'live', 'wasm');

// Load JS twins cleanly via VM context (no fetch)
const ctx = { window: {}, globalThis: {} };
ctx.window = ctx;
ctx.globalThis = ctx;
vm.runInNewContext(fs.readFileSync(path.join(ROOT, 'live', 'tidal-kernel.js'), 'utf8'), ctx);
const T = ctx.TIDAL_KERNEL.jsTwins;

async function loadWasm(name) {
  const bytes = fs.readFileSync(path.join(WASM_DIR, name));
  const { instance } = await WebAssembly.instantiate(bytes, {});
  return instance.exports;
}

const c99  = await loadWasm('tidal_kernel.wasm');
const zig  = await loadWasm('tidal_zig.wasm');
const rust = await loadWasm('tidal_rust.wasm');
const wat  = await loadWasm('tidal_wat.wasm');
const dmod = await loadWasm('tidal_d.wasm');

let checks = 0;
function eq(label, got, exp) {
  checks++;
  if (got !== exp) {
    throw new Error(`PARITY FAIL [${label}]: wasm=${got} !== js=${exp}`);
  }
}

// 1. C99 parity (all 15 exports)
for (const [p, r, c] of [[95,3,100],[78,5,0],[72,2,0],[50,1,1600],[40,1,200]]) {
  eq(`c99.mastery(${p},${r},${c})`, c99.tidal_mastery_stars(p, r, c) >>> 0, T.mastery_stars(p, r, c));
}
eq('c99.dam_shelter', c99.tidal_dam_shelter_x100() >>> 0, T.dam_shelter_x100());
eq('c99.continent_speed', c99.tidal_continent_speed_x100() >>> 0, T.continent_speed_x100());
eq('c99.passage_radius', c99.tidal_passage_radius_x1000() >>> 0, T.passage_radius_x1000());
eq('c99.continent_repulse', c99.tidal_continent_repulse_x100() >>> 0, T.continent_repulse_x100());
eq('c99.world_count', c99.tidal_world_count() >>> 0, T.world_count());
eq('c99.moon_count', c99.tidal_moon_count() >>> 0, T.moon_count());
eq('c99.strength_levels', c99.tidal_strength_levels() >>> 0, T.strength_levels());
for (let s = 0; s <= 6; s++) eq(`c99.backlash(${s})`, c99.tidal_backlash_x100(s) >>> 0, T.backlash_x100(s));
for (let w = 0; w <= 9; w++) eq(`c99.continent_count(${w})`, c99.tidal_continent_count(w) >>> 0, T.continent_count(w));
for (const d of [-1000, -450, 0, 500, 950]) {
  for (const bi of [55, 100, 160, 220, 300]) {
    for (const fl of [0, 35, 90]) {
      eq(`c99.solar_temp(${d},${bi},${fl})`, c99.tidal_solar_temp_x1000(d, bi, fl) >>> 0, T.solar_temp_x1000(d, bi, fl));
    }
  }
}
for (const tide of [100, 500, 900]) {
  for (const sh of [-70, 0, 45, 95]) {
    eq(`c99.safe_min(${tide},${sh})`, c99.tidal_safe_min_x1000(320, tide, sh) >>> 0, T.safe_min_x1000(320, tide, sh));
    eq(`c99.safe_max(${tide},${sh})`, c99.tidal_safe_max_x1000(680, tide, sh) >>> 0, T.safe_max_x1000(680, tide, sh));
  }
}
// Crucial monotonicity check: EASY (-70) MUST be WIDER than NORMAL (0) MUST be WIDER than BRUTAL (+95)!
const easyW = (c99.tidal_safe_max_x1000(680, 500, -70) - c99.tidal_safe_min_x1000(320, 500, -70));
const normW = (c99.tidal_safe_max_x1000(680, 500, 0)   - c99.tidal_safe_min_x1000(320, 500, 0));
const brutW = (c99.tidal_safe_max_x1000(680, 500, 95)  - c99.tidal_safe_min_x1000(320, 500, 95));
if (!(easyW > normW && normW > brutW)) throw new Error(`DIFFICULTY BAND MONOTONICITY FAIL: ${easyW} > ${normW} > ${brutW}`);
for (let a = 0; a <= 6; a++) eq(`c99.syzygy(${a})`, c99.tidal_syzygy_amp_x100(a, 5) >>> 0, T.syzygy_amp_x100(a, 5));
for (const [al, pk, r, ov, cb, sb] of [[20,20,1,0,100,50],[18,20,3,2,150,0],[10,20,2,1,50,25],[4,20,4,0,0,0]]) {
  eq(`c99.round_score(${al}/${pk})`, c99.tidal_round_score(al, pk, r, ov, cb, sb) | 0, T.round_score(al, pk, r, ov, cb, sb));
}
for (const lm of [-1400, -700, -200, 0, 400, 900, 1500]) {
  for (const td of [100, 500, 900]) {
    eq(`c99.jet(${lm},${td})`, c99.tidal_jet_stream_x1000(lm, td) | 0, T.jet_stream_x1000(lm, td));
  }
}
for (const mhp of [0, 5, 35, 100, 280]) {
  for (const tier of [0, 1, 2, 3]) {
    eq(`c99.repair(${mhp},${tier})`, c99.tidal_repair_cost(mhp, tier) >>> 0, T.repair_cost(mhp, tier));
  }
}

// 2. Zig parity
for (const t of [0, 1, 2]) for (const p of [0, 5, 20]) for (const m of [0, 500, 1000]) {
  eq(`zig.pull(${t},${p},${m})`, zig.zig_network_pull_x1000(t, p, m) >>> 0, T.zig_network_pull_x1000(t, p, m));
}
for (let t = 0; t <= 4; t++) eq(`zig.hardness(${t})`, zig.zig_colony_hardness_div_x100(t) >>> 0, T.zig_colony_hardness_div_x100(t));
for (const c of [-1000, -500, 0, 500, 1000]) eq(`zig.p2(${c})`, zig.zig_legendre_p2_x1000(c) | 0, T.zig_legendre_p2_x1000(c));
for (const m of [0, 350, 1000]) for (const f of [0, 1]) eq(`zig.leth(${m},${f})`, zig.zig_morale_lethality_x100(m, f) >>> 0, T.zig_morale_lethality_x100(m, f));
for (const td of [100, 500, 950]) for (const bt of [200, 800]) for (const nt of [0, 1, 2]) {
  eq(`zig.flux(${td},${bt},${nt})`, zig.zig_fluid_flux_x1000(td, bt, 1200, nt) >>> 0, T.zig_fluid_flux_x1000(td, bt, 1200, nt));
}

// 3. Rust parity
for (const s of [0, 1, 0xDEADBEEF, 0x12345678]) eq(`rust.seed(${s})`, rust.rust_seed_step(s) >>> 0, T.rust_seed_step(s));
for (const l of [0, 880, 1000, 1300, 1571]) for (const b of [100, 135]) eq(`rust.rad(${l},${b})`, rust.rust_van_allen_rad_x1000(l, b) >>> 0, T.rust_van_allen_rad_x1000(l, b));
for (const mask of [0, 1, 2, 4, 32, 39]) for (const g of [0, 1]) for (const r of [0, 1]) {
  eq(`rust.evo(${mask},${g},${r})`, rust.rust_evolution_shield_x100(mask, g, r) >>> 0, T.rust_evolution_shield_x100(mask, g, r));
}
for (const d of [0, 100, 250, 400]) for (const p of [0, 1]) eq(`rust.cont(${d},${p})`, rust.rust_continent_slow_x1000(d, 300, p) >>> 0, T.rust_continent_slow_x1000(d, 300, p));
for (let w = 0; w < 8; w++) for (const b of [0, 1]) for (const rf of [0, 1]) {
  eq(`rust.whaz(${w},${b},${rf})`, rust.rust_world_hazard_mul_x100(w, b, rf) >>> 0, T.rust_world_hazard_mul_x100(w, b, rf));
}

// 4. WAT parity
for (const [x,y,z] of [[0,0,0],[15,2,19],[29,29,29],[-1,0,0],[30,0,0]]) eq(`wat.idx(${x},${y},${z})`, wat.wat_voxel_idx(x,y,z)|0, T.wat_voxel_idx(x,y,z));
for (const [x,d] of [[0,-1],[29,1],[15,-20],[28,5]]) eq(`wat.wrap(${x},${d})`, wat.wat_wrap_gx(x,d)|0, T.wat_wrap_gx(x,d));
for (const m of [0, 1, 15, 255, 4095, 65535]) eq(`wat.pop(${m})`, wat.wat_popcount12(m)|0, T.wat_popcount12(m));
for (let s = 0; s <= 5; s++) eq(`wat.babies(${s})`, wat.wat_overpop_babies(s)|0, T.wat_overpop_babies(s));
for (const td of [-50, 0, 250, 500, 750, 1000, 1200]) eq(`wat.flood(${td})`, wat.wat_archipelago_flood_x1000(td)|0, T.wat_archipelago_flood_x1000(td));

// 5. D parity
for (const [a,e,c] of [[26000,150,1000],[33000,400,-1000],[40000,250,0]]) eq(`d.kep(${a},${e},${c})`, dmod.d_kepler_radius_x1000(a,e,c)>>>0, T.d_kepler_radius_x1000(a,e,c));
for (const [m,d] of [[400,26000],[900,18000],[500,45000]]) eq(`d.pull(${m},${d})`, dmod.d_moon_tidal_pull_x1000(m,d)>>>0, T.d_moon_tidal_pull_x1000(m,d));
for (const [t,v,w] of [[0,300,100],[2,850,140],[3,950,200]]) eq(`d.yield(${t},${v},${w})`, dmod.d_colony_yield_x100(t,v,w)>>>0, T.d_colony_yield_x100(t,v,w));
for (const g of [0, 500, 1000]) eq(`d.bathy(${g})`, dmod.d_bathymetry_boost_x1000(g)>>>0, T.d_bathymetry_boost_x1000(g));
for (const v of [0, 120, 350]) for (const s of [100, 140, 180]) for (const f of [0, 45, 95]) {
  eq(`d.magcoh(${v},${s},${f})`, dmod.d_mag_coherence_x1000(v, s, f)>>>0, T.d_mag_coherence_x1000(v, s, f));
}

// 6. Byte-identical UE5 C99 twin check
const cSrc = fs.readFileSync(path.join(ROOT, 'tools', 'wasm', 'tidal_kernel.c'));
const cUe5 = fs.readFileSync(path.join(ROOT, 'ue5', 'Source', 'TidalGenesis', 'Private', 'tidal_kernel.c'));
if (!cSrc.equals(cUe5)) throw new Error('UE5 C99 kernel copy is NOT byte-identical to tools/wasm/tidal_kernel.c!');

console.log(`PARITY OK: 5 WASM backends (C99+Zig+Rust+WAT+D) + UE5 C99 byte-identity verified (${checks} assertions, 0 drift)`);
