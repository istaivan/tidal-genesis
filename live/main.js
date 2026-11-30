// ========================
// TIDAL GENESIS v4.00 — main.js
// Boots 5-language WASM kernels + 6-format Polyasset deck + 38-track calm Soundtrack Player,
// wires harmonized HUD, Field Codex [C], Upgrade Shop [B], Browser Key-Capture Hygiene,
// Mobile Toolbar Swipe (§4.7), Hall of Fame Seed Replay (§4.3), & window.TG_GAME diagnostics!
// ========================
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { Planet } from './planet.js';
import { MoonSystem } from './moons.js';
import { VoxelGrid } from './voxelGrid.js';
import { TideSystem } from './tideSystem.js';
import { Environment } from './environment.js';
import { CritterSystem } from './critterSystem.js';
import { RoundManager } from './roundManager.js';
import { LobbyScreen } from './lobbyScreen.js';
import { TitleScreen } from './titleScreen.js';
import { getWorldById } from './worldTypes.js';
import { SOLAR_TYPES, getSessionSeed, formatSeedCode, reseed } from './sessionSeed.js';
import { VanAllenBelts } from './vanAllenBelts.js';
import { AudioSystem } from './audioSystem.js';
import { ContinentSystem } from './continents.js';
import { polyasset } from './polyasset/loader.js';
import { musicPlayer } from './music/musicPlayer.js';
import { genesisArchive, ACHIEVEMENTS, EVOLUTION_TRAITS, EXPEDITION_LOGS } from './genesisSystems.js';
import { GAME_VERSION } from './version.js';

// ── Kick off async Polyasset + 5-WASM boot immediately ───────────────────────
const bootReadyPromise = Promise.all([
  polyasset.init(),
  window.TIDAL_KERNEL ? window.TIDAL_KERNEL.readyPromise : Promise.resolve(),
]);

// ── Renderer ─────────────────────────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, preserveDrawingBuffer: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.22;
document.body.appendChild(renderer.domElement);

// ── Scene & Camera ───────────────────────────────────────────────────────────
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x00000a);
scene.fog = new THREE.FogExp2(0x000010, 0.0028);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 10, 48);
camera.lookAt(0, 0, 0);

const camState = {
  theta: 0.25,
  phi: Math.PI / 3.4,
  radius: 48,
  targetRadius: 48,
  isDragging: false,
  lastX: 0,
  lastY: 0,
  keys: {},
};

const audio = new AudioSystem();
window._audioSystem = audio;

// Start title music role (plays on first user gesture; HUD displays track immediately!)
musicPlayer.playRole('title');
const wakeAudioOnce = () => { audio.start(); musicPlayer.startOnGesture(); };
document.addEventListener('click', wakeAudioOnce, { once: true });
document.addEventListener('keydown', wakeAudioOnce, { once: true });
document.addEventListener('touchstart', wakeAudioOnce, { once: true });

// ── Shared Scene Objects (Raycaster + Hit Sphere + Preview Voxel) ────────────
const raycaster = new THREE.Raycaster();
const mouse     = new THREE.Vector2();

const hitSphere = new THREE.Mesh(
  new THREE.SphereGeometry(CONFIG.PLANET_RADIUS + 0.5, 64, 48),
  new THREE.MeshBasicMaterial({ visible: false, side: THREE.FrontSide })
);
scene.add(hitSphere);

const previewGeo  = new THREE.BoxGeometry(CONFIG.VOXEL_SIZE * 0.92, CONFIG.VOXEL_SIZE * 0.92, CONFIG.VOXEL_SIZE * 0.92);
const previewMat  = new THREE.MeshBasicMaterial({ color: 0x00ffcc, transparent: true, opacity: 0.45 });
const previewMesh = new THREE.Mesh(previewGeo, previewMat);
previewMesh.visible = false;
scene.add(previewMesh);

const TOOL_ORDER = ['channel', 'dam', 'pump', 'gate', 'remove', 'colony'];
let activeTool = 'channel';
let activeSession = null;
let activeTitle = null;
let activeLobby = null;
let animFrameId = null;
let inputWired = false;
let codexTab = 'logs';

// ── Rotation Dial ────────────────────────────────────────────────────────────
const rotCanvas = document.getElementById('rotation-canvas');
const rotCtx    = rotCanvas ? rotCanvas.getContext('2d') : null;

function drawRotationDial(angle) {
  if (!rotCtx) return;
  const w = rotCanvas.width, h = rotCanvas.height;
  const cx = w / 2, cy = h / 2, r = Math.min(cx, cy) - 5;
  rotCtx.clearRect(0, 0, w, h);
  rotCtx.beginPath(); rotCtx.arc(cx, cy, r, 0, Math.PI * 2);
  rotCtx.fillStyle = 'rgba(0,20,42,0.92)'; rotCtx.fill();
  rotCtx.strokeStyle = 'rgba(255,200,0,0.42)'; rotCtx.lineWidth = 1; rotCtx.stroke();
  rotCtx.beginPath(); rotCtx.arc(cx + r * 0.72, cy, 3.5, 0, Math.PI * 2);
  rotCtx.fillStyle = '#ffcc00'; rotCtx.fill();
  rotCtx.beginPath();
  rotCtx.moveTo(cx, cy);
  rotCtx.lineTo(cx + r * 0.65 * Math.cos(angle), cy + r * 0.65 * Math.sin(angle));
  rotCtx.strokeStyle = '#00eeff'; rotCtx.lineWidth = 2; rotCtx.stroke();
  rotCtx.beginPath(); rotCtx.arc(cx, cy, 2.5, 0, Math.PI * 2);
  rotCtx.fillStyle = '#ffffff'; rotCtx.fill();
}

