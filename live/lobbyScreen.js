// ========================
// TIDAL GENESIS v4.00 — Lobby / Mission Config Screen
// CRITICAL FIX: DIFFICULTY_SAFE_SHRINK signs corrected strictly monotonic
//   EASY = -0.07 (WIDER safe band) -> NORMAL = 0 -> HARD = +0.045 -> BRUTAL = +0.095 (NARROWER!)
// Added Deterministic Seed Input (§4.3), Resume Saved Expedition checkpoint banner,
// world mastery stars from genesisArchive, and zero bare Math.random() on random-world pick.
// ========================
import { WORLD_TYPES, WORLD_CATEGORIES } from './worldTypes.js';
import { SOLAR_TYPES, reseed, rng, formatSeedCode } from './sessionSeed.js';
import { genesisArchive } from './genesisSystems.js';

function hexColor(n) {
  return '#' + n.toString(16).padStart(6, '0');
}

const DEFAULT_CONFIG = {
  worldId:    'cryo_ocean',
  solarId:    'random',
  difficulty: 2,
  seedText:   '',
};

const DIFFICULTY_LABELS = ['', 'EASY', 'NORMAL', 'HARD', 'BRUTAL'];
const DIFFICULTY_COLORS = ['', '#44ff88', '#00eeff', '#ff8800', '#ff2244'];
const DIFFICULTY_DESC   = [
  '',
  'Wider terminator refuge (+14% band width). Hardy critters. Forgiving tides.',
  'Standard M.S.V. Thalassa survey parameters. Balanced tidal envelope.',
  'Narrowed safe band (-9% width). Rapid hazard escalation & volatile panic.',
  'Razor-thin twilight corridor (-19% width). Extreme lethality. Masters only.',
];
const DIFFICULTY_DEATH_MULT  = [0, 0.35, 1.0, 2.2, 4.5];
// FIXED v4.00: Added to safeMin and subtracted from safeMax — negative = WIDER, positive = NARROWER!
const DIFFICULTY_SAFE_SHRINK = [0, -0.07, 0.0, 0.045, 0.095];

export class LobbyScreen {
  constructor(prefill = null) {
    this._config = { ...DEFAULT_CONFIG };
    if (prefill) {
      if (prefill.worldId) this._config.worldId = prefill.worldId;
      if (prefill.solarId) this._config.solarId = prefill.solarId;
      if (prefill.seed)    this._config.seedText = String(prefill.seed);
      if (prefill.difficulty) {
        if (typeof prefill.difficulty === 'number') this._config.difficulty = prefill.difficulty;
        else {
          const idx = DIFFICULTY_LABELS.indexOf(String(prefill.difficulty).toUpperCase());
          if (idx > 0) this._config.difficulty = idx;
        }
      }
    }
    this._resolvePromise = null;
    this._overlay = null;
  }

  show() {
    return new Promise(resolve => {
      this._resolvePromise = resolve;
      this._buildUI();
    });
  }

