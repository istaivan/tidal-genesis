// live/tidal-kernel.js — Tidal Genesis v4.00 5-Language Polyitch Kernel Surface + JS Twins
// Loads C99, Zig, Rust, WAT, and D WebAssembly modules asynchronously via fetch/WebAssembly,
// while providing synchronous bit-exact JS twins from frame 0 so the game never blocks or fails.
// Keeps every v2.60 export signature untouched (additive only) and syncs with ue5/Source/TidalGenesis/Private/tidal_kernel.c.

(() => {
  const jsTwins = {
    // ── C99 Canonical Kernel Twins ─────────────────────────────────────────
    mastery_stars(avgSurvivalPct, rounds, creditsEarned) {
      const p = avgSurvivalPct >>> 0, r = rounds >>> 0, c = creditsEarned >>> 0;
      if ((p >= 90 && r >= 3) || (p >= 75 && r >= 5)) return 3;
      if ((p >= 70 && r >= 2) || c >= 1500) return 2;
      return 1;
    },
    dam_shelter_x100() { return 65; },
    continent_speed_x100() { return 45; },
    passage_radius_x1000() { return 110; },
    continent_repulse_x100() { return 90; },
    world_count() { return 8; },
    moon_count() { return 6; },
    strength_levels() { return 5; },
    backlash_x100(strength) {
      const table = [0, 0, 10, 30, 70];
      const s = strength >>> 0;
      return table[s < 5 ? s : 4];
    },
    continent_count(worldIndex) {
      const table = [0, 3, 5, 4, 6, 0, 0, 0];
      const w = worldIndex >>> 0;
      return table[w < 8 ? w : 0];
    },
    solar_temp_x1000(dotX1000, burnIntensityX100, surgeX100) {
      let d = dotX1000 | 0;
      if (d < -1000) d = -1000;
      if (d > 1000) d = 1000;
      const t = Math.trunc((d + 1000) / 2);
      let bi = burnIntensityX100 | 0;
      if (bi < 40) bi = 40;
      if (bi > 350) bi = 350;
      const shift = Math.trunc(((bi - 100) * 65) / 100);
      const flare = Math.trunc(((surgeX100 | 0) * (t > 400 ? (t - 400) : 0)) / 1000);
      let res = t + shift + flare;
      if (res < 0) res = 0;
      if (res > 1000) res = 1000;
      return res >>> 0;
    },
    safe_min_x1000(baseMinX1000, tideX1000, diffShrinkX1000) {
      const delta = Math.trunc(((tideX1000 | 0) - 500) * 22 / 100);
      let v = (baseMinX1000 | 0) - delta + (diffShrinkX1000 | 0);
      if (v < 80) v = 80;
      if (v > 470) v = 470;
      return v >>> 0;
    },
    safe_max_x1000(baseMaxX1000, tideX1000, diffShrinkX1000) {
      const delta = Math.trunc(((tideX1000 | 0) - 500) * 18 / 100);
      let v = (baseMaxX1000 | 0) + delta - (diffShrinkX1000 | 0);
      if (v < 530) v = 530;
      if (v > 920) v = 920;
      return v >>> 0;
    },
    syzygy_amp_x100(alignedMoons, totalMoons) {
      const a = alignedMoons >>> 0, tot = totalMoons >>> 0;
      if (tot === 0 || a <= 1) return 100;
      let amp = 100 + (a - 1) * 24;
      if (a >= tot && tot >= 3) amp += 15;
      return amp > 185 ? 185 : amp;
    },
    round_score(alive, peak, roundNum, overpopBonus, colonyBonus, syzygyBonus) {
      const al = alive >>> 0, pk = peak >>> 0;
      if (pk === 0) return 0;
      const pct = Math.trunc((al * 10000) / pk);
      let base = 0;
      if      (pct >= 10000) base = 1000;
      else if (pct >= 9500)  base = 700 + Math.trunc((pct - 9500) * 300 / 500);
      else if (pct >= 8500)  base = 350 + Math.trunc((pct - 8500) * 350 / 1000);
      else if (pct >= 7500)  base = 200 + Math.trunc((pct - 7500) * 150 / 1000);
      else if (pct >= 6000)  base = 100 + Math.trunc((pct - 6000) * 100 / 1500);
      else if (pct >= 5000)  base = 60  + Math.trunc((pct - 5000) * 40 / 1000);
      else if (pct >= 4000)  base = 30  + Math.trunc((pct - 4000) * 30 / 1000);
      else if (pct >= 3000)  base = 10  + Math.trunc((pct - 3000) * 20 / 1000);
      else                   base = -Math.trunc((3000 - pct) * 250 / 10000);
      const rmult = 100 + ((roundNum > 0 ? (roundNum - 1) : 0) * 25);
      const scaled = Math.trunc((base * rmult) / 100);
      return scaled - (overpopBonus * 8) + (colonyBonus | 0) + (syzygyBonus | 0);
    },
    jet_stream_x1000(latMrad, tideX1000) {
      let c = latMrad | 0;
      if (c < -1571) c = -1571;
      if (c > 1571) c = 1571;
      const absLat = c < 0 ? -c : c;
      const band = Math.trunc(absLat / 350);
      const sign = (band & 1) ? -1 : 1;
      let shear = (tideX1000 | 0) - 500;
      if (shear < 0) shear = -shear;
      const base = band === 0 ? 420 : band === 1 ? 760 : band === 2 ? 640 : 320;
      let speed = base + Math.trunc((shear * 800) / 500);
      if (speed > 1500) speed = 1500;
      return sign * speed;
    },
    repair_cost(missingHp, tier) {
      const m = missingHp >>> 0;
      if (m === 0) return 0;
      const t = Math.min(3, tier >>> 0);
      const mult = 45 + t * 15;
      const cost = Math.trunc((m * mult + 99) / 100);
      return cost < 10 ? 10 : cost;
    },

    // ── Zig Kernel Twins ──────────────────────────────────────────────────
    zig_network_pull_x1000(tier, placements, moraleX1000) {
      const t = tier > 2 ? 2 : (tier >>> 0);
      const tierMul = t === 0 ? 1000 : t === 1 ? 1500 : 2200;
      const affBonus = Math.min(600, (placements >>> 0) * 40);
      const affinity = 1000 + affBonus;
      const m = Math.min(1000, moraleX1000 >>> 0);
      const suscept = 1000 + Math.trunc(((1000 - m) * 1500) / 1000);
      const step1 = Math.trunc((tierMul * affinity) / 1000);
      return Math.trunc((step1 * suscept) / 1000);
    },
    zig_colony_hardness_div_x100(tier) {
      return [100, 150, 250, 420][Math.min(3, tier >>> 0)];
    },
    zig_legendre_p2_x1000(cosThetaX1000) {
      let c = cosThetaX1000 | 0;
      if (c < -1000) c = -1000;
      if (c > 1000) c = 1000;
      const c2 = Math.trunc((c * c) / 1000);
      return Math.trunc((3 * c2 - 1000) / 2);
    },
    zig_morale_lethality_x100(moraleX1000, isFrozen) {
      const m = Math.min(1000, moraleX1000 >>> 0);
      const baseMul = 100 + Math.trunc(((1000 - m) * 300) / 1000);
      return isFrozen ? Math.trunc((baseMul * 150) / 100) : baseMul;
    },
    zig_fluid_flux_x1000(tideX1000, bathyX1000, resX1000, netTier) {
      const td = Math.min(1000, tideX1000 >>> 0);
      const bt = Math.min(1000, bathyX1000 >>> 0);
      const rs = Math.max(500, Math.min(2500, resX1000 >>> 0));
      const t = Math.min(2, netTier >>> 0);
      const tierBoost = t === 0 ? 100 : t === 1 ? 122 : 145;
      const base = Math.trunc((td * 650) / 1000) + Math.trunc((bt * rs) / 2800);
      const scaled = Math.trunc((base * tierBoost) / 100);
      return Math.max(150, Math.min(1450, scaled));
    },

    // ── Rust Kernel Twins ─────────────────────────────────────────────────
    rust_seed_step(state) {
      const s = ((state >>> 0) + 0x6D2B79F5) >>> 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s) >>> 0;
      t = ((t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t) >>> 0;
      return (t ^ (t >>> 14)) >>> 0;
    },
    rust_van_allen_rad_x1000(absLatMrad, stormBoostX100) {
      const THRESH = 880, POLE = 1571;
      const lat = absLatMrad >>> 0;
      if (lat <= THRESH) return 0;
      const clamped = Math.min(POLE, lat);
      const depth = Math.trunc(((clamped - THRESH) * 1000) / (POLE - THRESH));
      const target = BigInt(depth) * BigInt(depth) * BigInt(depth) / 1000n;
      let x = target;
      if (x > 0n) {
        let y = (x + 1n) >> 1n;
        while (y < x) { x = y; y = (x + target / x) >> 1n; }
      }
      const boost = Math.max(100, stormBoostX100 >>> 0);
      return Math.min(1000, Math.trunc((Number(x) * boost) / 100));
    },
    rust_evolution_shield_x100(traitMask, isGas, isRadiation) {
      let mul = 100;
      if (isRadiation) {
        if (traitMask & (1 << 2)) mul = Math.trunc((mul * 65) / 100);
      } else if (isGas) {
        if (traitMask & (1 << 1)) mul = Math.trunc((mul * 75) / 100);
      } else {
        if (traitMask & (1 << 0)) mul = Math.trunc((mul * 78) / 100);
      }
      if (traitMask & (1 << 5)) mul = Math.trunc((mul * 85) / 100);
      return Math.max(30, mul);
    },
    rust_continent_slow_x1000(distMrad, radiusMrad, hasPassage) {
      const d = distMrad >>> 0, r = radiusMrad >>> 0;
      if (r === 0 || d >= r) return 1000;
      if (hasPassage) return 920;
      const depth = 1000 - Math.trunc((d * 1000) / r);
      return 450 + Math.trunc((550 * (1000 - depth)) / 2000);
    },
    rust_world_hazard_mul_x100(worldIdx, isBurn, nearRefuge) {
      const w = worldIdx >>> 0;
      if (w === 3) return isBurn ? 70 : 145;
      if (w === 4) return nearRefuge ? 65 : 130;
      if (w === 2) return nearRefuge ? 75 : 100;
      if (w === 6) return nearRefuge ? 65 : 100;
      if (w === 0) return nearRefuge ? 82 : 100;
      return 100;
    },

    // ── WAT Kernel Twins ──────────────────────────────────────────────────
    wat_voxel_idx(gx, gy, gz) {
      if (gx < 0 || gx >= 30 || gy < 0 || gy >= 30 || gz < 0 || gz >= 30) return -1;
      return gx + 30 * (gy + 30 * gz);
    },
    wat_wrap_gx(gx, delta) {
      return (((gx + delta) % 30) + 30) % 30;
    },
    wat_popcount12(mask) {
      let v = mask & 4095, c = 0;
      while (v) { c += v & 1; v >>>= 1; }
      return c;
    },
    wat_overpop_babies(strength) {
      if (strength <= 1) return 0;
      if (strength === 2) return 1;
      if (strength === 3) return 2;
      return 4;
    },
    wat_archipelago_flood_x1000(tide) {
      let t = tide | 0;
      if (t < 0) t = 0;
      if (t > 1000) t = 1000;
      return 1120 - Math.trunc((t * 420) / 1000);
    },

    // ── D Kernel Twins ────────────────────────────────────────────────────
    d_kepler_radius_x1000(aX1000, eX1000, cosEX1000) {
      let c = cosEX1000 | 0;
      if (c < -1000) c = -1000;
      if (c > 1000) c = 1000;
      let factor = 1000 - Math.trunc(((eX1000 >>> 0) * c) / 1000);
      if (factor < 200) factor = 200;
      return Math.trunc(((aX1000 >>> 0) * factor) / 1000) >>> 0;
    },
    d_moon_tidal_pull_x1000(massX1000, distX1000) {
      let d = distX1000 >>> 0;
      if (d < 5000) d = 5000;
      const num = BigInt(massX1000 >>> 0) * 85000000n;
      const den = BigInt(d) * BigInt(d);
      const res = num / den;
      return res > 10000n ? 10000 : Number(res);
    },
    d_colony_yield_x100(tier, ventX1000, worldMultX100) {
      const t = Math.min(3, tier >>> 0);
      const base = 200 + t * 65;
      const ventBonus = (ventX1000 >>> 0) > 600 ? Math.trunc(((ventX1000 >>> 0) - 600) / 10) : 0;
      const wm = Math.max(80, worldMultX100 >>> 0);
      return Math.trunc(((base + ventBonus) * wm) / 100);
    },
    d_bathymetry_boost_x1000(geoX1000) {
      const g = Math.min(1000, geoX1000 >>> 0);
      return 850 + Math.trunc((g * 350) / 1000);
    },
    d_mag_coherence_x1000(velAbsX1000, syzygyAmpX100, flareX100) {
      const v = Math.min(500, velAbsX1000 >>> 0);
      const sa = syzygyAmpX100 >>> 0;
      const s = sa > 100 ? (sa - 100) : 0;
      const f = Math.min(100, flareX100 >>> 0);
      const drop = v + s * 3 + f * 3;
      return drop >= 750 ? 250 : (1000 - drop);
    },
  };

  const sources = { c99: 'js-twin', zig: 'js-twin', rust: 'js-twin', wat: 'js-twin', d: 'js-twin' };
  const wasmExports = { c99: null, zig: null, rust: null, wat: null, d: null };

  const api = {
    VERSION: '4.50',
    sources,
    jsTwins,
    wasmReady: false,

    // C99 surface
    mastery_stars: (p, r, c) => (wasmExports.c99 ? wasmExports.c99.tidal_mastery_stars(p, r, c) >>> 0 : jsTwins.mastery_stars(p, r, c)),
    dam_shelter_x100: () => (wasmExports.c99 ? wasmExports.c99.tidal_dam_shelter_x100() >>> 0 : jsTwins.dam_shelter_x100()),
    continent_speed_x100: () => (wasmExports.c99 ? wasmExports.c99.tidal_continent_speed_x100() >>> 0 : jsTwins.continent_speed_x100()),
    passage_radius_x1000: () => (wasmExports.c99 ? wasmExports.c99.tidal_passage_radius_x1000() >>> 0 : jsTwins.passage_radius_x1000()),
    continent_repulse_x100: () => (wasmExports.c99 ? wasmExports.c99.tidal_continent_repulse_x100() >>> 0 : jsTwins.continent_repulse_x100()),
    world_count: () => (wasmExports.c99 ? wasmExports.c99.tidal_world_count() >>> 0 : jsTwins.world_count()),
    moon_count: () => (wasmExports.c99 ? wasmExports.c99.tidal_moon_count() >>> 0 : jsTwins.moon_count()),
    strength_levels: () => (wasmExports.c99 ? wasmExports.c99.tidal_strength_levels() >>> 0 : jsTwins.strength_levels()),
    backlash_x100: (s) => (wasmExports.c99 ? wasmExports.c99.tidal_backlash_x100(s) >>> 0 : jsTwins.backlash_x100(s)),
    continent_count: (w) => (wasmExports.c99 ? wasmExports.c99.tidal_continent_count(w) >>> 0 : jsTwins.continent_count(w)),
    solar_temp_x1000: (d, b, f) => (wasmExports.c99 ? wasmExports.c99.tidal_solar_temp_x1000(d, b, f) >>> 0 : jsTwins.solar_temp_x1000(d, b, f)),
    safe_min_x1000: (bm, td, sh) => (wasmExports.c99 ? wasmExports.c99.tidal_safe_min_x1000(bm, td, sh) >>> 0 : jsTwins.safe_min_x1000(bm, td, sh)),
    safe_max_x1000: (bx, td, sh) => (wasmExports.c99 ? wasmExports.c99.tidal_safe_max_x1000(bx, td, sh) >>> 0 : jsTwins.safe_max_x1000(bx, td, sh)),
    syzygy_amp_x100: (a, t) => (wasmExports.c99 ? wasmExports.c99.tidal_syzygy_amp_x100(a, t) >>> 0 : jsTwins.syzygy_amp_x100(a, t)),
    round_score: (a, p, r, o, c, s) => (wasmExports.c99 ? wasmExports.c99.tidal_round_score(a, p, r, o, c, s) | 0 : jsTwins.round_score(a, p, r, o, c, s)),
    jet_stream_x1000: (latMrad, td) => (wasmExports.c99 ? wasmExports.c99.tidal_jet_stream_x1000(latMrad, td) | 0 : jsTwins.jet_stream_x1000(latMrad, td)),
    repair_cost: (mhp, t) => (wasmExports.c99 ? wasmExports.c99.tidal_repair_cost(mhp, t) >>> 0 : jsTwins.repair_cost(mhp, t)),

    // Zig surface
    network_pull_x1000: (t, p, m) => (wasmExports.zig ? wasmExports.zig.zig_network_pull_x1000(t, p, m) >>> 0 : jsTwins.zig_network_pull_x1000(t, p, m)),
    colony_hardness_div_x100: (t) => (wasmExports.zig ? wasmExports.zig.zig_colony_hardness_div_x100(t) >>> 0 : jsTwins.zig_colony_hardness_div_x100(t)),
    legendre_p2_x1000: (c) => (wasmExports.zig ? wasmExports.zig.zig_legendre_p2_x1000(c) | 0 : jsTwins.zig_legendre_p2_x1000(c)),
    morale_lethality_x100: (m, f) => (wasmExports.zig ? wasmExports.zig.zig_morale_lethality_x100(m, f) >>> 0 : jsTwins.zig_morale_lethality_x100(m, f)),
    fluid_flux_x1000: (td, bt, rs, nt) => (wasmExports.zig ? wasmExports.zig.zig_fluid_flux_x1000(td, bt, rs, nt) >>> 0 : jsTwins.zig_fluid_flux_x1000(td, bt, rs, nt)),

    // Rust surface
    seed_step: (s) => (wasmExports.rust ? wasmExports.rust.rust_seed_step(s) >>> 0 : jsTwins.rust_seed_step(s)),
    van_allen_rad_x1000: (l, b) => (wasmExports.rust ? wasmExports.rust.rust_van_allen_rad_x1000(l, b) >>> 0 : jsTwins.rust_van_allen_rad_x1000(l, b)),
    evolution_shield_x100: (m, g, r) => (wasmExports.rust ? wasmExports.rust.rust_evolution_shield_x100(m, g, r) >>> 0 : jsTwins.rust_evolution_shield_x100(m, g, r)),
    continent_slow_x1000: (d, r, p) => (wasmExports.rust ? wasmExports.rust.rust_continent_slow_x1000(d, r, p) >>> 0 : jsTwins.rust_continent_slow_x1000(d, r, p)),
    world_hazard_mul_x100: (w, b, r) => (wasmExports.rust ? wasmExports.rust.rust_world_hazard_mul_x100(w, b, r) >>> 0 : jsTwins.rust_world_hazard_mul_x100(w, b, r)),

    // WAT surface
    voxel_idx: (x, y, z) => (wasmExports.wat ? wasmExports.wat.wat_voxel_idx(x, y, z) | 0 : jsTwins.wat_voxel_idx(x, y, z)),
    wrap_gx: (x, d) => (wasmExports.wat ? wasmExports.wat.wat_wrap_gx(x, d) | 0 : jsTwins.wat_wrap_gx(x, d)),
    popcount12: (m) => (wasmExports.wat ? wasmExports.wat.wat_popcount12(m) | 0 : jsTwins.wat_popcount12(m)),
    overpop_babies: (s) => (wasmExports.wat ? wasmExports.wat.wat_overpop_babies(s) | 0 : jsTwins.wat_overpop_babies(s)),
    archipelago_flood_x1000: (t) => (wasmExports.wat ? wasmExports.wat.wat_archipelago_flood_x1000(t) | 0 : jsTwins.wat_archipelago_flood_x1000(t)),

    // D surface
    kepler_radius_x1000: (a, e, c) => (wasmExports.d ? wasmExports.d.d_kepler_radius_x1000(a, e, c) >>> 0 : jsTwins.d_kepler_radius_x1000(a, e, c)),
    moon_tidal_pull_x1000: (m, d) => (wasmExports.d ? wasmExports.d.d_moon_tidal_pull_x1000(m, d) >>> 0 : jsTwins.d_moon_tidal_pull_x1000(m, d)),
    colony_yield_x100: (t, v, w) => (wasmExports.d ? wasmExports.d.d_colony_yield_x100(t, v, w) >>> 0 : jsTwins.d_colony_yield_x100(t, v, w)),
    bathymetry_boost_x1000: (g) => (wasmExports.d ? wasmExports.d.d_bathymetry_boost_x1000(g) >>> 0 : jsTwins.d_bathymetry_boost_x1000(g)),
    mag_coherence_x1000: (v, s, f) => (wasmExports.d ? wasmExports.d.d_mag_coherence_x1000(v, s, f) >>> 0 : jsTwins.d_mag_coherence_x1000(v, s, f)),

    who() {
      return { ...sources };
    },
    selfProof() {
      return {
        c99:  `${sources.c99} · stars(92,3,800)=${api.mastery_stars(92, 3, 800)} · temp(600,220,25)=${api.solar_temp_x1000(600, 220, 25)}`,
        zig:  `${sources.zig} · pull(2,10,400)=${api.network_pull_x1000(2, 10, 400)} · P2(1000)=${api.legendre_p2_x1000(1000)}`,
        rust: `${sources.rust} · rad(1200,125)=${api.van_allen_rad_x1000(1200, 125)} · shield(5,0,1)=${api.evolution_shield_x100(5, 0, 1)}`,
        wat:  `${sources.wat} · idx(15,1,15)=${api.voxel_idx(15, 1, 15)} · wrap(0,-1)=${api.wrap_gx(0, -1)}`,
        d:    `${sources.d} · pull(600,26000)=${api.moon_tidal_pull_x1000(600, 26000)} · yield(2,820,120)=${api.colony_yield_x100(2, 820, 120)}`,
      };
    },
  };

  async function bootWasm() {
    if (typeof fetch !== 'function' || typeof WebAssembly === 'undefined') return;
    const specs = [
      ['c99',  'wasm/tidal_kernel.wasm'],
      ['zig',  'wasm/tidal_zig.wasm'],
      ['rust', 'wasm/tidal_rust.wasm'],
      ['wat',  'wasm/tidal_wat.wasm'],
      ['d',    'wasm/tidal_d.wasm'],
    ];
    await Promise.all(specs.map(async ([lang, rel]) => {
      try {
        const res = await fetch(rel);
        if (!res.ok) return;
        const bytes = await res.arrayBuffer();
        const mod = await WebAssembly.instantiate(bytes, {});
        wasmExports[lang] = mod.instance.exports;
        sources[lang] = 'wasm';
      } catch (_) {
        sources[lang] = 'js-twin';
      }
    }));
    api.wasmReady = true;
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('tidal-wasm-ready', { detail: api.who() }));
    }
  }

  api.readyPromise = bootWasm();
  if (typeof window !== 'undefined') {
    window.TIDAL_KERNEL = api;
  }
  if (typeof globalThis !== 'undefined') {
    globalThis.TIDAL_KERNEL = api;
  }
})();
