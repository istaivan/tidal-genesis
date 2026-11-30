// ========================
// TIDAL GENESIS — Lobby / Pre-Game Config Screen
// Difficulty slider, world type picker, solar type picker
// Returns a Promise that resolves with the chosen config when player hits LAUNCH
// ========================
import { WORLD_TYPES, WORLD_CATEGORIES } from './worldTypes.js';
import { SOLAR_TYPES } from './sessionSeed.js';

// Helper: convert 0xRRGGBB to '#rrggbb'
function hexColor(n) {
  return '#' + n.toString(16).padStart(6, '0');
}

const DEFAULT_CONFIG = {
  worldId:    'cryo_ocean',
  solarId:    'random',
  difficulty: 2,   // 1=Easy  2=Normal  3=Hard  4=Brutal
};

const DIFFICULTY_LABELS = ['', 'EASY', 'NORMAL', 'HARD', 'BRUTAL'];
const DIFFICULTY_COLORS = ['', '#44ff88', '#00eeff', '#ff8800', '#ff2244'];
const DIFFICULTY_DESC   = [
  '',
  'Critters are hardy. Wide safe bands. Forgiving tides.',
  'Standard survival challenge. Tides swing moderately.',
  'Danger zones are wide. Critters die quickly. Tides are erratic.',
  'Nearly everything kills. Only experts survive.',
];
const DIFFICULTY_DEATH_MULT = [0, 0.35, 1.0, 2.2, 4.5];
const DIFFICULTY_SAFE_SHRINK = [0, 0.10, 0.0, -0.06, -0.13]; // subtracted from safe band

export class LobbyScreen {
  constructor() {
    this._config = { ...DEFAULT_CONFIG };
    this._resolvePromise = null;
  }

  // Returns a Promise<config> — resolves when player clicks LAUNCH
  show() {
    return new Promise(resolve => {
      this._resolvePromise = resolve;
      this._buildUI();
    });
  }

