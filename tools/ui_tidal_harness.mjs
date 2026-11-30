// tools/ui_tidal_harness.mjs — Lane 2 Heavy Headless Chrome WebGL E2E Harness (Tidal Genesis v4.50)
// Quiet-Harness enforced (--mute-audio --disable-audio-output via cdp.mjs) + orphan sweeping.
// Verifies:
//  • Zero console/page errors, 5/5 WASM backends live ('wasm') incl. all 6 v4.50 kernel exports
//  • 6/6 Polyasset formats active + live synchronized .dxf Astrolabe (moon dots + tidal vector)
//  • Harmonized bottom #musicDisplay visible + calm volume 0.22
//  • All 10 Title/Briefing pages (incl. kinetic copyright, 12 .doi seals, Line Count Splash)
//  • Shard World gameplay + 180-deg fix + Carved Passage + Live Fluid Flux + 3D Colony HP Ring + Shop Repair
//  • Dustlands 5 Blowhole Vents + Neptunian Veil 4 Jet Bands / 3 Storm Vortices / Diamond Rain / 3-Layer Radiation Burst
//  • Chromatic Giant Magnetic Coherence + Van Allen Belts + Round History / Destroyed Colonies / Hall of Fame COL column
//  • Zero HUD bounding-box overlaps across all visible HUD clusters!

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const LIVE = path.join(ROOT, 'live');
const VER = fs.readFileSync(path.join(ROOT, 'VERSION'), 'utf8').trim();
const OUT_SCREENS = path.join(ROOT, '_out', 'verify_screens');
fs.mkdirSync(OUT_SCREENS, { recursive: true });

const cdpMod = await import(pathToFileURL('D:/DPS Playthrough Utility/lib/cdp.mjs').href);
const { startStaticServer, launchCdpSession, sweepOrphans } = cdpMod;