// ── Screen Flow: Title -> Lobby -> Game (plus Replay Seed & Return to Lobby) ─
async function startTitleFlow() {
  await bootReadyPromise;
  musicPlayer.playRole('title');
  activeTitle = new TitleScreen();
  const titleRes = await activeTitle.show();
  activeTitle = null;

  if (titleRes && titleRes.replayConfig) {
    await startLobbyFlow(titleRes.replayConfig);
  } else {
    await startLobbyFlow(null);
  }
}

async function startLobbyFlow(prefill = null) {
  if (activeTitle) {
    if (activeTitle._keyHandler) {
      document.removeEventListener('keydown', activeTitle._keyHandler);
      activeTitle._keyHandler = null;
    }
    if (activeTitle._overlay) activeTitle._overlay.remove();
    activeTitle = null;
  }
  const leftoverTitle = document.getElementById('tg-title-overlay');
  if (leftoverTitle) leftoverTitle.remove();
  teardownSession();
  musicPlayer.playRole('title');
  activeLobby = new LobbyScreen(prefill);
  const launchConfig = await activeLobby.show();
  activeLobby = null;
  initGame(launchConfig);
}

window._onReplaySeed = (cfg) => {
  startLobbyFlow(cfg);
};

function teardownSession() {
  if (animFrameId) { cancelAnimationFrame(animFrameId); animFrameId = null; }
  if (activeSession) {
    if (activeSession.roundManager) activeSession.roundManager.dispose();
    // Keep hitSphere & previewMesh, remove dynamic session meshes/lights cleanly
    const keep = new Set([hitSphere, previewMesh]);
    for (let i = scene.children.length - 1; i >= 0; i--) {
      if (!keep.has(scene.children[i])) scene.remove(scene.children[i]);
    }
    activeSession = null;
  }
}

