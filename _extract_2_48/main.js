// ========================
// TIDAL GENESIS — main.js
// ========================
import * as THREE from 'three';
import { CONFIG, VOXEL } from './config.js';
import { Planet } from './planet.js';
import { MoonSystem } from './moons.js';
import { VoxelGrid } from './voxelGrid.js';
import { TideSystem } from './tideSystem.js';
import { Environment } from './environment.js';
import { CritterSystem } from './critterSystem.js';
import { RoundManager } from './roundManager.js';
import { LobbyScreen } from './lobbyScreen.js';
import { TitleScreen } from './titleScreen.js';
import { WORLD_TYPES, getWorldById } from './worldTypes.js';
import { SOLAR_TYPES, SESSION_SEED } from './sessionSeed.js';
import { VanAllenBelts } from './vanAllenBelts.js';
import { AudioSystem } from './audioSystem.js';

// ── Renderer ──────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
document.body.appendChild(renderer.domElement);

// ── Scene ─────────────────────────────────────────────────
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x00000a);
scene.fog = new THREE.FogExp2(0x000010, 0.003);

// ── Camera ────────────────────────────────────────────────
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 10, 48);
camera.lookAt(0, 0, 0);

// ── Camera orbit state ───────────────────────────────────
const camState = {
  theta: 0,
  phi: Math.PI / 4,
  radius: 48,
  targetRadius: 48,
  isDragging: false,
  lastX: 0,
  lastY: 0,
  keys: {},
};

// ── Audio system (singleton, started on first user gesture) ─
const audio = new AudioSystem();

// ── Show persistent title screen first, then lobby (mission parameters), then init game ─
const title = new TitleScreen();
title.show().then(() => {
  const lobby = new LobbyScreen();
  return lobby.show();
}).then(launchConfig => {
  initGame(launchConfig);
});

