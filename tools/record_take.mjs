// tools/record_take.mjs — Tidal Genesis v4.00 Skilled 300.0s Playthrough Recorder
// Multi-segment 3D WebGL capture (3 × 100s clean Chrome tabs @ 15fps -> 30fps H.264)
// to prevent SwiftShader WebGL memory creep, synced with 12 calm Douglas P. Stoothoff
// soundtrack tracks (25.0s each = 300.0s, -16 LUFS) with bottom #musicDisplay always visible!
// Produces: 16:9 (1280x720) MP4 + 4:3 (960x720) MP4 + contact_sheet_v4.00.jpg + 12 stills + PLAYTHROUGH_RECIPE.json.

import fs from 'node:fs';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT  = path.resolve(__dirname, '..');
const LIVE  = path.join(ROOT, 'live');
const VER   = fs.readFileSync(path.join(ROOT, 'VERSION'), 'utf8').trim();
const PROMO = path.join(ROOT, 'promo', `v${VER}`);
fs.mkdirSync(PROMO, { recursive: true });

const DRY = process.env.DRY === '1';
const FPS = 10;
const DURATION_S = DRY ? 3 : 300;
const SEG_SECS = DRY ? 3 : 100;
const SEG_COUNT = DRY ? 1 : 3;
const TOTAL_FRAMES = FPS * DURATION_S;

const cdpMod = await import(pathToFileURL('D:/DPS Playthrough Utility/lib/cdp.mjs').href);
const vidMod = await import(pathToFileURL('D:/DPS Playthrough Utility/lib/video.mjs').href);
const { startStaticServer, launchCdpSession, sweepOrphans } = cdpMod;
const { videoFilespec, budgetBitrates } = vidMod;

// 12 calm Douglas P. Stoothoff tracks (25.0s each = exact 300.0s)
const TRACK_PLAN = [
  { t: 0,   key: 'titlebgm',     file: 'assets/music/titlebgm.mp3' },     // Gloomtide Abyssal
  { t: 25,  key: 'bgm01',        file: 'assets/music/bgm01.mp3' },        // Jökulhlaup Whisper at the Basalt Brink
  { t: 50,  key: 'bgm02',        file: 'assets/music/bgm02.mp3' },        // Spindrift
  { t: 75,  key: 'bgm03',        file: 'assets/music/bgm03.mp3' },        // Zephyr Dawn
  { t: 100, key: 'bgm08',        file: 'assets/music/bgm08.mp3' },        // The Crystal Castle
  { t: 125, key: 'bgm27',        file: 'assets/music/bgm27.mp3' },        // Embers Of A Broken Dawn
  { t: 150, key: 'bgm14',        file: 'assets/music/bgm14.mp3' },        // Footprints In The Fog
  { t: 175, key: 'bgm06',        file: 'assets/music/bgm06.mp3' },        // Procession Of The Luminaries
  { t: 200, key: 'bgm05',        file: 'assets/music/bgm05.mp3' },        // Stratospheric Starkness
  { t: 225, key: 'bgm09',        file: 'assets/music/bgm09.mp3' },        // Vortex Dirge
  { t: 250, key: 'bgm04',        file: 'assets/music/bgm04.mp3' },        // Liquid Metallic Hydrogen
  { t: 275, key: 'hi-entry-bgm', file: 'assets/music/hi-entry-bgm.mp3' }, // Halcyon Serenity
];