function initGame(launchConfig) {
  teardownSession();

  let solarOverride = null;
  if (launchConfig.solarId && launchConfig.solarId !== 'random') {
    solarOverride = SOLAR_TYPES.find(s => s.name === launchConfig.solarId) || null;
  }
  const worldType = getWorldById(launchConfig.worldId);

  const planet        = new Planet(scene, solarOverride, worldType);
  const environment   = new Environment(scene, planet.getSolarType());
  const moonSystem    = new MoonSystem(scene, planet.liquidMesh, worldType);
  const vanAllen      = new VanAllenBelts(scene, worldType);
  const voxelGrid     = new VoxelGrid(scene, planet, worldType, vanAllen);
  const tideSystem    = new TideSystem(scene, planet, voxelGrid, moonSystem);
  const critterSystem = new CritterSystem(scene, planet, worldType, launchConfig, vanAllen);
  const continents    = new ContinentSystem(scene, worldType);
  const roundManager  = new RoundManager(scene, critterSystem, tideSystem, launchConfig, {
    onOpenCodex: () => toggleCodexModal(),
    onToggleMute: () => toggleMasterMute(),
    onReturnToLobby: () => startLobbyFlow(null),
  });

  voxelGrid.setCritterSystem(critterSystem);
  voxelGrid.setContinents(continents);
  voxelGrid.setVanAllen(vanAllen);
  critterSystem.setContinents(continents);
  critterSystem.setCreditCallback((amt) => roundManager.addBonusCredits(amt));
  roundManager.setVoxelGrid(voxelGrid);

  activeSession = {
    launchConfig, worldType, planet, environment, moonSystem,
    vanAllen, voxelGrid, tideSystem, critterSystem, continents, roundManager,
    strengthLevel: CONFIG.STRENGTH_DEFAULT,
  };

  window._activeTideSystem = tideSystem;
  window._setStrengthLevel = (v) => {
    if (!activeSession) return;
    activeSession.strengthLevel = Math.max(0, Math.min(CONFIG.STRENGTH_LEVELS - 1, v));
    activeSession.tideSystem.setStrength(activeSession.strengthLevel);
    activeSession.roundManager.strengthLevel = activeSession.strengthLevel;
    _updateStrengthTouchBtns(activeSession.strengthLevel);
  };
  window._getStrengthLevel = () => (activeSession ? activeSession.strengthLevel : CONFIG.STRENGTH_DEFAULT);

  if (!inputWired) {
    setupInput();
    setupModals();
    buildMobileStrengthUI();
    setupToolbarSwipe();
    inputWired = true;
  }

  populateSessionHUD(planet, moonSystem, worldType);
  selectTool('channel');
  window._setStrengthLevel(CONFIG.STRENGTH_DEFAULT);
  buildSeedDisplay(planet);

  // Switch calm soundtrack to this exo-world's signature calm Douglas track!
  musicPlayer.playRole('world', worldType.id);

  let lastTime = performance.now();
  const _failLog = new Set();
  function safeUpdate(name, fn) {
    try { fn(); }
    catch (e) {
      if (!_failLog.has(name)) {
        _failLog.add(name);
        console.warn(`[${name}] update error:`, e);
      }
    }
  }

  function animate() {
    animFrameId = requestAnimationFrame(animate);
    if (!activeSession) return;
    const now = performance.now();
    const dt  = Math.min((now - lastTime) / 1000, 0.05);
    lastTime  = now;
    const time = now / 1000;

    const s = activeSession;
    const syz = s.moonSystem.getSyzygyState();

    safeUpdate('environment',   () => s.environment.update(dt, time));
    safeUpdate('planet',        () => s.planet.update(dt, time, s.tideSystem.getTideLevel(), s.tideSystem.getTideVelocity(), syz.amp));
    safeUpdate('moonSystem',    () => s.moonSystem.update(dt, time));
    safeUpdate('vanAllen',      () => s.vanAllen.update(dt, time, syz.amp, s.planet.flareSurge || 0));
    safeUpdate('voxelGrid',     () => s.voxelGrid.update(dt, time, camera));
    safeUpdate('tideSystem',    () => s.tideSystem.update(dt, time, s.launchConfig.safeShrink || 0));
    safeUpdate('critterSystem', () => s.critterSystem.update(dt, time, camera, s.tideSystem.getTideLevel(), s.strengthLevel));
    safeUpdate('continents',    () => s.continents.update(dt, time, s.tideSystem.getTideLevel(), syz.amp, s.planet.getMagmaSurge()));
    safeUpdate('roundManager',  () => s.roundManager.update(dt, time));

    const phenEl = document.getElementById('world-phenomenon-display');
    if (phenEl && s.planet.getWorldPhenomenonStatus) {
      const txt = s.planet.getWorldPhenomenonStatus();
      if (phenEl.textContent !== txt) phenEl.textContent = txt;
    }

    let radCount = 0;
    for (const c of s.critterSystem.getCritters()) {
      if (c.alive && c.state === 'flee_radiation') radCount++;
    }
    safeUpdate('audio', () => audio.update(dt, time, s.tideSystem.getTideLevel(), s.critterSystem.getCritters(), radCount, s.tideSystem.getResonance()));
    safeUpdate('camera',       () => updateCamera(dt));
    safeUpdate('preview',      () => updatePreview(s.voxelGrid));
    safeUpdate('rotationDial', () => drawRotationDial(s.planet.rotationAngle));

    // Refresh live synchronized .dxf astrolabe canvas if Codex is open on Astrolabe tab
    const codexOv = document.getElementById('codex-overlay');
    if (codexOv && codexOv.style.display === 'flex' && codexTab === 'astrolabe') {
      const cv = document.getElementById('codex-astrolabe-canvas');
      if (cv) {
        polyasset.drawAstrolabe(cv, {
          tide: s.tideSystem.getTideLevel(),
          syzygy: syz.active,
          moons: s.moonSystem.angles,
          moonColors: s.moonSystem.moonConfigs.map(m => m.color),
          tidalDir: s.moonSystem.getTidalDirection(),
          isGasGiant: Boolean(s.worldType.isGasGiant),
        });
      }
    }

    try { renderer.render(scene, camera); }
    catch (err) {
      if (!_failLog.has('renderer')) {
        _failLog.add('renderer');
        console.error('[renderer] render error:', err);
      }
    }
  }
  animate();
}

// ── Master Mute Sync (SFX + Calm Soundtrack) ─────────────────────────────────
function toggleMasterMute() {
  const muted = audio.toggleMute();
  musicPlayer.setMuted(muted);
  const btn = document.getElementById('audio-toggle-btn');
  if (btn) {
    btn.textContent = muted ? '🔇' : '🔊';
    btn.style.opacity = muted ? '0.55' : '1';
  }
  return muted;
}

// ── Tool Select ──────────────────────────────────────────────────────────────
function selectTool(tool) {
  activeTool = tool;
  if (activeSession?.tideSystem) activeSession.tideSystem.setTool(tool);
  document.querySelectorAll('.tool-btn[data-tool]').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tool === tool);
  });
  const toolColors = { channel: 0x0088ff, dam: 0xaa6633, pump: 0xff8800, gate: 0xaa44ff, colony: 0x00ffcc, remove: 0xff2200 };
  previewMat.color.setHex(toolColors[tool] || 0x00ffcc);
}

// ── Modals: Quick Help [H] & Field Codex [C] ─────────────────────────────────
function toggleHelpOverlay() {
  const ov = document.getElementById('tool-help-overlay');
  if (!ov) return;
  ov.style.display = ov.style.display === 'flex' ? 'none' : 'flex';
}