function initGame(launchConfig) {
  // Resolve solar type override
  let solarOverride = null;
  if (launchConfig.solarId !== 'random') {
    solarOverride = SOLAR_TYPES.find(s => s.name === launchConfig.solarId) || null;
  }

  // Resolve world type
  const worldType = getWorldById(launchConfig.worldId);

  // ── Systems ─────────────────────────────────────────────
  const planet        = new Planet(scene, solarOverride, worldType);
  const environment   = new Environment(scene, planet.getSolarType());
  const moonSystem    = new MoonSystem(scene, planet.liquidMesh, worldType);
  const vanAllen      = new VanAllenBelts(scene, worldType);
  const voxelGrid     = new VoxelGrid(scene, planet, worldType);
  const tideSystem    = new TideSystem(scene, planet, voxelGrid, moonSystem);
  const critterSystem = new CritterSystem(scene, planet, worldType, launchConfig, vanAllen);
  const roundManager  = new RoundManager(scene, critterSystem, tideSystem, launchConfig);

  // Late wire: voxelGrid needs to notify critterSystem on every setVoxel.
  // CritterSystem must exist before this hookup; the order here is fixed.
  voxelGrid.setCritterSystem(critterSystem);
  // roundManager needs voxelGrid to read colony state for the shop overlay
  roundManager.setVoxelGrid(voxelGrid);

  setupInput(planet, voxelGrid, tideSystem, critterSystem, roundManager);
  populateSessionHUD(planet, moonSystem, worldType);
  selectTool('channel', tideSystem);
  tideSystem.setStrength(CONFIG.STRENGTH_DEFAULT);
  buildMobileStrengthUI();
  buildAudioToggleBtn();
  buildSeedDisplay(planet);

  // ── Game loop ───────────────────────────────────────────
  let lastTime = performance.now();
  let strengthLevel = CONFIG.STRENGTH_DEFAULT;

  // Resilient per-system updater: a single throw inside any system update should
  // never prevent the renderer from drawing the rest of the frame. We log once
  // per system, then silently no-op subsequent frames for that system.
  const _systemFailLog = new Set();
  function safeUpdate(name, fn) {
    try {
      fn();
    } catch (e) {
      if (!_systemFailLog.has(name)) {
        _systemFailLog.add(name);
        console.warn(`[${name}] update threw — suppressing further errors:`, e);
      }
    }
  }

  function animate() {
    requestAnimationFrame(animate);
    const now = performance.now();
    const dt  = Math.min((now - lastTime) / 1000, 0.05);
    lastTime  = now;
    const time = now / 1000;

    safeUpdate('environment',   () => environment.update(dt, time));
    safeUpdate('planet',        () => planet.update(dt, time));
    safeUpdate('moonSystem',    () => moonSystem.update(dt, time));
    safeUpdate('vanAllen',      () => vanAllen.update(dt, time));
    safeUpdate('voxelGrid',     () => voxelGrid.update(dt, time, camera));
    safeUpdate('tideSystem',    () => tideSystem.update(dt, time));
    safeUpdate('critterSystem', () => critterSystem.update(dt, time, camera, tideSystem.getTideLevel(), strengthLevel));
    safeUpdate('roundManager',  () => roundManager.update(dt, time));

    // Audio update — count radiation victims
    let radCritterCount = 0;
    for (const c of critterSystem.getCritters()) {
      if (c.alive && c.state === 'flee_radiation') radCritterCount++;
    }
    safeUpdate('audio', () => audio.update(dt, time, tideSystem.getTideLevel(), critterSystem.getCritters(), radCritterCount));

    safeUpdate('camera',         () => updateCamera(dt));
    safeUpdate('preview',        () => updatePreview(voxelGrid, planet));
    safeUpdate('rotationDial',   () => drawRotationDial(planet.rotationAngle));

    // Renderer call is the last thing and is itself try/wrapped — without this,
    // a single GL state error could silently freeze the canvas.
    try {
      renderer.render(scene, camera);
    } catch (renderErr) {
      if (!_systemFailLog.has('renderer')) {
        _systemFailLog.add('renderer');
        console.error('[renderer] render threw:', renderErr);
      }
    }
  }
  animate();

  // Expose strengthLevel setter to input handler
  window._setStrengthLevel = (v) => {
    strengthLevel = v;
    tideSystem.setStrength(v);
    roundManager.strengthLevel = v;
    _updateStrengthTouchBtns(v);
  };
  window._getStrengthLevel = () => strengthLevel;

  // Expose audio to roundManager
  window._audioSystem = audio;

  // Lazy-start audio on first interaction
  const startAudio = () => { audio.start(); };
  document.addEventListener('click',     startAudio, { once: true });
  document.addEventListener('keydown',   startAudio, { once: true });
  document.addEventListener('touchstart',startAudio, { once: true });
}

// ── Shared scene-level objects (exist before game init) ──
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

let activeTool = 'channel';

// ── Rotation dial ─────────────────────────────────────────
const rotCanvas = document.getElementById('rotation-canvas');
const rotCtx    = rotCanvas ? rotCanvas.getContext('2d') : null;

function drawRotationDial(angle) {
  if (!rotCtx) return;
  const cx = 32, cy = 32, r = 26;
  rotCtx.clearRect(0, 0, 64, 64);
  rotCtx.beginPath(); rotCtx.arc(cx, cy, r, 0, Math.PI * 2);
  rotCtx.fillStyle = 'rgba(0,20,40,0.9)'; rotCtx.fill();
  rotCtx.strokeStyle = 'rgba(255,200,0,0.4)'; rotCtx.lineWidth = 1; rotCtx.stroke();
  rotCtx.beginPath(); rotCtx.arc(cx + r * 0.75, cy, 4, 0, Math.PI * 2);
  rotCtx.fillStyle = '#ffcc00'; rotCtx.fill();
  rotCtx.beginPath();
  rotCtx.moveTo(cx, cy);
  rotCtx.lineTo(cx + r * 0.65 * Math.cos(angle), cy + r * 0.65 * Math.sin(angle));
  rotCtx.strokeStyle = '#00eeff'; rotCtx.lineWidth = 2; rotCtx.stroke();
  rotCtx.beginPath(); rotCtx.arc(cx, cy, 3, 0, Math.PI * 2);
  rotCtx.fillStyle = '#ffffff'; rotCtx.fill();
}