  _buildUI() {
    const overlay = document.createElement('div');
    overlay.id = 'lobby-overlay';
    overlay.style.cssText = `
      position:fixed; top:0; left:0; width:100%; height:100%;
      background:
        linear-gradient(rgba(0,0,15,0.82), rgba(0,0,15,0.92)),
        url('assets/lobby-background.webp') center/cover no-repeat,
        #000010;
      display:flex; flex-direction:column; align-items:center;
      justify-content:flex-start; overflow-y:auto;
      z-index:200; font-family:'Orbitron',sans-serif;
      padding: 24px 16px 40px;
    `;

    overlay.innerHTML = `
      <div style="
        font-size:clamp(20px,4vw,38px); color:#00eeff; font-weight:700;
        text-shadow:0 0 30px #00eeff; letter-spacing:0.2em; margin-bottom:4px; text-align:center;
      ">⬡ TIDAL GENESIS ⬡</div>
      <div style="color:#aa77ff; font-size:clamp(9px,1.5vw,13px); letter-spacing:0.15em; margin-bottom:24px; text-align:center;">
        CONFIGURE YOUR MISSION
      </div>

      <div id="lobby-grid" style="
        display:grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap:20px; width:100%; max-width:1000px; margin-bottom:24px;
      ">

        <!-- DIFFICULTY -->
        <div class="lobby-card" id="card-difficulty">
          <div class="card-title">⚠ DIFFICULTY</div>
          <div class="card-body">
            <div id="diff-display" style="
              text-align:center; font-size:22px; font-weight:700;
              margin: 8px 0 4px; letter-spacing:0.15em;
            ">NORMAL</div>
            <div id="diff-desc" style="
              color:#88aacc; font-size:9px; line-height:1.6;
              text-align:center; margin-bottom:12px; letter-spacing:0.06em;
            ">Standard survival challenge.</div>
            <input type="range" id="diff-slider" min="1" max="4" value="2" style="
              width:100%; accent-color:#00eeff; cursor:pointer; height:6px;
            ">
            <div style="display:flex; justify-content:space-between; margin-top:6px; font-size:8px; color:#556677;">
              <span>EASY</span><span>NORMAL</span><span>HARD</span><span>BRUTAL</span>
            </div>
          </div>
        </div>

        <!-- SOLAR TYPE -->
        <div class="lobby-card" id="card-solar">
          <div class="card-title">☀ SOLAR TYPE</div>
          <div class="card-body">
            <div id="solar-random-row" style="
              display:flex; align-items:center; gap:10px;
              background:rgba(0,80,160,0.3); border-radius:8px;
              padding:8px 12px; cursor:pointer; border:2px solid rgba(0,200,255,0.6);
              margin-bottom:10px; transition:all 0.15s;
            " data-solarid="random">
              <span style="font-size:18px">🎲</span>
              <div>
                <div style="color:#00eeff; font-size:11px; font-weight:700; letter-spacing:0.1em;">RANDOM</div>
                <div style="color:#6688aa; font-size:9px;">Different every session</div>
              </div>
              <div id="solar-random-check" style="margin-left:auto; color:#00eeff; font-size:16px;">✓</div>
            </div>
            <div id="solar-list" style="display:flex; flex-direction:column; gap:6px;"></div>
          </div>
        </div>

        <!-- WORLD TYPE -->
        <div class="lobby-card" id="card-world" style="grid-column: 1 / -1;">
          <div class="card-title">🌍 WORLD TYPE</div>
          <div class="card-body">
            <div id="world-random-row" style="
              display:flex; align-items:center; gap:10px;
              background:rgba(60,0,100,0.3); border-radius:8px;
              padding:8px 12px; cursor:pointer; border:2px solid rgba(170,100,255,0.5);
              margin-bottom:12px; transition:all 0.15s;
            " data-worldid="random">
              <span style="font-size:18px">🎲</span>
              <div>
                <div style="color:#cc88ff; font-size:11px; font-weight:700; letter-spacing:0.1em;">RANDOM WORLD</div>
                <div style="color:#886699; font-size:9px;">Surprise biome every session</div>
              </div>
              <div id="world-random-check" style="margin-left:auto; color:#cc88ff; font-size:16px; display:none;">✓</div>
            </div>

            ${Object.entries(WORLD_CATEGORIES).map(([catId, cat]) => `
              <div style="margin-bottom:14px;">
                <div style="
                  color:${cat.color}; font-size:9px; font-weight:700;
                  letter-spacing:0.15em; margin-bottom:8px;
                  border-bottom:1px solid ${cat.color}33; padding-bottom:4px;
                ">${cat.emoji} ${cat.label}</div>
                <div class="world-grid" style="
                  display:grid; grid-template-columns:repeat(auto-fill,minmax(200px,1fr)); gap:8px;
                ">
                  ${WORLD_TYPES.filter(w => w.category === catId).map(w => `
                    <div class="world-card ${w.id === 'cryo_ocean' ? 'selected' : ''}"
                      data-worldid="${w.id}"
                      style="
                        background:rgba(0,10,30,0.7);
                        border:2px solid ${w.id === 'cryo_ocean' ? cat.color : cat.color + '44'};
                        border-radius:8px; padding:10px 12px; cursor:pointer;
                        transition:all 0.15s; position:relative;
                      ">
                      <div style="font-size:16px; margin-bottom:4px;">${w.emoji}</div>
                      <div style="color:#ddeeff; font-size:10px; font-weight:700; letter-spacing:0.08em; margin-bottom:2px;">${w.name}</div>
                      <div style="color:#6688aa; font-size:8px; margin-bottom:5px; font-style:italic;">${w.subtitle}</div>
                      <div style="color:#556677; font-size:7.5px; line-height:1.5;">${w.critterName}: ${w.critterDesc.substring(0, 80)}…</div>
                      <div style="
                        margin-top:6px; color:${cat.color}; font-size:7px;
                        letter-spacing:0.06em; font-weight:700;
                      ">${w.mechanic}</div>
                      <div class="world-check" style="
                        display:${w.id === 'cryo_ocean' ? 'block' : 'none'};
                        position:absolute; top:6px; right:8px;
                        color:${cat.color}; font-size:14px;
                      ">✓</div>
                    </div>
                  `).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        </div>

      </div>

      <!-- World preview / lore panel -->
      <div id="world-preview" style="
        max-width:1000px; width:100%; background:rgba(0,15,40,0.85);
        border:1px solid rgba(0,200,255,0.25); border-radius:12px;
        padding:16px 24px; margin-bottom:24px;
        display:grid; grid-template-columns:1fr 1fr; gap:16px;
      ">
        <div>
          <div id="preview-title" style="color:#00eeff; font-size:14px; font-weight:700; letter-spacing:0.1em; margin-bottom:6px;"></div>
          <div id="preview-desc" style="color:#88aacc; font-size:10px; line-height:1.7; letter-spacing:0.05em;"></div>
        </div>
        <div>
          <div style="color:#aa77ff; font-size:9px; font-weight:700; letter-spacing:0.12em; margin-bottom:6px;">CREATURE LORE</div>
          <div id="preview-critter-name" style="color:#00ffcc; font-size:11px; font-weight:700; margin-bottom:4px;"></div>
          <div id="preview-critter-desc" style="color:#88aacc; font-size:9px; line-height:1.7;"></div>
          <div id="preview-mechanic" style="
            margin-top:10px; padding:6px 10px; border-radius:6px;
            background:rgba(255,150,0,0.1); border:1px solid rgba(255,150,0,0.3);
            color:#ffaa44; font-size:8px; letter-spacing:0.06em;
          "></div>
        </div>
      </div>

      <!-- LAUNCH BUTTON -->
      <button id="lobby-launch" style="
        background:rgba(0,80,160,0.9); border:2px solid #00eeff; border-radius:12px;
        padding:14px 56px; color:#00eeff; font-family:'Orbitron',sans-serif;
        font-size:clamp(12px,2vw,18px); letter-spacing:0.2em; cursor:pointer;
        text-shadow:0 0 10px #00eeff; box-shadow:0 0 30px rgba(0,200,255,0.4);
        transition:all 0.15s; font-weight:700;
      ">⬡ LAUNCH MISSION ⬡</button>
      <div id="lobby-summary" style="
        margin-top:12px; color:#556677; font-size:9px; letter-spacing:0.08em; text-align:center;
      "></div>
    `;

    document.body.appendChild(overlay);
    this._overlay = overlay;

    // Inject shared card styles
    const style = document.createElement('style');
    style.textContent = `
      .lobby-card {
        background:rgba(0,12,35,0.88);
        border:1px solid rgba(0,200,255,0.2);
        border-radius:12px; padding:16px 18px;
      }
      .card-title {
        color:#00eeff; font-size:10px; font-weight:700;
        letter-spacing:0.15em; margin-bottom:12px;
        border-bottom:1px solid rgba(0,200,255,0.2); padding-bottom:8px;
      }
      .card-body { }
      .world-card:hover {
        border-color:#00eeff !important;
        background:rgba(0,40,80,0.7) !important;
      }
      .world-card.selected {
        background:rgba(0,30,70,0.85) !important;
      }
      #lobby-launch:hover {
        background:rgba(0,140,240,0.95);
        box-shadow:0 0 50px rgba(0,220,255,0.7);
        transform:scale(1.03);
      }
    `;
    document.head.appendChild(style);

    this._buildSolarList();
    this._attachEvents();
    this._updatePreview('cryo_ocean');
    this._updateSummary();
  }

  _buildSolarList() {
    const list = document.getElementById('solar-list');
    if (!list) return;

    SOLAR_TYPES.forEach(st => {
      const row = document.createElement('div');
      row.dataset.solarid = st.name;
      row.style.cssText = `
        display:flex; align-items:center; gap:10px;
        background:rgba(0,20,50,0.5); border-radius:8px;
        padding:7px 12px; cursor:pointer;
        border:2px solid transparent; transition:all 0.15s;
      `;
      const hex = hexColor(st.glowColor);
      row.innerHTML = `
        <div style="width:10px;height:10px;border-radius:50%;background:${hex};flex-shrink:0;box-shadow:0 0 6px ${hex};"></div>
        <div style="flex:1;">
          <div style="color:#ddeeff; font-size:10px; font-weight:700; letter-spacing:0.08em;">${st.name}</div>
          <div style="color:#556677; font-size:8px;">${st.subtitle} — ×${st.difficulty} difficulty</div>
        </div>
        <div class="solar-check" style="color:${hex}; font-size:14px; display:none;">✓</div>
      `;
      row.addEventListener('click', () => this._selectSolar(st.name));
      list.appendChild(row);
    });
  }

  _attachEvents() {
    // Difficulty slider
    const slider = document.getElementById('diff-slider');
    slider.addEventListener('input', () => {
      this._config.difficulty = parseInt(slider.value);
      this._updateDiffDisplay();
      this._updateSummary();
    });

    // Solar random
    document.getElementById('solar-random-row').addEventListener('click', () => {
      this._selectSolar('random');
    });

    // World random
    document.getElementById('world-random-row').addEventListener('click', () => {
      this._selectWorld('random');
    });

    // World cards
    document.querySelectorAll('.world-card').forEach(card => {
      card.addEventListener('click', () => {
        this._selectWorld(card.dataset.worldid);
      });
    });

    // Launch
    document.getElementById('lobby-launch').addEventListener('click', () => {
      this._launch();
    });

    // Init display
    this._updateDiffDisplay();
  }

  _selectSolar(name) {
    this._config.solarId = name;

    // Update random row highlight
    const randomRow = document.getElementById('solar-random-row');
    const randomCheck = document.getElementById('solar-random-check');
    const isRandom = name === 'random';
    randomRow.style.borderColor = isRandom ? 'rgba(0,200,255,0.6)' : 'transparent';
    randomRow.style.background = isRandom ? 'rgba(0,80,160,0.3)' : 'rgba(0,20,50,0.3)';
    randomCheck.style.display = isRandom ? 'block' : 'none';

    // Update all solar rows
    document.querySelectorAll('#solar-list > div').forEach(row => {
      const isSelected = row.dataset.solarid === name;
      const hex = this._getSolarHex(row.dataset.solarid);
      row.style.borderColor = isSelected ? hex : 'transparent';
      row.style.background = isSelected ? 'rgba(0,40,80,0.6)' : 'rgba(0,20,50,0.5)';
      row.querySelector('.solar-check').style.display = isSelected ? 'block' : 'none';
    });

    this._updateSummary();
  }

  _selectWorld(id) {
    this._config.worldId = id;
    const isRandom = id === 'random';

    // Update random row
    const randomRow = document.getElementById('world-random-row');
    const randomCheck = document.getElementById('world-random-check');
    randomRow.style.borderColor = isRandom ? 'rgba(170,100,255,0.8)' : 'rgba(170,100,255,0.5)';
    randomRow.style.background  = isRandom ? 'rgba(80,0,160,0.4)' : 'rgba(60,0,100,0.3)';
    randomCheck.style.display   = isRandom ? 'block' : 'none';

    // Update all world cards
    document.querySelectorAll('.world-card').forEach(card => {
      const selected = card.dataset.worldid === id;
      const catId = WORLD_TYPES.find(w => w.id === card.dataset.worldid)?.category;
      const catColor = WORLD_CATEGORIES[catId]?.color || '#00eeff';
      card.style.borderColor = selected ? catColor : catColor + '44';
      card.style.background  = selected ? 'rgba(0,30,70,0.85)' : 'rgba(0,10,30,0.7)';
      card.querySelector('.world-check').style.display = selected ? 'block' : 'none';
    });

    // Update preview
    if (!isRandom) this._updatePreview(id);
    else this._updatePreview(null);

    this._updateSummary();
  }

  _updatePreview(worldId) {
    const w = worldId ? WORLD_TYPES.find(w => w.id === worldId) : null;
    const titleEl   = document.getElementById('preview-title');
    const descEl    = document.getElementById('preview-desc');
    const cNameEl   = document.getElementById('preview-critter-name');
    const cDescEl   = document.getElementById('preview-critter-desc');
    const mechEl    = document.getElementById('preview-mechanic');

    if (!w) {
      if (titleEl) titleEl.textContent = '🎲 Random World Selected';
      if (descEl)  descEl.textContent  = 'A surprise biome will be chosen when you launch. Each world type has unique creatures, obstacles, and hazards.';
      if (cNameEl) cNameEl.textContent = '';
      if (cDescEl) cDescEl.textContent = '';
      if (mechEl)  mechEl.textContent  = '';
      return;
    }

    if (titleEl) titleEl.textContent = `${w.emoji} ${w.name} — ${w.subtitle}`;
    if (descEl)  descEl.textContent  = w.description;
    if (cNameEl) cNameEl.textContent = `◎ ${w.critterName}`;
    if (cDescEl) cDescEl.textContent = w.critterDesc;
    if (mechEl)  mechEl.textContent  = `⚙ MECHANIC: ${w.mechanic}`;
  }

  _updateDiffDisplay() {
    const d = this._config.difficulty;
    const el    = document.getElementById('diff-display');
    const descEl = document.getElementById('diff-desc');
    if (el) {
      el.textContent = DIFFICULTY_LABELS[d];
      el.style.color = DIFFICULTY_COLORS[d];
      el.style.textShadow = `0 0 16px ${DIFFICULTY_COLORS[d]}`;
    }
    if (descEl) descEl.textContent = DIFFICULTY_DESC[d];
  }

  _updateSummary() {
    const el = document.getElementById('lobby-summary');
    if (!el) return;
    const wLabel = this._config.worldId === 'random'
      ? 'Random World'
      : WORLD_TYPES.find(w => w.id === this._config.worldId)?.name || '';
    const sLabel = this._config.solarId === 'random'
      ? 'Random Star'
      : this._config.solarId;
    const dLabel = DIFFICULTY_LABELS[this._config.difficulty];
    el.textContent = `${wLabel}  ·  ${sLabel}  ·  ${dLabel}`;
  }

  _getSolarHex(name) {
    const st = SOLAR_TYPES.find(s => s.name === name);
    if (!st) return '#aabbcc';
    return hexColor(st.glowColor);
  }

  _launch() {
    const config = {
      worldId:    this._config.worldId,
      solarId:    this._config.solarId,
      difficulty: this._config.difficulty,
      // Derived values used by game systems
      deathMult:  DIFFICULTY_DEATH_MULT[this._config.difficulty],
      safeShrink: DIFFICULTY_SAFE_SHRINK[this._config.difficulty],
    };

    // Resolve random world
    if (config.worldId === 'random') {
      config.worldId = WORLD_TYPES[Math.floor(Math.random() * WORLD_TYPES.length)].id;
    }

    // Fade out and remove
    this._overlay.style.transition = 'opacity 0.4s';
    this._overlay.style.opacity = '0';
    setTimeout(() => {
      this._overlay.remove();
      if (this._resolvePromise) this._resolvePromise(config);
    }, 420);
  }
}

// Difficulty helpers — exported so game systems can use them
export const DIFF_DEATH_MULT  = DIFFICULTY_DEATH_MULT;
export const DIFF_SAFE_SHRINK = DIFFICULTY_SAFE_SHRINK;