function toggleCodexModal(forceOpen = null) {
  const ov = document.getElementById('codex-overlay');
  if (!ov) return;
  const openNow = forceOpen !== null ? forceOpen : (ov.style.display !== 'flex');
  ov.style.display = openNow ? 'flex' : 'none';
  if (activeSession?.critterSystem && activeSession?.roundManager?.isPlaying()) {
    activeSession.critterSystem.paused = openNow;
  }
  if (openNow) renderCodexTab(codexTab);
}

function renderCodexTab(tab) {
  codexTab = tab;
  document.querySelectorAll('.codex-tab').forEach(b => b.classList.toggle('active', b.dataset.codexTab === tab));
  const cntEl = document.getElementById('codex-ach-counter');
  if (cntEl) cntEl.textContent = `${genesisArchive.getUnlockedCount()} / ${ACHIEVEMENTS.length} SEALS`;
  const body = document.getElementById('codex-body');
  if (!body) return;

  if (tab === 'logs') {
    body.innerHTML = EXPEDITION_LOGS.map(log => {
      const unlocked = !log.reqAch || Boolean(genesisArchive.data.unlockedAch[log.reqAch]);
      return `<div style="background:rgba(0,20,48,0.75);border:1px solid ${unlocked ? 'rgba(0,220,255,0.35)' : 'rgba(100,120,150,0.22)'};border-radius:8px;padding:9px 12px;margin-bottom:8px;">
        <div style="color:${unlocked ? '#00ffcc' : '#6688aa'};font-weight:700;font-size:10px;margin-bottom:4px;">${log.title}</div>
        <div style="color:${unlocked ? '#b8ddf4' : '#556677'};font-size:9.3px;line-height:1.6;">
          ${unlocked ? log.body : `🔒 Locked — ${log.unlockHint}`}
        </div>
      </div>`;
    }).join('');
  } else if (tab === 'achievements') {
    body.innerHTML = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;">` +
      ACHIEVEMENTS.map(a => {
        const got = Boolean(genesisArchive.data.unlockedAch[a.id]);
        const sealUrl = polyasset.getSealDataUrl(a.bit);
        return `<div style="display:flex;align-items:center;gap:9px;padding:7px 9px;border-radius:8px;background:${got ? 'rgba(0,60,80,0.58)' : 'rgba(0,12,28,0.72)'};border:1px solid ${got ? '#ffcc44aa' : 'rgba(100,130,170,0.22)'};opacity:${got ? '1' : '0.62'};">
          ${sealUrl ? `<img src="${sealUrl}" width="24" height="24" style="image-rendering:pixelated;border-radius:4px;flex-shrink:0;" alt="">` : '<span>🏅</span>'}
          <div>
            <div style="color:${got ? '#ffcc44' : '#88aacc'};font-weight:700;font-size:9.5px;">${a.title} ${got ? '✓' : ''}</div>
            <div style="color:#88b2cc;font-size:8.4px;line-height:1.4;">${a.desc}</div>
          </div>
        </div>`;
      }).join('') + `</div>`;
  } else if (tab === 'evolution') {
    body.innerHTML = `<div style="margin-bottom:8px;color:#88ddff;font-size:9.5px;">Active traits mutate your lineage across rounds (earned on round completion):</div>` +
      `<div style="display:grid;grid-template-columns:1fr 1fr;gap:7px;">` +
      EVOLUTION_TRAITS.map(t => {
        const active = genesisArchive.hasTrait(t.id);
        return `<div style="padding:7px 9px;border-radius:8px;background:${active ? 'rgba(0,75,65,0.68)' : 'rgba(0,14,32,0.7)'};border:1px solid ${active ? '#00ffcc' : 'rgba(100,140,180,0.24)'};">
          <div style="color:${active ? '#00ffcc' : '#aaccdd'};font-weight:700;font-size:9.5px;">${t.icon} ${t.name} ${active ? '· ACTIVE' : ''}</div>
          <div style="color:#88b0cc;font-size:8.4px;margin-top:2px;">${t.desc.replace(/\s*\(Rust WASM[^)]*\)/g, '')}</div>
        </div>`;
      }).join('') + `</div>`;
  } else if (tab === 'astrolabe') {
    const syz = activeSession?.moonSystem?.getSyzygyState?.() || { label: 'ORBITS NOMINAL', active: false, amp: 1 };
    const tide = activeSession?.tideSystem?.getTideLevel?.() ?? 0.5;
    const res = activeSession?.tideSystem?.getResonance?.() ?? 1.0;
    body.innerHTML = `
      <div style="display:flex;gap:16px;align-items:center;justify-content:center;flex-wrap:wrap;">
        <canvas id="codex-astrolabe-canvas" width="240" height="240" style="border:1px solid rgba(0,220,255,0.45);border-radius:10px;background:#000a1c;"></canvas>
        <div style="max-width:300px;font-size:9.5px;line-height:1.7;">
          <div style="color:#00ffcc;font-weight:700;margin-bottom:6px;">LIVE ORBITAL TELEMETRY</div>
          <div><b>Syzygy Status:</b> <span style="color:#ffcc44;">${syz.label}</span></div>
          <div><b>Tidal Amplitude:</b> ×${syz.amp.toFixed(2)}</div>
          <div><b>Tide Envelope:</b> ${Math.round(tide * 100)}%</div>
          <div><b>Orbital Coupling:</b> ${res.toFixed(2)}</div>
          <div style="margin-top:8px;color:#7799bb;font-size:8.5px;">
            Rendered live from <code>astrolabe_plates.dxf</code> vector geometry with synchronized moon azimuth markers.
          </div>
        </div>
      </div>`;
    const cv = document.getElementById('codex-astrolabe-canvas');
    if (cv) {
      polyasset.drawAstrolabe(cv, {
        tide,
        syzygy: syz.active,
        moons: activeSession?.moonSystem?.angles || [],
        moonColors: activeSession?.moonSystem?.moonConfigs?.map(m => m.color) || [],
        tidalDir: activeSession?.moonSystem?.getTidalDirection?.() || null,
        isGasGiant: Boolean(activeSession?.worldType?.isGasGiant),
      });
    }
  }
}