  _buildUI() {
    const existing = document.getElementById('lobby-overlay');
    if (existing) existing.remove();

    const saved = genesisArchive.getSavedRun();
    const savedWorld = saved ? WORLD_TYPES.find(w => w.id === saved.worldId) : null;

    const overlay = document.createElement('div');
    overlay.id = 'lobby-overlay';
    overlay.style.cssText = `
      position:fixed; top:0; left:0; width:100%; height:100%;
      background:
        linear-gradient(rgba(0,0,15,0.82), rgba(0,0,15,0.93)),
        url('assets/lobby-background.webp') center/cover no-repeat,
        #000010;
      display:flex; flex-direction:column; align-items:center;
      justify-content:flex-start; overflow-y:auto;
      z-index:200; font-family:'Orbitron','Segoe UI',system-ui,sans-serif;
      padding: 20px 16px 68px;
    `;

    const resumeHtml = saved && savedWorld ? `
      <div id="resume-banner" style="
        width:100%; max-width:1000px; margin-bottom:14px;
        background:rgba(0,55,75,0.82); border:1.5px solid #00ffcc; border-radius:10px;
        padding:10px 16px; display:flex; align-items:center; justify-content:space-between; gap:12px; flex-wrap:wrap;
      ">
        <div style="font-size:10px; color:#ccffee; letter-spacing:0.06em;">
          <b style="color:#00ffcc;">💾 EXPEDITION CHECKPOINT FOUND:</b>
          ${savedWorld.emoji} ${savedWorld.name} · Round ${saved.round} · ${(saved.score || 0).toLocaleString()} pts · Seed <span style="color:#ffcc44;">${saved.seedCode || ''}</span>
        </div>
        <div style="display:flex;gap:8px;">
          <button id="lobby-resume-btn" style="
            background:rgba(0,130,115,0.92); border:1.5px solid #00ffcc; border-radius:7px;
            padding:6px 14px; color:#ffffff; font-family:inherit; font-size:9.5px;
            letter-spacing:0.12em; cursor:pointer; font-weight:700;
          ">▶ RESUME</button>
          <button id="lobby-discard-btn" style="
            background:rgba(60,15,20,0.8); border:1px solid rgba(255,100,100,0.45); border-radius:7px;
            padding:6px 10px; color:#ff8888; font-family:inherit; font-size:9px; cursor:pointer;
          ">✕ DISCARD</button>
        </div>
      </div>` : '';

    overlay.innerHTML = `
      <div style="
        font-size:clamp(20px,3.6vw,34px); color:#00eeff; font-weight:700;
        text-shadow:0 0 28px #00eeff; letter-spacing:0.2em; margin-bottom:3px; text-align:center;
      ">⬡ TIDAL GENESIS ⬡</div>
      <div style="color:#aa77ff; font-size:clamp(9px,1.3vw,12px); letter-spacing:0.16em; margin-bottom:16px; text-align:center;">
        M.S.V. THALASSA · CONFIGURE EXPEDITION PARAMETERS
      </div>

      ${resumeHtml}

      <div id="lobby-grid" style="
        display:grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr));
        gap:16px; width:100%; max-width:1000px; margin-bottom:16px;
      ">
        <!-- DIFFICULTY + DETERMINISTIC SEED -->
        <div class="lobby-card" id="card-difficulty">
          <div class="card-title">⚠ DIFFICULTY &amp; SEED</div>
          <div class="card-body">
            <div id="diff-display" style="
              text-align:center; font-size:20px; font-weight:700;
              margin: 4px 0 4px; letter-spacing:0.15em;
            ">NORMAL</div>
            <div id="diff-desc" style="
              color:#88aacc; font-size:9px; line-height:1.55;
              text-align:center; margin-bottom:10px; letter-spacing:0.05em;
            "></div>
            <input type="range" id="diff-slider" min="1" max="4" value="${this._config.difficulty}" style="
              width:100%; accent-color:#00eeff; cursor:pointer; height:6px;
            ">
            <div style="display:flex; justify-content:space-between; margin-top:5px; font-size:8px; color:#667788;">
              <span>EASY</span><span>NORMAL</span><span>HARD</span><span>BRUTAL</span>
            </div>

            <div style="margin-top:16px; padding-top:12px; border-top:1px solid rgba(0,200,255,0.2);">
              <div style="color:#00eeff;font-size:9px;font-weight:700;letter-spacing:0.12em;margin-bottom:6px;">
                🧭 DETERMINISTIC SEED (OPTIONAL)
              </div>
              <div style="display:flex;gap:6px;">
                <input type="text" id="lobby-seed-input" value="${this._config.seedText || ''}"
                  placeholder="Blank = Random · e.g. YEL-A1B2C3D4"
                  maxlength="24"
                  style="
                    flex:1; background:rgba(0,18,45,0.9); border:1px solid rgba(0,200,255,0.42);
                    border-radius:6px; padding:7px 10px; color:#00ffcc;
                    font-family:inherit; font-size:10px; letter-spacing:0.08em; outline:none;
                    user-select:text; -webkit-user-select:text;
                  ">
                <button id="lobby-seed-roll" title="Generate deterministic seed" style="
                  background:rgba(0,55,105,0.88); border:1px solid rgba(0,220,255,0.45);
                  border-radius:6px; padding:6px 10px; color:#00eeff;
                  font-family:inherit; font-size:10px; cursor:pointer;
                ">🎲</button>
              </div>
              <div style="color:#6688aa;font-size:8px;margin-top:5px;line-height:1.45;">
                Enter any seed code or phrase to reproduce identical moon orbits, continents, and tides.
              </div>
            </div>
          </div>
        </div>

        <!-- SOLAR TYPE -->
        <div class="lobby-card" id="card-solar">
          <div class="card-title">☀ STAR CLASS (REAL THERMODYNAMICS)</div>
          <div class="card-body">
            <div id="solar-random-row" style="
              display:flex; align-items:center; gap:10px;
              background:rgba(0,80,160,0.3); border-radius:8px;
              padding:7px 10px; cursor:pointer; border:2px solid rgba(0,200,255,0.6);
              margin-bottom:8px; transition:all 0.14s;
            " data-solarid="random">
              <span style="font-size:16px">🎲</span>
              <div>
                <div style="color:#00eeff; font-size:10px; font-weight:700; letter-spacing:0.1em;">RANDOM STAR</div>
                <div style="color:#6688aa; font-size:8.5px;">Seed-selected stellar class</div>
              </div>
              <div id="solar-random-check" style="margin-left:auto; color:#00eeff; font-size:15px;">✓</div>
            </div>
            <div id="solar-list" style="display:flex; flex-direction:column; gap:5px;"></div>
          </div>
        </div>

        <!-- WORLD TYPE -->
        <div class="lobby-card" id="card-world" style="grid-column: 1 / -1;">
          <div class="card-title">🌍 EXO-WORLD BIOME (8 WORLDS)</div>
          <div class="card-body">
            <div id="world-random-row" style="
              display:flex; align-items:center; gap:10px;
              background:rgba(60,0,100,0.3); border-radius:8px;
              padding:7px 10px; cursor:pointer; border:2px solid rgba(170,100,255,0.5);
              margin-bottom:10px; transition:all 0.14s;
            " data-worldid="random">
              <span style="font-size:16px">🎲</span>
              <div>
                <div style="color:#cc88ff; font-size:10px; font-weight:700; letter-spacing:0.1em;">RANDOM WORLD</div>
                <div style="color:#886699; font-size:8.5px;">Seed-selected surprise exo-world</div>
              </div>
              <div id="world-random-check" style="margin-left:auto; color:#cc88ff; font-size:15px; display:none;">✓</div>
            </div>

            ${Object.entries(WORLD_CATEGORIES).map(([catId, cat]) => `
              <div style="margin-bottom:12px;">
                <div style="
                  color:${cat.color}; font-size:8.5px; font-weight:700;
                  letter-spacing:0.15em; margin-bottom:7px;
                  border-bottom:1px solid ${cat.color}33; padding-bottom:3px;
                ">${cat.emoji} ${cat.label}</div>
                <div class="world-grid" style="
                  display:grid; grid-template-columns:repeat(auto-fill,minmax(205px,1fr)); gap:8px;
                ">
                  ${WORLD_TYPES.filter(w => w.category === catId).map(w => {
                    const mast = genesisArchive.data.worldMastery[w.id];
                    const starStr = mast && mast.bestStars ? '★'.repeat(mast.bestStars) + '☆'.repeat(3 - mast.bestStars) : '';
                    return `
                      <div class="world-card ${w.id === this._config.worldId ? 'selected' : ''}"
                        data-worldid="${w.id}"
                        style="
                          background:rgba(0,10,30,0.72);
                          border:2px solid ${w.id === this._config.worldId ? cat.color : cat.color + '44'};
                          border-radius:8px; padding:9px 11px; cursor:pointer;
                          transition:all 0.14s; position:relative;
                        ">
                        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px;">
                          <span style="font-size:15px;">${w.emoji}</span>
                          <span style="color:#ffcc44;font-size:9px;letter-spacing:0.1em;">${starStr}</span>
                        </div>
                        <div style="color:#ddeeff; font-size:10px; font-weight:700; letter-spacing:0.08em; margin-bottom:2px;">${w.name}</div>
                        <div style="color:#6688aa; font-size:8px; margin-bottom:4px; font-style:italic;">${w.subtitle}</div>
                        <div style="color:#556677; font-size:7.5px; line-height:1.45;">${w.critterName}: ${w.critterDesc.substring(0, 74)}…</div>
                        <div style="margin-top:5px; color:${cat.color}; font-size:7.5px; letter-spacing:0.05em; font-weight:700;">${w.mechanic}</div>
                        <div class="world-check" style="
                          display:${w.id === this._config.worldId ? 'block' : 'none'};
                          position:absolute; top:6px; right:8px; color:${cat.color}; font-size:14px;
                        ">✓</div>
                      </div>`;
                  }).join('')}
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      </div>

      <!-- World preview / lore panel -->
      <div id="world-preview" style="
        max-width:1000px; width:100%; background:rgba(0,15,40,0.86);
        border:1px solid rgba(0,200,255,0.28); border-radius:12px;
        padding:13px 20px; margin-bottom:16px;
        display:grid; grid-template-columns:1fr 1fr; gap:16px;
      ">
        <div>
          <div id="preview-title" style="color:#00eeff; font-size:13px; font-weight:700; letter-spacing:0.1em; margin-bottom:5px;"></div>
          <div id="preview-desc" style="color:#88aacc; font-size:9.5px; line-height:1.65;"></div>
        </div>
        <div>
          <div style="color:#aa77ff; font-size:8.5px; font-weight:700; letter-spacing:0.12em; margin-bottom:4px;">NATIVE EXTREMOPHILES</div>
          <div id="preview-critter-name" style="color:#00ffcc; font-size:10.5px; font-weight:700; margin-bottom:3px;"></div>
          <div id="preview-critter-desc" style="color:#88aacc; font-size:9px; line-height:1.6;"></div>
          <div id="preview-mechanic" style="
            margin-top:8px; padding:5px 9px; border-radius:6px;
            background:rgba(255,150,0,0.1); border:1px solid rgba(255,150,0,0.3);
            color:#ffaa44; font-size:8px; letter-spacing:0.06em;
          "></div>
        </div>
      </div>

      <!-- LAUNCH BUTTON -->
      <button id="lobby-launch" style="
        background:rgba(0,80,160,0.92); border:2px solid #00eeff; border-radius:12px;
        padding:12px 50px; color:#00eeff; font-family:inherit;
        font-size:clamp(12px,1.8vw,16px); letter-spacing:0.2em; cursor:pointer;
        text-shadow:0 0 10px #00eeff; box-shadow:0 0 26px rgba(0,200,255,0.38);
        transition:all 0.14s; font-weight:700;
      ">⬡ LAUNCH MISSION ⬡</button>
      <div id="lobby-summary" style="
        margin-top:10px; color:#6688aa; font-size:9px; letter-spacing:0.08em; text-align:center;
      "></div>
    `;

    document.body.appendChild(overlay);
    this._overlay = overlay;

    if (!document.getElementById('lobby-style')) {
      const style = document.createElement('style');
      style.id = 'lobby-style';
      style.textContent = `
        .lobby-card { background:rgba(0,12,35,0.9); border:1px solid rgba(0,200,255,0.24); border-radius:12px; padding:14px 16px; }
        .card-title { color:#00eeff; font-size:9.5px; font-weight:700; letter-spacing:0.15em; margin-bottom:10px; border-bottom:1px solid rgba(0,200,255,0.2); padding-bottom:6px; }
        .world-card:hover { border-color:#00eeff !important; background:rgba(0,40,80,0.75) !important; }
        .world-card.selected { background:rgba(0,30,70,0.88) !important; }
        #lobby-launch:hover { background:rgba(0,140,240,0.95); box-shadow:0 0 42px rgba(0,220,255,0.68); transform:scale(1.02); }
      `;
      document.head.appendChild(style);
    }

    this._buildSolarList();
    this._attachEvents(saved);
    this._selectSolar(this._config.solarId);
    this._selectWorld(this._config.worldId);
    this._updateDiffDisplay();
    this._updateSummary();
  }

  _buildSolarList() {
    const list = document.getElementById('solar-list');
    if (!list) return;
    SOLAR_TYPES.forEach(st => {
      const row = document.createElement('div');
      row.dataset.solarid = st.name;
      row.style.cssText = `
        display:flex; align-items:center; gap:9px;
        background:rgba(0,20,50,0.52); border-radius:7px;
        padding:6px 10px; cursor:pointer; border:2px solid transparent; transition:all 0.14s;
      `;
      const hex = hexColor(st.glowColor);
      row.innerHTML = `
        <div style="width:9px;height:9px;border-radius:50%;background:${hex};flex-shrink:0;box-shadow:0 0 6px ${hex};"></div>
        <div style="flex:1;">
          <div style="color:#ddeeff; font-size:9.5px; font-weight:700; letter-spacing:0.08em;">${st.name}</div>
          <div style="color:#667788; font-size:8px;">${st.subtitle} · ×${st.difficulty}</div>
        </div>
        <div class="solar-check" style="color:${hex}; font-size:13px; display:none;">✓</div>
      `;
      row.addEventListener('click', () => this._selectSolar(st.name));
      list.appendChild(row);
    });
  }

  _attachEvents(saved) {
    const slider = document.getElementById('diff-slider');
    slider.addEventListener('input', () => {
      this._config.difficulty = parseInt(slider.value, 10);
      this._updateDiffDisplay();
      this._updateSummary();
    });

    const seedInput = document.getElementById('lobby-seed-input');
    if (seedInput) {
      seedInput.addEventListener('input', () => {
        this._config.seedText = seedInput.value.trim();
        this._updateSummary();
      });
    }
    const seedRoll = document.getElementById('lobby-seed-roll');
    if (seedRoll && seedInput) {
      seedRoll.addEventListener('click', () => {
        const rolled = (Math.floor(Date.now() * 2654435761) ^ Math.floor(performance.now() * 1000)) >>> 0;
        const code = formatSeedCode(this._config.solarId === 'random' ? 'TID' : this._config.solarId, rolled);
        seedInput.value = code;
        this._config.seedText = code;
        this._updateSummary();
      });
    }

    document.getElementById('solar-random-row').addEventListener('click', () => this._selectSolar('random'));
    document.getElementById('world-random-row').addEventListener('click', () => this._selectWorld('random'));
    document.querySelectorAll('.world-card').forEach(card => {
      card.addEventListener('click', () => this._selectWorld(card.dataset.worldid));
    });
    document.getElementById('lobby-launch').addEventListener('click', () => this._launch(null));

    const resumeBtn = document.getElementById('lobby-resume-btn');
    if (resumeBtn && saved) {
      resumeBtn.addEventListener('click', () => this._launch(saved));
    }
    const discardBtn = document.getElementById('lobby-discard-btn');
    if (discardBtn) {
      discardBtn.addEventListener('click', () => {
        genesisArchive.clearSavedRun();
        const b = document.getElementById('resume-banner');
        if (b) b.remove();
      });
    }
  }

  _selectSolar(name) {
    this._config.solarId = name;
    const randomRow = document.getElementById('solar-random-row');
    const randomCheck = document.getElementById('solar-random-check');
    const isRandom = name === 'random';
    if (randomRow) {
      randomRow.style.borderColor = isRandom ? 'rgba(0,200,255,0.65)' : 'transparent';
      randomRow.style.background = isRandom ? 'rgba(0,80,160,0.32)' : 'rgba(0,20,50,0.32)';
    }
    if (randomCheck) randomCheck.style.display = isRandom ? 'block' : 'none';

    document.querySelectorAll('#solar-list > div').forEach(row => {
      const isSelected = row.dataset.solarid === name;
      const hex = this._getSolarHex(row.dataset.solarid);
      row.style.borderColor = isSelected ? hex : 'transparent';
      row.style.background = isSelected ? 'rgba(0,40,80,0.62)' : 'rgba(0,20,50,0.5)';
      row.querySelector('.solar-check').style.display = isSelected ? 'block' : 'none';
    });
    this._updateSummary();
  }

  _selectWorld(id) {
    this._config.worldId = id;
    const isRandom = id === 'random';
    const randomRow = document.getElementById('world-random-row');
    const randomCheck = document.getElementById('world-random-check');
    if (randomRow) {
      randomRow.style.borderColor = isRandom ? 'rgba(170,100,255,0.82)' : 'rgba(170,100,255,0.45)';
      randomRow.style.background  = isRandom ? 'rgba(80,0,160,0.42)' : 'rgba(60,0,100,0.28)';
    }
    if (randomCheck) randomCheck.style.display = isRandom ? 'block' : 'none';

    document.querySelectorAll('.world-card').forEach(card => {
      const selected = card.dataset.worldid === id;
      const catId = WORLD_TYPES.find(w => w.id === card.dataset.worldid)?.category;
      const catColor = WORLD_CATEGORIES[catId]?.color || '#00eeff';
      card.style.borderColor = selected ? catColor : catColor + '44';
      card.style.background  = selected ? 'rgba(0,30,70,0.88)' : 'rgba(0,10,30,0.72)';
      card.querySelector('.world-check').style.display = selected ? 'block' : 'none';
    });
    this._updatePreview(isRandom ? null : id);
    this._updateSummary();
  }

  _updatePreview(worldId) {
    const w = worldId ? WORLD_TYPES.find(item => item.id === worldId) : null;
    const titleEl = document.getElementById('preview-title');
    const descEl  = document.getElementById('preview-desc');
    const cNameEl = document.getElementById('preview-critter-name');
    const cDescEl = document.getElementById('preview-critter-desc');
    const mechEl  = document.getElementById('preview-mechanic');

    if (!w) {
      if (titleEl) titleEl.textContent = '🎲 Seed-Selected Exo-World';
      if (descEl)  descEl.textContent  = 'Your expedition seed selects a surprise exo-world biome upon launch, complete with matched native extremophiles and orbital mechanics.';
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
    const el     = document.getElementById('diff-display');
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
    const sLabel = this._config.solarId === 'random' ? 'Random Star' : this._config.solarId;
    const dLabel = DIFFICULTY_LABELS[this._config.difficulty];
    const seedPart = this._config.seedText ? `  ·  Seed ${this._config.seedText.toUpperCase()}` : '  ·  Fresh Seed';
    el.textContent = `${wLabel}  ·  ${sLabel}  ·  ${dLabel}${seedPart}`;
  }

  _getSolarHex(name) {
    const st = SOLAR_TYPES.find(s => s.name === name);
    return st ? hexColor(st.glowColor) : '#aabbcc';
  }

  _launch(savedCheckpoint) {
    let config;
    if (savedCheckpoint) {
      const diff = savedCheckpoint.difficulty || 2;
      reseed(savedCheckpoint.seed || savedCheckpoint.seedCode || Date.now(), true);
      config = {
        worldId:    savedCheckpoint.worldId || 'cryo_ocean',
        solarId:    savedCheckpoint.solarId || 'random',
        difficulty: diff,
        deathMult:  DIFFICULTY_DEATH_MULT[diff],
        safeShrink: DIFFICULTY_SAFE_SHRINK[diff],
        seedText:   savedCheckpoint.seedCode || '',
        explicitSeed: true,
        resumeCheckpoint: savedCheckpoint,
      };
    } else {
      const hasCustomSeed = Boolean(this._config.seedText && this._config.seedText.trim().length > 0);
      if (hasCustomSeed) {
        reseed(this._config.seedText.trim(), true);
      } else {
        reseed((Math.floor(Date.now() * 2654435761) ^ Math.floor(performance.now() * 997)) >>> 0, false);
      }
      config = {
        worldId:      this._config.worldId,
        solarId:      this._config.solarId,
        difficulty:   this._config.difficulty,
        deathMult:    DIFFICULTY_DEATH_MULT[this._config.difficulty],
        safeShrink:   DIFFICULTY_SAFE_SHRINK[this._config.difficulty],
        seedText:     this._config.seedText || '',
        explicitSeed: hasCustomSeed,
        resumeCheckpoint: null,
      };
      // Deterministic rng() selection for random world!
      if (config.worldId === 'random') {
        config.worldId = WORLD_TYPES[Math.floor(rng() * WORLD_TYPES.length)].id;
      }
    }

    if (this._overlay) {
      this._overlay.style.transition = 'opacity 0.35s';
      this._overlay.style.opacity = '0';
      setTimeout(() => {
        if (this._overlay) this._overlay.remove();
        this._overlay = null;
        if (this._resolvePromise) this._resolvePromise(config);
      }, 360);
    } else if (this._resolvePromise) {
      this._resolvePromise(config);
    }
  }
}

export const DIFF_DEATH_MULT  = DIFFICULTY_DEATH_MULT;
export const DIFF_SAFE_SHRINK = DIFFICULTY_SAFE_SHRINK;