// ── Tool select ───────────────────────────────────────────
function selectTool(tool, tideSystem) {
  activeTool = tool;
  if (tideSystem) tideSystem.setTool(tool);
  document.querySelectorAll('.tool-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tool === tool);
  });
  const toolColors = { channel:0x0088ff, dam:0xaa6633, pump:0xff8800, gate:0xaa44ff, colony:0x00ffcc, remove:0xff2200 };
  previewMat.color.setHex(toolColors[tool] || 0x00ffcc);
}

// Toggle the in-game quick-reference help overlay. Pauses while open is
// intentionally NOT done — players can keep glancing at it during a round.
function toggleHelpOverlay() {
  const overlay = document.getElementById('tool-help-overlay');
  if (!overlay) return;
  const isOpen = overlay.style.display === 'flex';
  overlay.style.display = isOpen ? 'none' : 'flex';
}

document.querySelectorAll('.tool-btn').forEach(btn => {
  btn.addEventListener('click', () => selectTool(btn.dataset.tool, window._activeTideSystem));
});

// ── Input (wired after initGame, using window refs) ───────
function setupInput(planet, voxelGrid, tideSystem, critterSystem, roundManager) {
  window._activeTideSystem = tideSystem;

  document.addEventListener('keydown', e => {
    camState.keys[e.code] = true;
    const toolMap = { Digit1:'channel', Digit2:'dam', Digit3:'pump', Digit4:'gate', Digit5:'remove', Digit6:'colony' };
    if (toolMap[e.code]) selectTool(toolMap[e.code], tideSystem);

    if (e.code === 'Equal' || e.code === 'NumpadAdd') {
      const v = Math.min(CONFIG.STRENGTH_LEVELS - 1, window._getStrengthLevel() + 1);
      window._setStrengthLevel(v);
    }
    if (e.code === 'Minus' || e.code === 'NumpadSubtract') {
      const v = Math.max(0, window._getStrengthLevel() - 1);
      window._setStrengthLevel(v);
    }
    if (e.code === 'KeyM') {
      if (window._audioSystem) {
        const muted = window._audioSystem.toggleMute();
        const btn = document.getElementById('audio-toggle-btn');
        if (btn) { btn.textContent = muted ? '🔇' : '🔊'; btn.style.opacity = muted ? '0.5' : '1'; }
      }
    }
    // H or ESC toggles the in-game tool-reference help overlay
    if (e.code === 'KeyH' || (e.code === 'Escape' && document.getElementById('tool-help-overlay').style.display === 'flex')) {
      toggleHelpOverlay();
    }
  });

  // Help button click + close button click + click-outside-to-close
  const helpBtn = document.getElementById('tool-help-btn');
  const helpOverlay = document.getElementById('tool-help-overlay');
  const helpCloseBtn = document.getElementById('tool-help-close');
  if (helpBtn)      helpBtn.addEventListener('click', toggleHelpOverlay);
  if (helpCloseBtn) helpCloseBtn.addEventListener('click', toggleHelpOverlay);
  if (helpOverlay)  helpOverlay.addEventListener('click', (ev) => {
    if (ev.target === helpOverlay) toggleHelpOverlay();
  });
  document.addEventListener('keyup', e => { camState.keys[e.code] = false; });

  // ── Mouse: left-button is drag-to-orbit OR click-to-place (disambiguated by movement) ──
  // Right-button still drags-to-orbit too (preserved for muscle memory and power users).
  // Middle-button is reserved (does nothing on purpose; wheel handles zoom).
  // Drag threshold: how many pixels of cumulative motion before a press is treated as a drag,
  // not a click. Pixels of pointer noise / accidental jiggle should NOT trigger a drag.
  const DRAG_THRESHOLD_PX = 5;

  // Per-press state (populated on mousedown, cleared on mouseup)
  const press = {
    button: -1,         // 0 = left, 2 = right, -1 = none
    active: false,      // a press is in progress
    moved: 0,           // cumulative |dx| + |dy| since press start
    startX: 0,          // initial press position (for total-displacement calc fallback)
    startY: 0,
  };

  function setCanvasCursor(mode) {
    // 'idle' = default, 'grab' = hover-ready, 'grabbing' = actively rotating
    if (!renderer || !renderer.domElement) return;
    renderer.domElement.style.cursor =
      mode === 'grabbing' ? 'grabbing' :
      mode === 'grab'     ? 'grab' :
      'default';
  }
  setCanvasCursor('grab');

  renderer.domElement.addEventListener('mousedown', e => {
    if (e.button === 0 || e.button === 2) {
      press.button = e.button;
      press.active = true;
      press.moved  = 0;
      press.startX = e.clientX;
      press.startY = e.clientY;
      camState.isDragging = true;       // begins orbit immediately; if it ends up a click, no harm done
      camState.lastX = e.clientX;
      camState.lastY = e.clientY;
      setCanvasCursor('grabbing');
      // Prevent native text-selection drag from interfering during orbit
      e.preventDefault();
    }
  });

  document.addEventListener('mouseup', e => {
    const wasActive = press.active;
    const wasButton = press.button;
    const movedPx   = press.moved;
    // Clear press state regardless of what comes next
    press.active = false;
    press.button = -1;
    camState.isDragging = false;
    setCanvasCursor('grab');

    // If left-button press ended with very little movement, treat as a click (place voxel).
    // Right-button is orbit-only — never places, even if released without movement.
    if (wasActive && wasButton === 0 && movedPx < DRAG_THRESHOLD_PX) {
      // Use the latest mouse coords (mousemove keeps `mouse` up to date)
      placeVoxel(voxelGrid, tideSystem, critterSystem, roundManager);
    }
  });

  document.addEventListener('mousemove', e => {
    // Keep raycaster coords up to date always (preview cube + click target)
    mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;

    if (camState.isDragging) {
      const dx = e.clientX - camState.lastX;
      const dy = e.clientY - camState.lastY;
      camState.theta -= dx * 0.005;
      camState.phi   = Math.max(0.05, Math.min(Math.PI * 0.48, camState.phi + dy * 0.004));
      camState.lastX = e.clientX;
      camState.lastY = e.clientY;
      if (press.active) press.moved += Math.abs(dx) + Math.abs(dy);
    }
  });

  // If the cursor leaves the window mid-drag, end the press cleanly so we don't
  // leave the camera stuck in "isDragging" state.
  window.addEventListener('blur', () => {
    if (press.active) {
      press.active = false;
      press.button = -1;
      camState.isDragging = false;
      setCanvasCursor('grab');
    }
  });

  renderer.domElement.addEventListener('wheel', e => {
    camState.targetRadius = Math.max(25, Math.min(90, camState.targetRadius + e.deltaY * 0.05));
  }, { passive: true });

  // ── Touch: 1-finger drag to orbit, tap to place, 2-finger pinch to zoom ──
  let touchStart = null, touchDist = null;
  renderer.domElement.addEventListener('touchstart', e => {
    if (e.touches.length === 1) {
      touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      camState.lastX = e.touches[0].clientX; camState.lastY = e.touches[0].clientY;
      camState.isDragging = true;
    } else if (e.touches.length === 2) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      touchDist = Math.sqrt(dx*dx + dy*dy);
    }
    e.preventDefault();
  }, { passive: false });
  renderer.domElement.addEventListener('touchmove', e => {
    if (e.touches.length === 1 && camState.isDragging) {
      camState.theta -= (e.touches[0].clientX - camState.lastX) * 0.006;
      camState.phi = Math.max(0.05, Math.min(Math.PI*0.48, camState.phi + (e.touches[0].clientY - camState.lastY) * 0.005));
      camState.lastX = e.touches[0].clientX; camState.lastY = e.touches[0].clientY;
    } else if (e.touches.length === 2 && touchDist !== null) {
      const dx = e.touches[0].clientX - e.touches[1].clientX;
      const dy = e.touches[0].clientY - e.touches[1].clientY;
      const nd = Math.sqrt(dx*dx + dy*dy);
      camState.targetRadius = Math.max(25, Math.min(90, camState.targetRadius - (nd - touchDist) * 0.1));
      touchDist = nd;
    }
    e.preventDefault();
  }, { passive: false });
  renderer.domElement.addEventListener('touchend', e => {
    camState.isDragging = false; touchDist = null;
    if (e.changedTouches.length === 1 && touchStart) {
      const t = e.changedTouches[0];
      const dx = t.clientX - touchStart.x, dy = t.clientY - touchStart.y;
      if (Math.sqrt(dx*dx + dy*dy) < 10) {
        mouse.x = (t.clientX / window.innerWidth) * 2 - 1;
        mouse.y = -(t.clientY / window.innerHeight) * 2 + 1;
        placeVoxel(voxelGrid, tideSystem, critterSystem, roundManager);
      }
      touchStart = null;
    }
  });

  // Suppress the browser's native context menu so right-button drag is uninterrupted.
  renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
}