function setupModals() {
  document.getElementById('tool-help-btn')?.addEventListener('click', toggleHelpOverlay);
  document.getElementById('tool-help-close')?.addEventListener('click', toggleHelpOverlay);
  document.getElementById('tool-help-overlay')?.addEventListener('click', (ev) => {
    if (ev.target.id === 'tool-help-overlay') toggleHelpOverlay();
  });
  document.getElementById('codex-close-btn')?.addEventListener('click', () => toggleCodexModal(false));
  document.getElementById('codex-overlay')?.addEventListener('click', (ev) => {
    if (ev.target.id === 'codex-overlay') toggleCodexModal(false);
  });
  document.querySelectorAll('.codex-tab').forEach(btn => {
    btn.addEventListener('click', () => renderCodexTab(btn.dataset.codexTab));
  });
  document.querySelectorAll('.tool-btn[data-tool]').forEach(btn => {
    btn.addEventListener('click', () => selectTool(btn.dataset.tool));
  });
}

// ── Mobile Toolbar Swipe Gesture (§4.7) ──────────────────────────────────────
function setupToolbarSwipe() {
  const bar = document.getElementById('tool-bar');
  if (!bar) return;
  let sx = 0;
  bar.addEventListener('touchstart', (e) => { if (e.touches.length === 1) sx = e.touches[0].clientX; }, { passive: true });
  bar.addEventListener('touchend', (e) => {
    if (e.changedTouches.length !== 1) return;
    const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 48) {
      const idx = TOOL_ORDER.indexOf(activeTool);
      const next = TOOL_ORDER[(idx + (dx < 0 ? 1 : -1) + TOOL_ORDER.length) % TOOL_ORDER.length];
      selectTool(next);
    }
  }, { passive: true });
}

// ── Input & Strict Browser Key-Capture Hygiene ───────────────────────────────
const CAPTURED_GAME_KEYS = new Set([
  'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'PageUp', 'PageDown', 'Home', 'End', 'Tab', 'Backspace', 'AltLeft', 'AltRight',
]);