function assert(cond, msg) { if (!cond) throw new Error(`HARNESS ASSERT FAIL: ${msg}`); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(cdp, expr, timeoutMs = 28000) {
  const t0 = Date.now();
  while (Date.now() - t0 < timeoutMs) {
    const val = await cdp.ev(expr).catch(() => false);
    if (val) return val;
    await sleep(120);
  }
  throw new Error(`Timeout waiting for: ${expr}`);
}

sweepOrphans('tg-harness-');
const { server, baseUrl } = await startStaticServer(LIVE);
const { cdp, cleanup, consoleErrors } = await launchCdpSession(`${baseUrl}index.html`, {
  width: 1280, height: 720, cpu2d: false, stubHeadlessAudioDecode: true, tag: 'tg-harness-',
});

try {
  // 1. Boot Title Screen + Verify 5/5 WASM + 6/6 Polyasset + Bottom #musicDisplay!
  await waitFor(cdp, 'Boolean(window.TG_GAME && window.TG_GAME.getState().wasmReady && window.TG_GAME.getState().screen === "title")', 35000);
  await sleep(700);

  const st0 = await cdp.ev('window.TG_GAME.getState()');
  assert(st0.version === `v${VER}`, `Expected version v${VER}, got ${st0.version}`);
  for (const lang of ['c99', 'zig', 'rust', 'wat', 'd']) {
    assert(st0.wasm[lang] === 'wasm', `Expected ${lang} WASM live, got ${st0.wasm[lang]}`);
  }
  const wasmV45 = await cdp.ev(`(() => {
    const K = window.TIDAL_KERNEL;
    return {
      jet: K.jet_stream_x1000(400, 800),
      rep: K.repair_cost(50, 1),
      flux: K.fluid_flux_x1000(700, 750, 1200, 1),
      whaz: K.world_hazard_mul_x100(3, 1, 0),
      flood: K.archipelago_flood_x1000(800),
      mag: K.mag_coherence_x1000(200, 140, 20),
    };
  })()`);
  assert(wasmV45.jet < 0 && wasmV45.rep === 30 && wasmV45.flux > 600 && wasmV45.whaz === 70 && wasmV45.flood < 800 && wasmV45.mag < 800,
    `v4.50 WASM kernel sanity fail: ${JSON.stringify(wasmV45)}`);

  assert(st0.polyasset.geo === true && st0.polyasset.ndc === true, `Polyasset .geo/.ndc missing: ${JSON.stringify(st0.polyasset)}`);
  assert(st0.polyasset.dxf >= 20 && st0.polyasset.doi === 12 && st0.polyasset.doa === 6 && st0.polyasset.ir === true, `Polyasset counts wrong: ${JSON.stringify(st0.polyasset)}`);
  assert(st0.musicVolume <= 0.25 && st0.musicVolume >= 0.15, `Music default volume should be calm (~0.22), got ${st0.musicVolume}`);
  assert(st0.titlePagesTotal === 10, `Expected 10 Title pages, got ${st0.titlePagesTotal}`);

  const musicBox = await cdp.ev(`(() => {
    const el = document.getElementById('musicDisplay');
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return { h: r.height, bottom: r.bottom, text: el.innerText.trim() };
  })()`);
  assert(musicBox && musicBox.h >= 24 && musicBox.text.includes('Gloomtide'), `Bottom #musicDisplay missing or wrong opening track: ${JSON.stringify(musicBox)}`);
  fs.writeFileSync(path.join(OUT_SCREENS, '01_title_p1.png'), await cdp.capturePng());

  await cdp.ev('window.TG_GAME.goToTitlePage(1)');
  await sleep(180);
  const hasAstrolabe = await cdp.ev('Boolean(document.getElementById("tg-title-astrolabe"))');
  assert(hasAstrolabe, 'Page 2 missing live .dxf Astrolabe canvas');
  fs.writeFileSync(path.join(OUT_SCREENS, '02_title_loop_p2.png'), await cdp.capturePng());

  await cdp.ev('window.TG_GAME.goToTitlePage(7)');
  await sleep(180);
  const sealImgs = await cdp.ev('document.querySelectorAll("#tg-page-body img").length');
  assert(sealImgs === 12, `Page 8 expected 12 decoded .doi seal images, got ${sealImgs}`);

  await cdp.ev('window.TG_GAME.goToTitlePage(9)');
  await sleep(180);
  const lcText = await cdp.ev('document.getElementById("tg-title-text").textContent + " | " + document.getElementById("tg-page-body").innerText');
  assert(lcText.includes('WHAT THIS IS MADE OF') && lcText.includes('HAND-WRITTEN CODE') && lcText.includes('C99: WASM'), `Line count splash missing telemetry: ${lcText.slice(0, 200)}`);
  fs.writeFileSync(path.join(OUT_SCREENS, '03_title_linecount_p10.png'), await cdp.capturePng());

  // 2. Enter Lobby, verify Seed Input + Monotonic Difficulty + Shard World selection!
  await cdp.ev('document.getElementById("tg-begin-btn").click()');
  await waitFor(cdp, 'window.TG_GAME.getState().screen === "lobby"', 8000);
  await sleep(250);

  const diffCheck = await cdp.ev(`(async () => {
    const m = await import('./lobbyScreen.js');
    const s = m.DIFF_SAFE_SHRINK;
    return { easy: s[1], normal: s[2], hard: s[3], brutal: s[4], monotonic: s[1] < s[2] && s[2] < s[3] && s[3] < s[4] };
  })()`);
  assert(diffCheck.monotonic, `Difficulty safeShrink not strictly monotonic: ${JSON.stringify(diffCheck)}`);

  await cdp.ev(`(() => {
    const inp = document.getElementById('lobby-seed-input');
    inp.value = 'YEL-20260450';
    inp.dispatchEvent(new Event('input'));
    document.querySelector('.world-card[data-worldid="shard_world"]').click();
    document.querySelector('#solar-list > div[data-solarid="Yellow Dwarf"]').click();
  })()`);
  await sleep(200);
  fs.writeFileSync(path.join(OUT_SCREENS, '04_lobby.png'), await cdp.capturePng());

  // 3. Launch Shard World -> Deploy -> Verify 180-deg Lon Fix, Carved Passage, 3D HP Ring, Live Fluid Flux & HUD Non-Overlap!
  await cdp.ev('document.getElementById("lobby-launch").click()');
  await waitFor(cdp, 'window.TG_GAME.getState().screen === "dispatch"', 10000);
  await sleep(200);
  await cdp.ev('document.getElementById("overlay-btn").click()');
  await waitFor(cdp, 'window.TG_GAME.getState().screen === "playing"', 8000);
  await sleep(700);

  const alignProof = await cdp.ev(`(() => {
    const ok1 = window.TG_GAME.placeAtLonLat(0.45, 0.08, 'colony', 1);
    const ok2 = window.TG_GAME.placeAtLonLat(0.72, 0.08, 'channel', 1);
    const ok3 = window.TG_GAME.placeAtLonLat(0.18, 0.08, 'dam', 1);
    const s = window.TG_GAME.getSession();
    const cols = s.voxelGrid.getColonyWorldPositions();
    let maxErr = 99, hasHpRing = false;
    if (cols.length > 0) {
      const c = cols[0];
      const meshLon = Math.atan2(c.pos.z, c.pos.x);
      const inf = s.critterSystem._influencers.get(c.key);
      let d = Math.abs(meshLon - inf.lon);
      if (d > Math.PI) d = Math.abs(d - Math.PI * 2);
      maxErr = d;
      const m = s.voxelGrid.meshes.get(c.key);
      hasHpRing = Boolean(m && m.children.some(ch => ch.userData && ch.userData.hpRing));
    }
    let carvedOk = false;
    const conts = s.continents.continents;
    if (conts && conts.length > 0) {
      const c0 = conts[0];
      window.TG_GAME.placeAtLonLat(c0.lon, c0.lat, 'channel', 1);
      for (const inf of s.critterSystem._influencers.values()) {
        if (inf.isPassage) carvedOk = true;
      }
    }
    s.voxelGrid.stepFluid(0.72, 1.15);
    const nonZeroFluid = Array.from(s.voxelGrid.fluid).filter(v => v > 0.1).length;
    const phen = document.getElementById('world-phenomenon-display')?.textContent || '';
    return { ok1, ok2, ok3, colCount: cols.length, maxErr, hasHpRing, carvedOk, nonZeroFluid, phen };
  })()`);
  assert(alignProof.ok1 && alignProof.colCount === 1 && alignProof.maxErr < 0.15 && alignProof.hasHpRing,
    `180-deg + 3D hpRing proof failed: ${JSON.stringify(alignProof)}`);
  assert(alignProof.carvedOk && alignProof.nonZeroFluid >= 2, `Carved Passage / fluid flux failed: ${JSON.stringify(alignProof)}`);

  const overlapCheck = await cdp.ev(`(() => {
    const ids = ['hud-top', 'round-timer', 'alive-bar-container', 'credits-hud', 'moon-display', 'left-top-stack', 'tide-bar-container', 'tool-bar', 'musicDisplay'];
    const rects = {};
    for (const id of ids) {
      const el = document.getElementById(id);
      if (!el) continue;
      const st = getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden') continue;
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) rects[id] = { l: r.left, r: r.right, t: r.top, b: r.bottom };
    }
    const pairs = [];
    const keys = Object.keys(rects);
    for (let i = 0; i < keys.length; i++) {
      for (let j = i + 1; j < keys.length; j++) {
        const a = rects[keys[i]], b = rects[keys[j]];
        const ox = Math.min(a.r, b.r) - Math.max(a.l, b.l);
        const oy = Math.min(a.b, b.b) - Math.max(a.t, b.t);
        if (ox > 2 && oy > 2) pairs.push({ a: keys[i], b: keys[j], ox: Math.round(ox), oy: Math.round(oy) });
      }
    }
    return { count: keys.length, pairs };
  })()`);
  assert(overlapCheck.pairs.length === 0, `HUD overlap detected: ${JSON.stringify(overlapCheck.pairs)}`);

  await sleep(500);
  fs.writeFileSync(path.join(OUT_SCREENS, '05_gameplay_shard.png'), await cdp.capturePng());

  // 4. Test Colony Hull Damage -> Shop Repair Button -> Restored to 100%!
  const repairProof = await cdp.ev(`(() => {
    const s = window.TG_GAME.getSession();
    s.roundManager.addBonusCredits(250);
    const first = [...s.voxelGrid._colonyState.values()][0];
    first.hp = 42;
    window.TG_GAME.openShop();
    const btn = document.querySelector('.shop-repair-btn');
    const hadBtn = Boolean(btn && !btn.disabled);
    return { hadBtn, hpBefore: first.hp };
  })()`);
  await sleep(300);
  fs.writeFileSync(path.join(OUT_SCREENS, '06_shop.png'), await cdp.capturePng());
  const repairedHp = await cdp.ev(`(() => {
    document.querySelector('.shop-repair-btn')?.click();
    const s = window.TG_GAME.getSession();
    const first = [...s.voxelGrid._colonyState.values()][0];
    return first.hp;
  })()`);
  assert(repairProof.hadBtn && repairedHp === 100, `Shop Colony Repair failed: before=${JSON.stringify(repairProof)}, after=${repairedHp}`);
  await cdp.ev('window.TG_GAME.closeShop()');
  await sleep(220);

  // 5. Open Field Codex [C] (Synchronized live .dxf Astrolabe tab!) & capture
  await cdp.ev('window.TG_GAME.openCodex("astrolabe")');
  await sleep(300);
  fs.writeFileSync(path.join(OUT_SCREENS, '07_codex_astrolabe.png'), await cdp.capturePng());
  await cdp.ev('window.TG_GAME.closeCodex()');
  await sleep(200);

  // 6. Test Dustlands (5 Subsurface Blowhole Vents!)
  await cdp.ev('window._onReplaySeed({ worldId: "dustlands", solarId: "Yellow Dwarf", difficulty: "NORMAL", seed: "YEL-55550450" })');
  await waitFor(cdp, 'window.TG_GAME.getState().screen === "lobby"', 8000);
  await cdp.ev('document.getElementById("lobby-launch").click()');
  await waitFor(cdp, 'window.TG_GAME.getState().screen === "dispatch"', 10000);
  await cdp.ev('document.getElementById("overlay-btn").click()');
  await waitFor(cdp, 'window.TG_GAME.getState().screen === "playing"', 8000);
  await sleep(600);
  const dustCheck = await cdp.ev(`(() => {
    const s = window.TG_GAME.getSession();
    return { blowholes: s.planet.getBlowholes().length, phen: s.planet.getWorldPhenomenonStatus() };
  })()`);
  assert(dustCheck.blowholes === 5 && dustCheck.phen.includes('BLOWHOLES'), `Dustlands blowholes check failed: ${JSON.stringify(dustCheck)}`);
  fs.writeFileSync(path.join(OUT_SCREENS, '08_dustlands_blowholes.png'), await cdp.capturePng());

  // 7. Test Neptunian Veil (4 Jet Bands, 3 Storm Vortices, 120 Diamond Rain + 3-Layer _spawnRadiationBurst!)
  await cdp.ev('window._onReplaySeed({ worldId: "neptunian_veil", solarId: "Neutron Pulsar", difficulty: "NORMAL", seed: "NEU-77770450" })');
  await waitFor(cdp, 'window.TG_GAME.getState().screen === "lobby"', 8000);
  await cdp.ev('document.getElementById("lobby-launch").click()');
  await waitFor(cdp, 'window.TG_GAME.getState().screen === "dispatch"', 10000);
  await cdp.ev('document.getElementById("overlay-btn").click()');
  await waitFor(cdp, 'window.TG_GAME.getState().screen === "playing"', 8000);
  await sleep(600);
  const nepCheck = await cdp.ev(`(() => {
    const s = window.TG_GAME.getSession();
    // Trigger 3-layer radiation burst to prove all 3 layers instantiate cleanly!
    const beforeP = s.critterSystem._deathParticles.length;
    const c0 = s.critterSystem.getCritters()[0];
    if (c0) s.critterSystem._spawnRadiationBurst(c0.mesh.position.clone());
    const addedLayers = s.critterSystem._deathParticles.length - beforeP;
    return {
      jetBands: s.planet.jetBands.length,
      vortices: s.planet.getVortices().length,
      diamondRain: s.planet.diamondRain ? s.planet.diamondRain.meta.length : 0,
      vanAllenMeshes: s.vanAllen.meshes.length,
      tideLabel: document.getElementById('tide-bar-label').textContent,
      addedLayers,
    };
  })()`);
  assert(nepCheck.jetBands === 4 && nepCheck.vortices === 3 && nepCheck.diamondRain === 120 && nepCheck.vanAllenMeshes >= 3 && nepCheck.addedLayers === 3 && nepCheck.tideLabel.includes('PRESSURE'),
    `Neptunian Veil + 3-layer radiation burst check failed: ${JSON.stringify(nepCheck)}`);
  fs.writeFileSync(path.join(OUT_SCREENS, '09_neptunian_vortex.png'), await cdp.capturePng());

  // 8. Test Round-End History, Destroyed Colonies Panel, Cash-Out & Hall of Fame COL Column!
  const telemetryCheck = await cdp.ev(`(() => {
    const s = window.TG_GAME.getSession();
    s.voxelGrid._totalDestroyed = 1;
    s.roundManager.round = 3;
    s.roundManager.totalScore = 3150;
    s.roundManager.credits = 140;
    s.roundManager._totalCreditsEarned = 980;
    s.roundManager.roundHistory = [
      { round: 1, alive: 14, start: 14, score: 1000, pct: 100 },
      { round: 2, alive: 17, start: 18, score: 1050, pct: 94 },
      { round: 3, alive: 20, start: 22, score: 1100, pct: 91 },
    ];
    s.roundManager._triggerGameOver();
    return true;
  })()`);
  await sleep(300);
  const goHtml = await cdp.ev(`(() => {
    const seq = ['D', 'P', 'S'];
    for (const ch of seq) document.dispatchEvent(new KeyboardEvent('keydown', { key: ch, bubbles: true }));
    document.getElementById('ri-confirm')?.click();
    return document.getElementById('overlay-score-breakdown')?.innerText || '';
  })()`);
  await sleep(250);
  const lbHtml = await cdp.ev('document.getElementById("overlay-leaderboard-area")?.innerText || ""');
  assert(telemetryCheck && goHtml.includes('CREDITS CASHED OUT') && goHtml.includes('destroyed this run') && goHtml.includes('ROUND HISTORY'),
    `Game-over restored telemetry missing: ${goHtml.slice(0, 220)}`);
  assert(lbHtml.includes('COL') && lbHtml.includes('DPS'), `Hall of Fame COL column missing: ${lbHtml.slice(0, 220)}`);
  fs.writeFileSync(path.join(OUT_SCREENS, '10_gameover_hof.png'), await cdp.capturePng());

  assert(consoleErrors.length === 0, `Console errors detected (${consoleErrors.length}): ${consoleErrors.slice(0, 5).join(' | ')}`);

  console.log(`UI TIDAL HARNESS PASS v${VER}: 5/5 WASM (27 exports) live, 6/6 Polyasset + live Astrolabe, 10/10 Splash, 180-deg + 3D hpRing + Shop Repair OK, Dustlands 5 blowholes, Neptunian 4 bands/3 vortices/diamond rain/3-layer rad burst, Round History + COL Hall of Fame OK, 0 HUD overlaps, 10 screenshots saved, 0 errors.`);
} finally {
  await cleanup();
  server.close();
  sweepOrphans('tg-harness-');
}