// ── Voxel placement ───────────────────────────────────────
function placeVoxel(voxelGrid, tideSystem, critterSystem, roundManager) {
  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObject(hitSphere);
  if (!hits.length) return;
  const worldPos = hits[0].point;
  const grid = voxelGrid.worldToGrid(worldPos);
  if (!grid) return;
  const sl = window._getStrengthLevel ? window._getStrengthLevel() : 2;
  const placed = tideSystem.applyTool(grid.gx, grid.gy, grid.gz, activeTool, sl);
  if (placed) {
    if (window._audioSystem) window._audioSystem.playClick(activeTool);
    if (roundManager.isPlaying() && activeTool !== 'remove') {
      const diverted = critterSystem.divertCritters(worldPos, activeTool, sl);
      if (diverted > 0) {
        const el = document.getElementById('msg-text');
        if (el) {
          el.textContent = `↝ ${diverted} critter${diverted > 1 ? 's' : ''} diverted`;
          el.style.color = '#00ffcc'; el.style.opacity = '1';
          clearTimeout(placeVoxel._t);
          placeVoxel._t = setTimeout(() => { if(el) el.style.opacity = '0'; }, 1200);
        }
      }
    }
  }
}

// ── Camera update ─────────────────────────────────────────
function updateCamera(dt) {
  if (camState.keys['KeyQ']) camState.theta += dt * 1.2;
  if (camState.keys['KeyE']) camState.theta -= dt * 1.2;
  if (camState.keys['KeyW']) camState.phi = Math.max(0.05, camState.phi - dt * 0.8);
  if (camState.keys['KeyS']) camState.phi = Math.min(Math.PI * 0.48, camState.phi + dt * 0.8);
  if (camState.keys['KeyA']) camState.theta += dt * 1.0;
  if (camState.keys['KeyD']) camState.theta -= dt * 1.0;
  camState.radius += (camState.targetRadius - camState.radius) * Math.min(dt * 5, 1);
  camera.position.set(
    camState.radius * Math.sin(camState.phi) * Math.sin(camState.theta),
    camState.radius * Math.cos(camState.phi),
    camState.radius * Math.sin(camState.phi) * Math.cos(camState.theta)
  );
  camera.lookAt(0, 0, 0);
}