function setupInput() {
  document.addEventListener('keydown', (e) => {
    const typing = e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA');
    if (typing) return;

    const playing = Boolean(activeSession?.roundManager?.isPlaying());
    if (playing && CAPTURED_GAME_KEYS.has(e.code)) {
      e.preventDefault();
    }

    camState.keys[e.code] = true;
    const toolMap = { Digit1: 'channel', Digit2: 'dam', Digit3: 'pump', Digit4: 'gate', Digit5: 'remove', Digit6: 'colony' };
    if (toolMap[e.code]) selectTool(toolMap[e.code]);

    if (e.code === 'Equal' || e.code === 'NumpadAdd') {
      window._setStrengthLevel(window._getStrengthLevel() + 1);
    }
    if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
      window._setStrengthLevel(window._getStrengthLevel() - 1);
    }
    if (e.code === 'KeyM') {
      toggleMasterMute();
    }
    if (e.code === 'KeyC' && activeSession) {
      e.preventDefault();
      toggleCodexModal();
    }
    if (e.code === 'KeyH' && activeSession) {
      e.preventDefault();
      toggleHelpOverlay();
    }
    if (e.code === 'Escape') {
      const helpOv = document.getElementById('tool-help-overlay');
      const codexOv = document.getElementById('codex-overlay');
      if (codexOv && codexOv.style.display === 'flex') toggleCodexModal(false);
      else if (helpOv && helpOv.style.display === 'flex') toggleHelpOverlay();
    }
  });

  document.addEventListener('keyup', (e) => { camState.keys[e.code] = false; });

  const DRAG_THRESHOLD_PX = 5;
  const press = { button: -1, active: false, moved: 0 };

  renderer.domElement.style.cursor = 'grab';
  renderer.domElement.addEventListener('mousedown', (e) => {
    if (e.button === 0 || e.button === 2) {
      press.button = e.button;
      press.active = true;
      press.moved = 0;
      camState.isDragging = true;
      camState.lastX = e.clientX;
      camState.lastY = e.clientY;
      renderer.domElement.style.cursor = 'grabbing';
      e.preventDefault();
    }
  });

  document.addEventListener('mouseup', () => {
    const wasActive = press.active, wasButton = press.button, movedPx = press.moved;
    press.active = false;
    press.button = -1;
    camState.isDragging = false;
    renderer.domElement.style.cursor = 'grab';
    if (wasActive && wasButton === 0 && movedPx < DRAG_THRESHOLD_PX && activeSession) {
      placeVoxel();
    }
  });

  document.addEventListener('mousemove', (e) => {
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
    if (camState.isDragging) {
      const dx = e.clientX - camState.lastX;
      const dy = e.clientY - camState.lastY;
      camState.theta -= dx * 0.005;
      camState.phi = Math.max(0.05, Math.min(Math.PI * 0.48, camState.phi + dy * 0.004));
      camState.lastX = e.clientX;
      camState.lastY = e.clientY;
      if (press.active) press.moved += Math.abs(dx) + Math.abs(dy);
    }
  });

  window.addEventListener('blur', () => {
    press.active = false;
    press.button = -1;
    camState.isDragging = false;
    camState.keys = {};
    renderer.domElement.style.cursor = 'grab';
  });

  renderer.domElement.addEventListener('wheel', (e) => {
    e.preventDefault();
    camState.targetRadius = Math.max(25, Math.min(90, camState.targetRadius + e.deltaY * 0.05));
  }, { passive: false });

  let touchStart = null, touchDist = null;
  renderer.domElement.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) {
      touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      camState.lastX = e.touches[0].clientX;
      camState.lastY = e.touches[0].clientY;
      camState.isDragging = true;
    } else if (e.touches.length === 2) {
      touchDist = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
    }
    e.preventDefault();
  }, { passive: false });

  renderer.domElement.addEventListener('touchmove', (e) => {
    if (e.touches.length === 1 && camState.isDragging) {
      camState.theta -= (e.touches[0].clientX - camState.lastX) * 0.006;
      camState.phi = Math.max(0.05, Math.min(Math.PI * 0.48, camState.phi + (e.touches[0].clientY - camState.lastY) * 0.005));
      camState.lastX = e.touches[0].clientX;
      camState.lastY = e.touches[0].clientY;
    } else if (e.touches.length === 2 && touchDist !== null) {
      const nd = Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
      camState.targetRadius = Math.max(25, Math.min(90, camState.targetRadius - (nd - touchDist) * 0.1));
      touchDist = nd;
    }
    e.preventDefault();
  }, { passive: false });

  renderer.domElement.addEventListener('touchend', (e) => {
    camState.isDragging = false;
    touchDist = null;
    if (e.changedTouches.length === 1 && touchStart && activeSession) {
      const t = e.changedTouches[0];
      if (Math.hypot(t.clientX - touchStart.x, t.clientY - touchStart.y) < 10) {
        mouse.x = (t.clientX / window.innerWidth) * 2 - 1;
        mouse.y = -(t.clientY / window.innerHeight) * 2 + 1;
        placeVoxel();
      }
      touchStart = null;
    }
  });

  renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());
}

function placeVoxel() {
  if (!activeSession) return;
  const { voxelGrid, tideSystem, critterSystem, roundManager } = activeSession;
  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObject(hitSphere);
  if (!hits.length) return;
  const worldPos = hits[0].point;
  const grid = voxelGrid.worldToGrid(worldPos);
  if (!grid) return;
  const sl = window._getStrengthLevel();
  const placed = tideSystem.applyTool(grid.gx, grid.gy, grid.gz, activeTool, sl);
  if (placed) {
    audio.playClick(activeTool);
    if (roundManager.isPlaying() && activeTool !== 'remove') {
      const diverted = critterSystem.divertCritters(worldPos, activeTool, sl);
      if (diverted > 0) {
        const el = document.getElementById('msg-text');
        if (el) {
          el.textContent = `↝ ${diverted} critter${diverted > 1 ? 's' : ''} diverted`;
          el.style.color = '#00ffcc';
          el.style.opacity = '1';
          clearTimeout(placeVoxel._t);
          placeVoxel._t = setTimeout(() => { if (el) el.style.opacity = '0'; }, 1200);
        }
      }
    }
  }
}

function updateCamera(dt) {
  if (camState.keys['KeyQ'] || camState.keys['KeyA']) camState.theta += dt * 1.1;
  if (camState.keys['KeyE'] || camState.keys['KeyD']) camState.theta -= dt * 1.1;
  if (camState.keys['KeyW']) camState.phi = Math.max(0.05, camState.phi - dt * 0.8);
  if (camState.keys['KeyS']) camState.phi = Math.min(Math.PI * 0.48, camState.phi + dt * 0.8);
  camState.radius += (camState.targetRadius - camState.radius) * Math.min(dt * 5, 1);
  camera.position.set(
    camState.radius * Math.sin(camState.phi) * Math.sin(camState.theta),
    camState.radius * Math.cos(camState.phi),
    camState.radius * Math.sin(camState.phi) * Math.cos(camState.theta)
  );
  camera.lookAt(0, 0, 0);
}