for (const tr of TRACK_PLAN) {
  const fp = path.join(LIVE, tr.file);
  if (!fs.existsSync(fp)) throw new Error(`Missing soundtrack file: ${fp}`);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function buildAudioBed(outM4a) {
  const inputs = [];
  const filters = [];
  TRACK_PLAN.forEach((tr, i) => {
    inputs.push('-ss', '0', '-t', '25.5', '-i', path.join(LIVE, tr.file));
    filters.push(`[${i}:a]aformat=sample_rates=48000:channel_layouts=stereo,afade=t=in:st=0:d=0.6,afade=t=out:st=24.6:d=0.9,atrim=0:25.0,asetpts=PTS-STARTPTS[a${i}]`);
  });
  const concatIn = TRACK_PLAN.map((_, i) => `[a${i}]`).join('');
  const fc = `${filters.join(';')};${concatIn}concat=n=${TRACK_PLAN.length}:v=0:a=1[cat];[cat]loudnorm=I=-16:TP=-1.5:LRA=11[out]`;
  const r = spawnSync('ffmpeg', ['-y', ...inputs, '-filter_complex', fc, '-map', '[out]', '-c:a', 'aac', '-b:a', '128k', '-ar', '48000', '-t', String(DURATION_S), outM4a], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('Audio bed failed: ' + (r.stderr || '').slice(-500));
}

async function pumpFrames(cdp, n = 1) {
  await cdp.ev(`(() => { if (window.__pump) window.__pump(${n}); return true; })()`).catch(() => {});
}

async function syncMusicHud(cdp, trackKey) {
  await cdp.ev(`(() => {
    const mp = window.TG_GAME && window.TG_GAME.musicPlayer;
    if (!mp) return false;
    mp.muted = false;
    const idx = mp.tracks.findIndex(t => t.key === ${JSON.stringify(trackKey)});
    if (idx >= 0) { mp.index = idx; mp.playing = true; mp._renderHUD(); }
    return true;
  })()`).catch(() => {});
}

async function waitForTitle(cdp) {
  for (let i = 0; i < 240; i++) {
    await pumpFrames(cdp, 2);
    const ok = await cdp.ev('Boolean(window.TG_GAME && window.TG_GAME.getState().wasmReady && window.TG_GAME.getState().screen === "title")').catch(() => false);
    if (ok) {
      await cdp.ev('(() => { const s = document.getElementById("tg-loading-splash"); if (s) s.remove(); return true; })()').catch(() => {});
      return;
    }
    await sleep(40);
  }
  throw new Error('Timeout waiting for Title screen');
}

async function launchWorldDirect(cdp, { worldId, solarId, seed, difficulty = 'NORMAL' }) {
  await cdp.ev(`(() => {
    const t = document.getElementById('tg-title-overlay');
    if (t) t.remove();
    window._onReplaySeed({ worldId: ${JSON.stringify(worldId)}, solarId: ${JSON.stringify(solarId)}, difficulty: ${JSON.stringify(difficulty)}, seed: ${JSON.stringify(seed)} });
    return true;
  })()`);
  for (let i = 0; i < 80; i++) {
    await pumpFrames(cdp, 2);
    const sc = await cdp.ev('window.TG_GAME.getState().screen').catch(() => '');
    if (sc === 'lobby') break;
    await sleep(30);
  }
  await cdp.ev('document.getElementById("lobby-launch")?.click()');
  for (let i = 0; i < 80; i++) {
    await pumpFrames(cdp, 2);
    const sc = await cdp.ev('window.TG_GAME.getState().screen').catch(() => '');
    if (sc === 'dispatch') break;
    await sleep(35);
  }
  await cdp.ev('document.getElementById("overlay-btn")?.click()');
  for (let i = 0; i < 80; i++) {
    await pumpFrames(cdp, 2);
    const sc = await cdp.ev('window.TG_GAME.getState().screen').catch(() => '');
    if (sc === 'playing') break;
    await sleep(35);
  }
  // Ensure overlay fade completes cleanly under pumped clock!
  await cdp.ev('(() => { const ov = document.getElementById("round-overlay"); if (ov) { ov.style.opacity = "0"; ov.style.display = "none"; } return true; })()');
  await pumpFrames(cdp, 6);
}

// Segment-specific choreography events (relative to global 0..300s timeline)
function getEventsForSegment(segIdx) {
  if (segIdx === 0) {
    // 0..100s: Title Deck (P1, P2 Astrolabe, P6 Worlds, P8 Seals, P10 LineCount) -> Lobby -> Cryo Ocean -> Shop -> Codex!
    return [
      { sec: 2.5,  act: 'still', name: 'still_01_title.png' },
      { sec: 5.5,  act: 'title_page', page: 1 },
      { sec: 8.5,  act: 'still', name: 'still_02_astrolabe_loop.png' },
      { sec: 11.5, act: 'title_page', page: 5 },
      { sec: 15.0, act: 'title_page', page: 7 },
      { sec: 18.5, act: 'title_page', page: 9 },
      { sec: 21.5, act: 'still', name: 'still_03_linecount.png' },
      { sec: 24.5, act: 'open_lobby' },
      { sec: 28.0, act: 'lobby_pick', worldId: 'cryo_ocean', solarId: 'Yellow Dwarf', seed: 'YEL-20260400' },
      { sec: 31.0, act: 'still', name: 'still_04_lobby.png' },
      { sec: 33.0, act: 'lobby_launch' },
      { sec: 36.5, act: 'deploy' },
      { sec: 40.0, act: 'place', lon: 1.45, lat: 0.08, tool: 'colony', str: 1 },
      { sec: 42.5, act: 'place', lon: 1.72, lat: 0.08, tool: 'channel', str: 1 },
      { sec: 45.0, act: 'place', lon: 1.98, lat: 0.08, tool: 'gate', str: 1 },
      { sec: 47.5, act: 'place', lon: 1.18, lat: 0.08, tool: 'dam', str: 1 },
      { sec: 49.5, act: 'place', lon: 2.24, lat: 0.08, tool: 'pump', str: 2 },
      { sec: 52.0, act: 'still', name: 'still_05_cryo_ocean.png' },
      { sec: 57.0, act: 'grant_credits', amt: 240 },
      { sec: 57.5, act: 'damage_first_colony' },
      { sec: 58.0, act: 'open_shop' },
      { sec: 61.0, act: 'still', name: 'still_06_upgrade_shop.png' },
      { sec: 62.5, act: 'shop_repair_first' },
      { sec: 63.5, act: 'shop_upgrade_first' },
      { sec: 65.5, act: 'close_shop' },
      { sec: 72.0, act: 'open_codex', tab: 'astrolabe' },
      { sec: 75.5, act: 'still', name: 'still_07_field_codex.png' },
      { sec: 78.5, act: 'open_codex', tab: 'achievements' },
      { sec: 82.0, act: 'close_codex' },
      { sec: 86.0, act: 'place', lon: -1.45, lat: -0.05, tool: 'colony', str: 1 },
      { sec: 89.0, act: 'place', lon: -1.72, lat: -0.05, tool: 'channel', str: 1 },
    ];
  }
  if (segIdx === 1) {
    // 100..200s: Shard World (Carved Continent Passages) -> Lava Shelf -> Archipelago -> Evolution Mutation Picker!
    return [
      { sec: 100.0, act: 'direct_world', worldId: 'shard_world', solarId: 'Yellow Dwarf', seed: 'YEL-44440400' },
      { sec: 104.0, act: 'place', lon: 0.55, lat: 0.08, tool: 'colony', str: 1 },
      { sec: 106.5, act: 'place', lon: 0.82, lat: 0.08, tool: 'channel', str: 1 },
      { sec: 109.0, act: 'carve_continent' },
      { sec: 112.0, act: 'place', lon: 0.28, lat: 0.08, tool: 'dam', str: 1 },
      { sec: 115.0, act: 'still', name: 'still_08_shard_passages.png' },
      { sec: 126.0, act: 'direct_world', worldId: 'lava_shelf', solarId: 'Red Giant', seed: 'RED-88880450' },
      { sec: 130.0, act: 'place', lon: -1.55, lat: 0.05, tool: 'colony', str: 1 },
      { sec: 133.0, act: 'place', lon: -1.28, lat: 0.05, tool: 'dam', str: 1 },
      { sec: 136.0, act: 'place', lon: -1.82, lat: 0.05, tool: 'channel', str: 2 },
      { sec: 140.0, act: 'direct_world', worldId: 'dustlands', solarId: 'Yellow Dwarf', seed: 'YEL-66660450' },
      { sec: 144.0, act: 'place', lon: 0.95, lat: 0.04, tool: 'colony', str: 1 },
      { sec: 147.0, act: 'place', lon: 1.22, lat: 0.04, tool: 'channel', str: 1 },
      { sec: 151.0, act: 'direct_world', worldId: 'archipelago', solarId: 'Blue Hypergiant', seed: 'BLU-55550450' },
      { sec: 155.0, act: 'place', lon: 1.55, lat: 0.10, tool: 'colony', str: 1 },
      { sec: 158.0, act: 'place', lon: 1.82, lat: 0.10, tool: 'channel', str: 1 },
      { sec: 161.0, act: 'place', lon: 2.08, lat: 0.10, tool: 'gate', str: 2 },
      { sec: 164.0, act: 'carve_continent' },
      { sec: 167.0, act: 'still', name: 'still_09_archipelago_networks.png' },
      { sec: 179.0, act: 'finish_round_preview' },
      { sec: 183.0, act: 'still', name: 'still_10_evolution_picker.png' },
      { sec: 188.0, act: 'evolve_next_round' },
      { sec: 193.0, act: 'place', lon: -1.55, lat: -0.08, tool: 'colony', str: 1 },
    ];
  }
  // 200..300s: Chromatic Giant (Neutron Pulsar + Van Allen Belts) -> Neptunian Veil -> Jovian Ribbon -> Hall of Fame Finale!
  return [
    { sec: 200.0, act: 'direct_world', worldId: 'chromatic_giant', solarId: 'Neutron Pulsar', seed: 'NEU-77770400' },
    { sec: 205.0, act: 'place', lon: 0.35, lat: 0.02, tool: 'colony', str: 1 },
    { sec: 208.0, act: 'place', lon: 0.62, lat: 0.02, tool: 'channel', str: 1 },
    { sec: 211.0, act: 'place', lon: 0.08, lat: 0.02, tool: 'dam', str: 1 },
    { sec: 215.0, act: 'still', name: 'still_11_chromatic_vanallen.png' },
    { sec: 226.0, act: 'direct_world', worldId: 'neptunian_veil', solarId: 'White Dwarf', seed: 'WHI-99990400' },
    { sec: 230.0, act: 'place', lon: 1.25, lat: 0.0, tool: 'colony', str: 1 },
    { sec: 233.0, act: 'place', lon: 1.52, lat: 0.0, tool: 'gate', str: 2 },
    { sec: 236.0, act: 'place', lon: 1.78, lat: 0.0, tool: 'pump', str: 2 },
    { sec: 251.0, act: 'direct_world', worldId: 'jovian_ribbon', solarId: 'Red Dwarf', seed: 'RED-33330400' },
    { sec: 255.0, act: 'place', lon: -0.45, lat: 0.04, tool: 'colony', str: 1 },
    { sec: 258.0, act: 'place', lon: -0.18, lat: 0.04, tool: 'channel', str: 1 },
    { sec: 261.0, act: 'place', lon: 0.10, lat: 0.04, tool: 'dam', str: 1 },
    { sec: 276.0, act: 'trigger_finale_hof' },
    { sec: 284.0, act: 'commit_dps_initials' },
    { sec: 290.0, act: 'still', name: 'still_12_hall_of_fame.png' },
  ];
}

async function runEvent(cdp, ev) {
  switch (ev.act) {
    case 'still':
      fs.writeFileSync(path.join(PROMO, ev.name), await cdp.capturePng());
      break;
    case 'title_page':
      await cdp.ev(`window.TG_GAME.goToTitlePage(${ev.page})`);
      break;
    case 'open_lobby':
      await cdp.ev('document.getElementById("tg-begin-btn")?.click()');
      for (let i = 0; i < 40; i++) {
        await pumpFrames(cdp, 2);
        if ((await cdp.ev('window.TG_GAME.getState().screen').catch(() => '')) === 'lobby') break;
        await sleep(25);
      }
      break;
    case 'lobby_pick':
      await cdp.ev(`(() => {
        const inp = document.getElementById('lobby-seed-input');
        if (inp) { inp.value = ${JSON.stringify(ev.seed)}; inp.dispatchEvent(new Event('input')); }
        document.querySelector('.world-card[data-worldid="${ev.worldId}"]')?.click();
        document.querySelector('#solar-list > div[data-solarid="${ev.solarId}"]')?.click();
        return true;
      })()`);
      break;
    case 'lobby_launch':
      await cdp.ev('document.getElementById("lobby-launch")?.click()');
      for (let i = 0; i < 40; i++) {
        await pumpFrames(cdp, 2);
        if ((await cdp.ev('window.TG_GAME.getState().screen').catch(() => '')) === 'dispatch') break;
        await sleep(25);
      }
      break;
    case 'deploy':
      await cdp.ev('document.getElementById("overlay-btn")?.click()');
      for (let i = 0; i < 40; i++) {
        await pumpFrames(cdp, 2);
        if ((await cdp.ev('window.TG_GAME.getState().screen').catch(() => '')) === 'playing') break;
        await sleep(25);
      }
      break;
    case 'direct_world':
      await launchWorldDirect(cdp, ev);
      break;
    case 'place':
      await cdp.ev(`window.TG_GAME.placeAtLonLat(${ev.lon}, ${ev.lat}, ${JSON.stringify(ev.tool)}, ${ev.str})`);
      break;
    case 'carve_continent':
      await cdp.ev(`(() => {
        const s = window.TG_GAME.getSession();
        const conts = s?.continents?.continents || [];
        if (conts.length > 0) window.TG_GAME.placeAtLonLat(conts[0].lon, conts[0].lat, 'channel', 1);
        return true;
      })()`);
      break;
    case 'grant_credits':
      await cdp.ev(`(() => { const s = window.TG_GAME.getSession(); if (s?.roundManager) s.roundManager.addBonusCredits(${ev.amt}); return true; })()`);
      break;
    case 'damage_first_colony':
      await cdp.ev(`(() => { const s = window.TG_GAME.getSession(); const c = s?.voxelGrid?._colonyState ? [...s.voxelGrid._colonyState.values()][0] : null; if (c) c.hp = 54; return true; })()`);
      break;
    case 'open_shop':
      await cdp.ev('window.TG_GAME.openShop()');
      break;
    case 'shop_repair_first':
      await cdp.ev('document.querySelector(".shop-repair-btn:not([disabled])")?.click()');
      break;
    case 'shop_upgrade_first':
      await cdp.ev('document.querySelector(".shop-upgrade-btn:not([disabled])")?.click()');
      break;
    case 'close_shop':
      await cdp.ev('window.TG_GAME.closeShop()');
      break;
    case 'open_codex':
      await cdp.ev(`window.TG_GAME.openCodex(${JSON.stringify(ev.tab)})`);
      break;
    case 'close_codex':
      await cdp.ev('window.TG_GAME.closeCodex()');
      break;
    case 'finish_round_preview':
      await cdp.ev(`(() => {
        const s = window.TG_GAME.getSession();
        if (s?.roundManager && s.roundManager.isPlaying()) s.roundManager._endRound('timeout');
        return true;
      })()`);
      break;
    case 'evolve_next_round':
      await cdp.ev('document.getElementById("overlay-btn")?.click()');
      break;
    case 'trigger_finale_hof':
      await cdp.ev(`(() => {
        const s = window.TG_GAME.getSession();
        if (s?.roundManager) {
          s.roundManager.round = 5;
          s.roundManager.totalScore = 6420;
          s.roundManager._totalCreditsEarned = 1850;
          s.roundManager.credits = 240;
          s.roundManager._ascendedThisRun = true;
          s.roundManager.roundHistory = [
            { round: 1, alive: 14, start: 14, score: 1050, pct: 100 },
            { round: 2, alive: 17, start: 18, score: 1180, pct: 94 },
            { round: 3, alive: 21, start: 22, score: 1320, pct: 95 },
            { round: 4, alive: 26, start: 28, score: 1410, pct: 93 },
            { round: 5, alive: 32, start: 34, score: 1460, pct: 94 },
          ];
          s.roundManager._triggerGameOver();
        }
        return true;
      })()`);
      break;
    case 'commit_dps_initials':
      await cdp.ev(`(() => {
        const seq = ['D', 'P', 'S'];
        for (const ch of seq) document.dispatchEvent(new KeyboardEvent('keydown', { key: ch, bubbles: true }));
        document.getElementById('ri-confirm')?.click();
        return true;
      })()`);
      break;
  }
}

sweepOrphans('tg-rec-');
const { server, baseUrl } = await startStaticServer(LIVE);

try {
  if (DRY) {
    const { cdp, cleanup, consoleErrors } = await launchCdpSession(`${baseUrl}index.html`, {
      width: 1280, height: 720, fps: FPS, rafPump: false, cpu2d: false, stubHeadlessAudioDecode: true, tag: 'tg-rec-',
    });
    try {
      await waitForTitle(cdp);
      const st = await cdp.ev('window.TG_GAME.getState()');
      if (consoleErrors.length) throw new Error('DRY console errors: ' + consoleErrors.join(' | '));
      console.log(`DRY PASS v${VER}: 5-WASM=${JSON.stringify(st.wasm)}, polyasset=${JSON.stringify(st.polyasset)}, 12 calm tracks verified.`);
    } finally {
      await cleanup();
    }
    server.close();
    process.exit(0);
  }

  const audioM4a = path.join(PROMO, '_audio_300s.m4a');
  console.log('Building 12-track normalized calm soundtrack bed (-16 LUFS, 48kHz AAC)...');
  buildAudioBed(audioM4a);

  const br = budgetBitrates(DURATION_S);
  const segFiles = [];
  const tStart = Date.now();
  let lastMilepost = 0;

  for (let seg = 0; seg < SEG_COUNT; seg++) {
    const segStartSec = seg * SEG_SECS;
    const segFrames = SEG_SECS * FPS;
    const segMp4 = path.join(PROMO, `_seg_${seg}.mp4`);
    segFiles.push(segMp4);

    sweepOrphans('tg-rec-');
    const { cdp, cleanup } = await launchCdpSession(`${baseUrl}index.html`, {
      width: 1280, height: 720, fps: FPS, rafPump: true, syncDateNow: true, cpu2d: false, stubHeadlessAudioDecode: true, tag: 'tg-rec-',
    });

    try {
      await waitForTitle(cdp);
      const events = getEventsForSegment(seg);
      let evIdx = 0;
      let activeTrackKey = '';

      const ff = spawn('ffmpeg', [
        '-y', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', String(FPS), '-i', '-',
        '-c:v', 'libx264', '-preset', 'veryfast',
        '-b:v', `${br.targetVideoKbps}k`, '-maxrate', `${br.maxrateKbps}k`, '-bufsize', `${br.bufsizeKbps}k`,
        '-r', '30', '-pix_fmt', 'yuv420p', segMp4,
      ], { stdio: ['pipe', 'ignore', 'pipe'] });
      let ffErr = '';
      ff.stderr.on('data', (d) => { ffErr += d.toString(); });

      for (let lf = 0; lf < segFrames; lf++) {
        const gf = seg * segFrames + lf;
        const sec = gf / FPS;

        // Keep #musicDisplay HUD strictly synced with the exact calm track in the audio bed!
        const tr = TRACK_PLAN[Math.min(TRACK_PLAN.length - 1, Math.floor(sec / 25))];
        if (tr && tr.key !== activeTrackKey) {
          activeTrackKey = tr.key;
          await syncMusicHud(cdp, activeTrackKey);
        }

        while (evIdx < events.length && sec >= events[evIdx].sec) {
          await runEvent(cdp, events[evIdx++]);
        }

        // Smooth orbital camera sweep during live gameplay so the 3D planet shines!
        if (lf % 2 === 0) {
          const theta = 0.25 + (sec - segStartSec) * 0.11;
          const phi = 0.92 + Math.sin(sec * 0.22) * 0.16;
          await cdp.ev(`window.TG_GAME.setCamera(${theta.toFixed(4)}, ${phi.toFixed(4)}, 45)`).catch(() => {});
        }

        await pumpFrames(cdp, 1);
        const jpg = await cdp.captureJpeg(84);
        if (!ff.stdin.write(jpg)) await new Promise((r) => ff.stdin.once('drain', r));

        // 5% (1/20 .. 20/20) streaming milepost telemetry
        const mp = Math.floor(((gf + 1) * 20) / TOTAL_FRAMES);
        if (mp > lastMilepost) {
          lastMilepost = mp;
          const pct = mp * 5;
          console.log(`  capture progress: ${pct}% (${mp}/20) · ${sec.toFixed(0)}s/300s · seg ${seg + 1}/${SEG_COUNT} · wall ${((Date.now() - tStart) / 1000).toFixed(1)}s`);
        }
      }

      ff.stdin.end();
      await new Promise((resolve, reject) => ff.on('close', (code) => code === 0 ? resolve() : reject(new Error(`seg ${seg} ffmpeg ${code}: ${ffErr.slice(-400)}`))));
    } finally {
      await cleanup();
      sweepOrphans('tg-rec-');
    }
  }

  // Concat 3 clean segments + mux normalized 300s calm soundtrack into 16:9 master MP4!
  const concatTxt = path.join(PROMO, '_concat.txt');
  fs.writeFileSync(concatTxt, segFiles.map((f) => `file '${f.replace(/\\/g, '/')}'`).join('\n'), 'utf8');

  const mp4_16x9 = path.join(PROMO, videoFilespec('TidalGenesis', VER, '16x9', 1));
  const mp4_4x3  = path.join(PROMO, videoFilespec('TidalGenesis', VER, '4x3',  1));

  console.log('Muxing 300.0s 16:9 (1280x720) master MP4...');
  const rMux = spawnSync('ffmpeg', [
    '-y', '-f', 'concat', '-safe', '0', '-i', concatTxt, '-i', audioM4a,
    '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'copy',
    '-movflags', '+faststart', '-shortest', mp4_16x9,
  ], { encoding: 'utf8' });
  if (rMux.status !== 0) throw new Error('16:9 mux failed: ' + (rMux.stderr || '').slice(-400));

  for (const f of [...segFiles, concatTxt, audioM4a]) {
    try { fs.unlinkSync(f); } catch (_) {}
  }

  console.log('Transcoding 4:3 (960x720) MP4...');
  const r43 = spawnSync('ffmpeg', [
    '-y', '-i', mp4_16x9,
    '-filter_complex', '[0:v]split[fg][bg];[bg]scale=960:720:force_original_aspect_ratio=increase,crop=960:720,boxblur=20:1,eq=brightness=-0.18[b];[fg]scale=960:540[f];[b][f]overlay=0:90[v]',
    '-map', '[v]', '-map', '0:a', '-c:v', 'libx264', '-preset', 'veryfast',
    '-b:v', `${Math.round(br.targetVideoKbps * 0.92)}k`, '-maxrate', `${br.maxrateKbps}k`, '-bufsize', `${br.bufsizeKbps}k`,
    '-pix_fmt', 'yuv420p', '-c:a', 'copy', '-movflags', '+faststart', mp4_4x3,
  ], { encoding: 'utf8' });
  if (r43.status !== 0) throw new Error('4:3 transcode failed: ' + (r43.stderr || '').slice(-400));

  const sheetPath = path.join(PROMO, `contact_sheet_v${VER}.jpg`);
  const rSheet = spawnSync('ffmpeg', [
    '-y', '-i', mp4_16x9,
    '-vf', 'fps=12/300,scale=320:180,tile=4x3:margin=4:padding=4:color=0x000818',
    '-frames:v', '1', '-q:v', '3', sheetPath,
  ], { encoding: 'utf8' });
  if (rSheet.status !== 0) throw new Error('Contact sheet failed: ' + (rSheet.stderr || '').slice(-400));

  const mb16 = (fs.statSync(mp4_16x9).size / (1024 * 1024)).toFixed(2);
  const mb43 = (fs.statSync(mp4_4x3).size / (1024 * 1024)).toFixed(2);
  fs.writeFileSync(path.join(PROMO, 'PLAYTHROUGH_RECIPE.json'), JSON.stringify({
    game: 'Tidal Genesis',
    version: VER,
    durationSec: DURATION_S,
    fps: 30,
    mp4_16x9: path.basename(mp4_16x9),
    mp4_16x9_mb: Number(mb16),
    mp4_4x3: path.basename(mp4_4x3),
    mp4_4x3_mb: Number(mb43),
    tracks: TRACK_PLAN,
  }, null, 2));

  console.log(`RECORD PASS v${VER}: ${path.basename(mp4_16x9)} (${mb16} MB) + ${path.basename(mp4_4x3)} (${mb43} MB) + contact_sheet_v${VER}.jpg + 12 stills`);
} finally {
  server.close();
  sweepOrphans('tg-rec-');
}