// ── Preview voxel update ──────────────────────────────────
function updatePreview(voxelGrid, planet) {
  if (!voxelGrid) return;
  raycaster.setFromCamera(mouse, camera);
  const hits = raycaster.intersectObject(hitSphere);
  if (hits.length) {
    const grid = voxelGrid.worldToGrid(hits[0].point);
    if (grid) {
      const snapPos = voxelGrid.gridToWorldSurface(grid.gx, grid.gy, grid.gz);
      previewMesh.position.copy(snapPos);
      previewMesh.lookAt(0, 0, 0);
      previewMesh.rotateX(Math.PI / 2);
      previewMesh.visible = activeTool !== 'remove';
      previewMat.opacity = 0.3 + Math.sin(Date.now() * 0.005) * 0.15;
      return;
    }
  }
  previewMesh.visible = false;
}

// ── HUD population ────────────────────────────────────────
function populateSessionHUD(planet, moonSystem, worldType) {
  const st      = planet.getSolarType();
  const tiltDeg = Math.round(planet.axialTilt * 180 / Math.PI);
  const moonCnt = moonSystem.getActiveMoonCount();

  const nameEl = document.getElementById('solar-name');
  const subEl  = document.getElementById('solar-subtitle');
  const tiltEl = document.getElementById('axial-tilt-display');
  const moonEl = document.getElementById('moon-count-display');
  if (nameEl) nameEl.textContent = `☀ ${st.name}`;
  if (subEl)  subEl.textContent  = st.subtitle;
  if (tiltEl) tiltEl.textContent = `Tilt: ${tiltDeg}° | ×${st.difficulty.toFixed(1)} | ${worldType ? worldType.emoji + ' ' + worldType.name : ''}`;
  if (moonEl) moonEl.textContent = `${moonCnt} moon${moonCnt !== 1 ? 's' : ''} active`;

  // Gas giants: relabel tide bar from FREEZE/BURN to LOW PRESSURE / HIGH PRESSURE
  const tideLabelEl = document.getElementById('tide-bar-label');
  if (tideLabelEl) {
    if (worldType && worldType.isGasGiant) {
      tideLabelEl.textContent = '◁ LOW PRESSURE · ALTITUDE BAND · HIGH PRESSURE ▷';
    } else {
      tideLabelEl.textContent = '◁ FREEZE ZONE · TIDE LEVEL · BURN ZONE ▷';
    }
  }

  const solarEl = document.getElementById('solar-display');
  if (solarEl) {
    const c = new THREE.Color(st.glowColor);
    solarEl.style.borderColor = `#${c.getHexString()}55`;
    solarEl.style.color       = `#${c.getHexString()}`;
    solarEl.style.textShadow  = `0 0 8px #${c.getHexString()}`;
  }
}