function updatePreview(voxelGrid) {
  if (!voxelGrid || !activeSession?.roundManager?.isPlaying()) {
    previewMesh.visible = false;
    return;
  }
  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObject(hitSphere);
  if (hits.length) {
    const grid = voxelGrid.worldToGrid(hits[0].point);
    if (grid) {
      previewMesh.position.copy(voxelGrid.gridToWorldSurface(grid.gx, grid.gy, grid.gz));
      previewMesh.lookAt(0, 0, 0);
      previewMesh.rotateX(Math.PI / 2);
      previewMesh.visible = activeTool !== 'remove';
      previewMat.opacity = 0.3 + Math.sin(Date.now() * 0.005) * 0.14;
      return;
    }
  }
  previewMesh.visible = false;
}

function populateSessionHUD(planet, moonSystem, worldType) {
  const st = planet.getSolarType();
  const tiltDeg = Math.round(planet.axialTilt * 180 / Math.PI);
  const moonCnt = moonSystem.getActiveMoonCount();

  const nameEl = document.getElementById('solar-name');
  const subEl  = document.getElementById('solar-subtitle');
  const tiltEl = document.getElementById('axial-tilt-display');
  const moonEl = document.getElementById('moon-count-display');
  if (nameEl) nameEl.textContent = `☀ ${st.name}`;
  if (subEl)  subEl.textContent  = st.subtitle;
  if (tiltEl) tiltEl.textContent = `Tilt ${tiltDeg}° · ×${st.difficulty.toFixed(1)} · ${worldType.emoji} ${worldType.name}`;
  if (moonEl) moonEl.textContent = `${moonCnt} moon${moonCnt !== 1 ? 's' : ''} active`;

  const tideLabelEl = document.getElementById('tide-bar-label');
  if (tideLabelEl) {
    tideLabelEl.textContent = worldType.isGasGiant
      ? '◁ LOW PRESSURE · ALTITUDE BAND · HIGH PRESSURE ▷'
      : '◁ FREEZE ZONE · TIDE LEVEL · BURN ZONE ▷';
  }
  const solarEl = document.getElementById('solar-display');
  if (solarEl) {
    const c = new THREE.Color(st.glowColor);
    solarEl.style.borderColor = `#${c.getHexString()}55`;
    solarEl.style.color       = `#${c.getHexString()}`;
    solarEl.style.textShadow  = `0 0 8px #${c.getHexString()}`;
  }
}

function buildMobileStrengthUI() {
  if (document.getElementById('mobile-strength-ui')) return;
  const container = document.createElement('div');
  container.id = 'mobile-strength-ui';
  container.style.cssText = `
    position:fixed; right:12px; bottom:38px;
    display:flex; flex-direction:column; align-items:center; gap:4px;
    pointer-events:all; z-index:25;
  `;
  container.innerHTML = `
    <div style="color:#ff7722;font-size:7.5px;letter-spacing:0.1em;">POWER</div>
    <button id="strength-plus" style="
      width:34px;height:34px;border-radius:7px;border:1.5px solid rgba(255,100,0,0.65);
      background:rgba(0,20,50,0.92);color:#ff8800;font-size:18px;cursor:pointer;
      font-family:inherit;display:flex;align-items:center;justify-content:center;
    ">＋</button>
    <div id="strength-touch-pips" style="display:flex;flex-direction:column;gap:2.5px;align-items:center;"></div>
    <button id="strength-minus" style="
      width:34px;height:34px;border-radius:7px;border:1.5px solid rgba(255,100,0,0.45);
      background:rgba(0,20,50,0.92);color:#ff6600;font-size:18px;cursor:pointer;
      font-family:inherit;display:flex;align-items:center;justify-content:center;
    ">－</button>
  `;
  document.body.appendChild(container);
  document.getElementById('strength-plus').addEventListener('click', (e) => {
    e.stopPropagation();
    window._setStrengthLevel(window._getStrengthLevel() + 1);
  });
  document.getElementById('strength-minus').addEventListener('click', (e) => {
    e.stopPropagation();
    window._setStrengthLevel(window._getStrengthLevel() - 1);
  });
}

function _updateStrengthTouchBtns(level) {
  const fillEl = document.getElementById('strength-fill');
  if (fillEl) fillEl.style.height = `${(level / (CONFIG.STRENGTH_LEVELS - 1)) * 100}%`;
  const pipsEl = document.getElementById('strength-touch-pips');
  if (!pipsEl) return;
  pipsEl.innerHTML = '';
  for (let i = CONFIG.STRENGTH_LEVELS - 1; i >= 0; i--) {
    const pip = document.createElement('div');
    const active = i <= level;
    pip.style.cssText = `
      width:7px;height:7px;border-radius:50%;
      background:${active ? (i >= 4 ? '#ff2200' : i >= 3 ? '#ff6600' : '#ffaa00') : 'rgba(255,100,0,0.18)'};
      box-shadow:${active ? '0 0 4px #ff8800' : 'none'};
    `;
    pipsEl.appendChild(pip);
  }
}