// ── Mobile strength +/- buttons ──────────────────────────
function buildMobileStrengthUI() {
  // Only add if container doesn't already exist
  if (document.getElementById('mobile-strength-ui')) return;

  const container = document.createElement('div');
  container.id = 'mobile-strength-ui';
  container.style.cssText = `
    position:fixed; right:16px; bottom:16px;
    display:flex; flex-direction:column; align-items:center; gap:6px;
    pointer-events:all; z-index:20;
  `;
  container.innerHTML = `
    <div style="color:#ff6600;font-size:8px;letter-spacing:0.1em;
      font-family:'Orbitron',sans-serif;text-shadow:0 0 6px #ff6600;text-align:center;">
      POWER
    </div>
    <button id="strength-plus" style="
      width:44px;height:44px;border-radius:8px;border:2px solid rgba(255,100,0,0.6);
      background:rgba(0,20,50,0.9);color:#ff8800;font-size:22px;cursor:pointer;
      font-family:'Orbitron',sans-serif;text-shadow:0 0 8px #ff8800;
      display:flex;align-items:center;justify-content:center;
      -webkit-tap-highlight-color:transparent;touch-action:manipulation;
    ">＋</button>
    <div id="strength-touch-pips" style="display:flex;flex-direction:column;gap:3px;align-items:center;"></div>
    <button id="strength-minus" style="
      width:44px;height:44px;border-radius:8px;border:2px solid rgba(255,100,0,0.4);
      background:rgba(0,20,50,0.9);color:#ff6600;font-size:22px;cursor:pointer;
      font-family:'Orbitron',sans-serif;text-shadow:0 0 6px #ff6600;
      display:flex;align-items:center;justify-content:center;
      -webkit-tap-highlight-color:transparent;touch-action:manipulation;
    ">－</button>
  `;
  document.body.appendChild(container);

  // Build pip display
  _updateStrengthTouchBtns(window._getStrengthLevel ? window._getStrengthLevel() : 2);

  document.getElementById('strength-plus').addEventListener('click', (e) => {
    e.stopPropagation();
    if (!window._getStrengthLevel) return;
    const v = Math.min(CONFIG.STRENGTH_LEVELS - 1, window._getStrengthLevel() + 1);
    window._setStrengthLevel(v);
  });
  document.getElementById('strength-minus').addEventListener('click', (e) => {
    e.stopPropagation();
    if (!window._getStrengthLevel) return;
    const v = Math.max(0, window._getStrengthLevel() - 1);
    window._setStrengthLevel(v);
  });
}