function buildSeedDisplay(planet) {
  let el = document.getElementById('seed-display');
  if (!el) {
    el = document.createElement('div');
    el.id = 'seed-display';
    el.title = 'Click to copy deterministic expedition seed';
    el.style.cssText = `
      position:fixed; bottom:38px; left:12px;
      background:rgba(0,12,32,0.86); border:1px solid rgba(100,140,220,0.32);
      border-radius:6px; padding:4px 9px; color:#6688aa;
      font-family:'Orbitron','Segoe UI',system-ui,sans-serif; font-size:8px;
      letter-spacing:0.08em; pointer-events:all; cursor:pointer; z-index:25;
    `;
    document.body.appendChild(el);
  }
  const st = planet.getSolarType ? planet.getSolarType() : null;
  const seedVal = formatSeedCode(st ? st.name : 'TID', getSessionSeed());
  const render = (copied) => {
    el.innerHTML = copied
      ? `<span style="color:#00ffcc">✓ COPIED ${seedVal}</span>`
      : `SEED <span style="color:#aaddff;">${seedVal}</span>`;
  };
  render(false);
  el.onclick = (e) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(seedVal).then(() => {
      render(true);
      setTimeout(() => render(false), 1800);
    }).catch(() => {});
  };
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ── Diagnostic & Playthrough Automation Surface (window.TG_GAME) ─────────────
window.TG_GAME = {
  version: GAME_VERSION,
  bootReadyPromise,
  getState: () => ({
    version: GAME_VERSION,
    screen: activeTitle ? 'title' : activeLobby ? 'lobby' : (activeSession?.roundManager?.state || 'boot'),
    titlePage: activeTitle ? activeTitle.getPageIndex() : null,
    titlePagesTotal: activeTitle ? activeTitle.getPageCount() : 10,
    wasm: window.TIDAL_KERNEL ? window.TIDAL_KERNEL.who() : {},
    wasmReady: Boolean(window.TIDAL_KERNEL?.wasmReady),
    polyasset: { ...polyasset.stats },
    musicTrack: musicPlayer.getCurrentTrack()?.title_label || '',
    musicVolume: musicPlayer.volume,
    worldId: activeSession?.worldType?.id || null,
    solarName: activeSession?.planet?.getSolarType?.()?.name || null,
    seed: formatSeedCode(activeSession?.planet?.getSolarType?.()?.name || 'TID', getSessionSeed()),
    round: activeSession?.roundManager?.round || 0,
    score: activeSession?.roundManager?.totalScore || 0,
    credits: Math.floor(activeSession?.roundManager?.credits || 0),
    colonies: activeSession?.voxelGrid?.countColonies?.() || 0,
    alive: activeSession?.critterSystem?.getAliveCount?.() || 0,
    total: activeSession?.critterSystem?.getTotalCount?.() || 0,
    tide: activeSession?.tideSystem?.getTideLevel?.() ?? 0.5,
    syzygy: activeSession?.moonSystem?.getSyzygyState?.() || null,
    traits: [...genesisArchive.sessionTraits],
    achievements: genesisArchive.getUnlockedCount(),
  }),
  goToTitlePage: (idx) => { if (activeTitle) activeTitle.goToPage(idx); },
  selectTool: (t) => selectTool(t),
  setStrength: (lvl) => { if (window._setStrengthLevel) window._setStrengthLevel(lvl); },
  setCamera: (theta, phi, radius) => {
    if (typeof theta === 'number') camState.theta = theta;
    if (typeof phi === 'number') camState.phi = phi;
    if (typeof radius === 'number') { camState.radius = radius; camState.targetRadius = radius; }
  },
  placeAtLonLat: (lon, lat, tool = null, strength = null) => {
    if (!activeSession) return false;
    const { voxelGrid, tideSystem, critterSystem, roundManager } = activeSession;
    const r = CONFIG.PLANET_RADIUS;
    const pos = new THREE.Vector3(r * Math.cos(lat) * Math.cos(lon), r * Math.sin(lat), r * Math.cos(lat) * Math.sin(lon));
    const g = voxelGrid.worldToGrid(pos);
    if (!g) return false;
    const useTool = tool || activeTool;
    const useStr = strength !== null ? strength : window._getStrengthLevel();
    selectTool(useTool);
    const ok = tideSystem.applyTool(g.gx, g.gy, g.gz, useTool, useStr);
    if (ok && roundManager.isPlaying() && useTool !== 'remove') {
      critterSystem.divertCritters(pos, useTool, useStr);
    }
    return ok;
  },
  openShop:  () => activeSession?.roundManager?.openShop(),
  closeShop: () => activeSession?.roundManager?.closeShop(),
  openCodex: (tab = 'logs') => { toggleCodexModal(true); renderCodexTab(tab); },
  closeCodex: () => toggleCodexModal(false),
  getSession: () => activeSession,
  musicPlayer,
  genesisArchive,
  polyasset,
  reseed,
};

startTitleFlow();