function _updateStrengthTouchBtns(level) {
  // Sync the vertical left bar
  const fillEl = document.getElementById('strength-fill');
  if (fillEl) {
    const pct = (level / (CONFIG.STRENGTH_LEVELS - 1)) * 100;
    fillEl.style.height = `${pct}%`;
  }

  // Pip dots beside mobile buttons
  const pipsEl = document.getElementById('strength-touch-pips');
  if (!pipsEl) return;
  pipsEl.innerHTML = '';
  for (let i = CONFIG.STRENGTH_LEVELS - 1; i >= 0; i--) {
    const pip = document.createElement('div');
    const active = i <= level;
    pip.style.cssText = `
      width:8px; height:8px; border-radius:50%;
      background: ${active ? (i >= 4 ? '#ff2200' : i >= 3 ? '#ff6600' : '#ffaa00') : 'rgba(255,100,0,0.18)'};
      box-shadow: ${active ? '0 0 4px #ff8800' : 'none'};
      transition: background 0.2s;
    `;
    pipsEl.appendChild(pip);
  }
}

// ── Audio mute toggle button ──────────────────────────────
function buildAudioToggleBtn() {
  if (document.getElementById('audio-toggle-btn')) return;
  const btn = document.createElement('button');
  btn.id = 'audio-toggle-btn';
  btn.textContent = '🔊';
  btn.title = 'Toggle audio (M)';
  btn.style.cssText = `
    position:fixed; bottom:200px; right:16px;
    width:38px; height:38px; border-radius:8px;
    border:2px solid rgba(0,200,255,0.35);
    background:rgba(0,20,50,0.9); color:#00eeff;
    font-size:16px; cursor:pointer; z-index:20;
    display:flex;align-items:center;justify-content:center;
    -webkit-tap-highlight-color:transparent;touch-action:manipulation;
    font-family:monospace;
  `;
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (window._audioSystem) {
      const muted = window._audioSystem.toggleMute();
      btn.textContent = muted ? '🔇' : '🔊';
      btn.style.opacity = muted ? '0.5' : '1';
    }
  });
  document.body.appendChild(btn);
}

// ── Session seed display ──────────────────────────────────
function buildSeedDisplay(planet) {
  if (document.getElementById('seed-display')) return;

  // Use the real SESSION_SEED — display as hex for compactness
  const seedHex = SESSION_SEED.toString(16).toUpperCase().padStart(8, '0');
  // Short mnemonic prefix from solar type
  const st = planet.getSolarType ? planet.getSolarType() : null;
  const prefix = st ? (st.name || 'SOL').substring(0, 3).toUpperCase() : 'TID';
  const seedVal = `${prefix}-${seedHex}`;

  const el = document.createElement('div');
  el.id = 'seed-display';
  el.title = 'Click to copy session seed';
  el.style.cssText = `
    position:fixed; bottom:16px; left:16px;
    background:rgba(0,10,30,0.8); border:1px solid rgba(100,100,200,0.25);
    border-radius:6px; padding:4px 10px; color:#445566;
    font-family:'Orbitron',sans-serif; font-size:8px;
    letter-spacing:0.08em; pointer-events:all; cursor:pointer;
    z-index:20; user-select:all;
    transition:color 0.2s, border-color 0.2s;
  `;
  const renderSeed = (copied) => {
    if (copied) {
      el.innerHTML = `<span style="color:#00ffcc">✓ COPIED ${seedVal}</span>`;
      el.style.borderColor = 'rgba(0,255,200,0.4)';
    } else {
      el.innerHTML = `SEED <span style="color:#667788; letter-spacing:0.04em">${seedVal}</span>`;
      el.style.borderColor = 'rgba(100,100,200,0.25)';
    }
  };
  renderSeed(false);
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    navigator.clipboard?.writeText(seedVal).then(() => {
      renderSeed(true);
      setTimeout(() => renderSeed(false), 2000);
    }).catch(() => {
      // Fallback: select text
      const range = document.createRange();
      range.selectNodeContents(el);
      window.getSelection().removeAllRanges();
      window.getSelection().addRange(range);
    });
  });
  document.body.appendChild(el);
}

// ── Resize ────────────────────────────────────────────────
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
