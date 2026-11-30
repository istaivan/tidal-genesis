// ========================
// TIDAL GENESIS v4.00 — RoundManager
// Streamlined 1-card Pre-Mission Dispatch (gas-giant aware), C99 WASM single score authority
// pushing live score to #score-val, D WASM + .geo thermal-vent credit yields,
// Between-Round Genesis Evolution Trait Picker, Round 5 Tidal Genesis Ascension victory arc,
// 12 Achievement hooks, Mid-Session Checkpoint save/resume, & Harmonized Zero-Overlap HUD!
// ========================
import { rng, formatSeedCode, getSessionSeed, wasExplicitSeed } from './sessionSeed.js';
import { highScores, promptInitials, buildLeaderboardHTML, bindLeaderboardInteractions } from './highScoreSystem.js';
import { genesisArchive, EVOLUTION_TRAITS } from './genesisSystems.js';
import { musicPlayer } from './music/musicPlayer.js';
import { GAME_VERSION } from './version.js';

const ROUND_DURATIONS = [60, 75, 90, 105, 120];
const BASE_CRITTERS   = [14, 18, 22, 28, 34];

export class RoundManager {
  constructor(scene, critterSystem, tideSystem, launchConfig = null, callbacks = {}) {
    this.scene        = scene;
    this.critterSys   = critterSystem;
    this.tideSystem   = tideSystem;
    this.launchConfig = launchConfig || {};
    this.callbacks    = callbacks || {};
    this.voxelGrid    = null;
    this.planet       = critterSystem ? critterSystem.planet : null;
    this.moonSystem   = tideSystem ? tideSystem.moonSystem : null;

    this.round         = 0;
    this.roundTime     = 0;
    this.roundDuration = 60;
    this.state         = 'dispatch'; // 'dispatch'|'playing'|'roundEnd'|'gameOver'|'initials'|'shop'
    this.totalScore    = 0;
    this.roundScore    = 0;
    this.roundHistory  = [];
    this.strengthLevel = 2;

    this.credits       = 0;
    this._totalCreditsEarned = 0;
    this._lastDisplayedCredits = -1;
    this._lastDisplayedScore = -1;
    this._lastRoundFailed = false;
    this._lastRoundReason = null;
    this._ascendedThisRun = false;
    this._chosenTraitPending = null;
    this._pendingTraitChoices = [];
    this._keyHandler = null;

    this._buildScreenOverlay();
    this._buildShopOverlay();
    this._buildCreditsHUD();
    this._attachKeyListener();

    // Seed cartographer achievement if user launched an explicit deterministic seed
    if (wasExplicitSeed()) {
      genesisArchive.unlock('ACH_SEED_CARTOGRAPHER');
    }

    // If resuming from a saved checkpoint, hydrate state immediately!
    if (this.launchConfig.resumeCheckpoint) {
      this._hydrateCheckpoint(this.launchConfig.resumeCheckpoint);
    } else {
      genesisArchive.resetSession();
      this._renderTraitsRibbon();
      this._showDispatch();
    }
  }

  setVoxelGrid(vg) { this.voxelGrid = vg; }

  _hydrateCheckpoint(cp) {
    genesisArchive.resetSession();
    (cp.traits || []).forEach(tid => genesisArchive.addTrait(tid));
    this.round = cp.round || 0;
    this.totalScore = cp.score || 0;
    this.credits = cp.credits || 0;
    this._totalCreditsEarned = cp.totalCreditsEarned || this.credits;
    this.roundHistory = Array.isArray(cp.roundHistory) ? cp.roundHistory : [];
    this._ascendedThisRun = Boolean(cp.ascended);
    this._renderTraitsRibbon();
    this._showDispatch(true);
  }

  _attachKeyListener() {
    this._keyHandler = (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.code === 'KeyB') {
        if (this.state === 'playing') { e.preventDefault(); this.openShop(); }
        else if (this.state === 'shop') { e.preventDefault(); this.closeShop(); }
      }
      if (e.code === 'Escape' && this.state === 'shop') {
        e.preventDefault();
        this.closeShop();
      }
      if (e.code === 'KeyX') {
        if (this.state === 'roundEnd') this._triggerGameOver();
        else if (this.state === 'gameOver') this._returnToLobby();
      }
      if (e.code === 'Enter') {
        const btn = document.getElementById('overlay-btn');
        if (btn && this.overlay && this.overlay.style.display !== 'none' &&
            this.state !== 'initials' && this.state !== 'playing' && this.state !== 'shop') {
          e.preventDefault();
          btn.click();
        }
      }
    };
    document.addEventListener('keydown', this._keyHandler);
  }

  _buildScreenOverlay() {
    const existing = document.getElementById('round-overlay');
    if (existing) existing.remove();
    const oldTimer = document.getElementById('round-timer');
    if (oldTimer) oldTimer.remove();
    const oldAlive = document.getElementById('alive-bar-container');
    if (oldAlive) oldAlive.remove();

    const overlay = document.createElement('div');
    overlay.id = 'round-overlay';
    overlay.style.cssText = `
      position:fixed; top:0; left:0; width:100%; height:100%;
      display:flex; flex-direction:column; align-items:center; justify-content:center;
      pointer-events:all; z-index:110;
      background:rgba(0,4,16,0.90);
      font-family:'Orbitron','Segoe UI',system-ui,sans-serif;
      transition:opacity 0.35s;
      overflow-y:auto; padding:18px 14px 56px;
    `;
    overlay.innerHTML = `
      <div id="overlay-title" style="font-size:clamp(20px,3.8vw,36px);font-weight:700;
        letter-spacing:0.18em;margin-bottom:4px;text-shadow:0 0 26px currentColor;
        text-align:center;color:#00eeff;">⬡ TIDAL GENESIS ⬡</div>
      <div id="overlay-subtitle" style="font-size:clamp(9.5px,1.5vw,13px);color:#aa77ff;
        letter-spacing:0.15em;margin-bottom:14px;text-shadow:0 0 10px #aa77ff;text-align:center;"></div>
      <div id="overlay-body" style="font-size:11px;color:#88ccff;
        text-align:center;line-height:1.75;letter-spacing:0.04em;
        max-width:650px;margin-bottom:14px;width:100%;"></div>
      <div id="overlay-score-breakdown" style="display:none;margin-bottom:14px;
        background:rgba(0,18,46,0.9);border:1px solid rgba(0,200,255,0.3);
        border-radius:12px;padding:14px 20px;max-width:640px;width:100%;text-align:center;"></div>
      <div id="overlay-evolution-area" style="display:none;margin-bottom:14px;max-width:640px;width:100%;"></div>
      <div id="overlay-initials-area" style="display:none;margin-bottom:14px;text-align:center;"></div>
      <div id="overlay-leaderboard-area" style="display:none;margin-bottom:14px;max-width:660px;width:100%;"></div>
      <div id="overlay-btn-row" style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:center;">
        <button id="overlay-btn" style="
          background:rgba(0,80,160,0.92);border:2px solid #00eeff;border-radius:10px;
          padding:10px 30px;color:#00eeff;font-family:inherit;
          font-size:clamp(10.5px,1.5vw,13.5px);letter-spacing:0.15em;cursor:pointer;
          text-shadow:0 0 10px #00eeff;box-shadow:0 0 18px rgba(0,200,255,0.28);
          transition:all 0.14s;font-weight:700;
        ">BEGIN MISSION ▶</button>
      </div>
    `;
    document.body.appendChild(overlay);
    this.overlay = overlay;
    overlay.querySelector('#overlay-btn').addEventListener('click', () => this._onOverlayBtn());

    // ── HARMONIZED ROUND TIMER (top: 64px — cleanly BELOW #hud-top!) ──
    const timerEl = document.createElement('div');
    timerEl.id = 'round-timer';
    timerEl.style.cssText = `
      position:fixed; top:64px; left:50%; transform:translateX(-50%);
      display:none; flex-direction:row; align-items:center; gap:10px;
      background:rgba(0,12,32,0.82); border:1px solid rgba(170,100,255,0.36);
      border-radius:999px; padding:3px 14px; pointer-events:none; z-index:20;
    `;
    timerEl.innerHTML = `
      <span id="round-label" style="font-size:9px;color:#cc88ff;letter-spacing:0.14em;font-weight:700;">ROUND 1</span>
      <div id="timer-bar-outer" style="width:140px;height:7px;background:rgba(0,20,40,0.85);border:1px solid rgba(180,100,255,0.4);border-radius:4px;overflow:hidden;">
        <div id="timer-bar-fill" style="height:100%;width:100%;background:linear-gradient(90deg,#aa44ff,#ff44aa);border-radius:4px;transition:width 0.25s;"></div>
      </div>
      <span id="timer-text" style="font-size:13px;font-weight:700;color:#fff;text-shadow:0 0 10px #aa44ff;min-width:26px;text-align:right;">60</span>
    `;
    document.body.appendChild(timerEl);
    this.timerEl = timerEl;

    // ── HARMONIZED ALIVE BAR (top: 96px — cleanly below timer pill!) ──
    const aliveEl = document.createElement('div');
    aliveEl.id = 'alive-bar-container';
    aliveEl.style.cssText = `
      position:fixed; top:96px; left:50%; transform:translateX(-50%);
      display:none; flex-direction:row; align-items:center; gap:8px;
      background:rgba(0,16,32,0.8); border:1px solid rgba(0,255,170,0.34);
      border-radius:999px; padding:2px 12px; pointer-events:none; z-index:20;
    `;
    aliveEl.innerHTML = `
      <span id="alive-label" style="font-size:8.5px;color:#00ffcc;letter-spacing:0.1em;">ALIVE</span>
      <div id="alive-bar-outer" style="width:116px;height:6px;background:rgba(0,20,40,0.85);border:1px solid rgba(0,255,150,0.35);border-radius:3px;overflow:hidden;">
        <div id="alive-bar-fill" style="height:100%;width:100%;background:linear-gradient(90deg,#00ff99,#00ffcc);border-radius:3px;transition:width 0.35s;"></div>
      </div>
      <span id="alive-text" style="font-size:10px;font-weight:700;color:#00ffcc;min-width:44px;text-align:right;">0 / 0</span>
    `;
    document.body.appendChild(aliveEl);
    this.aliveEl = aliveEl;
  }

  // ── HARMONIZED TOP-RIGHT ACTION & CREDITS BAR (top: 10px; right: 12px — above #moon-display!) ──
  _buildCreditsHUD() {
    const old = document.getElementById('credits-hud');
    if (old) old.remove();
    const el = document.createElement('div');
    el.id = 'credits-hud';
    el.style.cssText = `
      position:fixed; top:10px; right:12px; z-index:55;
      display:none; align-items:center; gap:7px;
      background:rgba(0,14,34,0.88); border:1px solid rgba(0,200,255,0.42);
      border-radius:9px; padding:5px 10px;
      font-family:'Orbitron','Segoe UI',system-ui,sans-serif; font-size:11px;
      color:#ffcc44; text-shadow:0 0 8px #ffcc44;
      box-shadow:0 0 16px rgba(0,200,255,0.16);
    `;
    el.innerHTML = `
      <span id="credits-display" style="font-weight:700;min-width:52px;">💰 0</span>
      <button id="shop-open-btn" title="Upgrade Shop [B]" style="
        background:rgba(80,40,140,0.88); border:1px solid #aa66ff;
        color:#eeccff; border-radius:6px; padding:4px 8px;
        font-family:inherit; font-size:9px; letter-spacing:0.08em; cursor:pointer;
      ">🏪 SHOP [B]</button>
      <button id="codex-open-btn" title="Field Codex & Achievements [C]" style="
        background:rgba(0,65,80,0.88); border:1px solid #00ffcc;
        color:#bbffee; border-radius:6px; padding:4px 8px;
        font-family:inherit; font-size:9px; letter-spacing:0.08em; cursor:pointer;
      ">📖 CODEX [C]</button>
      <button id="audio-toggle-btn" title="Mute Audio [M]" style="
        background:rgba(0,30,65,0.88); border:1px solid rgba(0,200,255,0.42);
        color:#00eeff; border-radius:6px; padding:4px 7px;
        font-family:inherit; font-size:11px; cursor:pointer; line-height:1;
      ">🔊</button>
    `;
    document.body.appendChild(el);
    this._creditsHud = el;
    el.querySelector('#shop-open-btn').addEventListener('click', () => this.openShop());
    el.querySelector('#codex-open-btn').addEventListener('click', () => {
      if (this.callbacks.onOpenCodex) this.callbacks.onOpenCodex();
    });
    el.querySelector('#audio-toggle-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.callbacks.onToggleMute) this.callbacks.onToggleMute();
    });
  }

  _buildShopOverlay() {
    const old = document.getElementById('shop-overlay');
    if (old) old.remove();
    const overlay = document.createElement('div');
    overlay.id = 'shop-overlay';
    overlay.style.cssText = `
      position:fixed; inset:0; bottom:30px; z-index:220; display:none;
      align-items:center; justify-content:center;
      background:rgba(0,5,15,0.86);
      font-family:'Orbitron','Segoe UI',system-ui,sans-serif;
      opacity:0; transition:opacity 0.22s; padding:14px;
    `;
    overlay.innerHTML = `
      <div style="background:rgba(0,15,40,0.97); border:2px solid #aa66ff;
        border-radius:14px; padding:20px 24px; width:min(680px,94vw);
        max-height:calc(100vh - 80px); overflow-y:auto;
        box-shadow:0 0 40px rgba(170,100,255,0.42);">
        <div style="display:flex;justify-content:space-between;align-items:center;
          margin-bottom:10px;border-bottom:1px solid rgba(170,100,255,0.3);padding-bottom:8px;">
          <div style="color:#cc99ff;font-size:14px;font-weight:700;letter-spacing:0.15em;text-shadow:0 0 12px #aa66ff;">
            🏪 COLONY &amp; NETWORK UPGRADES
          </div>
          <div id="shop-credits" style="color:#ffcc44;font-size:12px;font-weight:700;">💰 0</div>
        </div>
        <div id="shop-content" style="color:#aaddff;font-size:10.5px;line-height:1.65;margin-bottom:12px;"></div>
        <button id="shop-close-btn" style="
          width:100%; padding:9px; background:rgba(0,80,160,0.92); border:2px solid #00eeff;
          border-radius:8px; color:#00eeff; font-family:inherit; font-size:11px;
          letter-spacing:0.14em; cursor:pointer;
        ">▶ RESUME ROUND [B or ESC]</button>
      </div>
    `;
    document.body.appendChild(overlay);
    this._shopOverlay = overlay;
    overlay.querySelector('#shop-close-btn').addEventListener('click', () => this.closeShop());
    overlay.addEventListener('click', (e) => { if (e.target === overlay) this.closeShop(); });
  }

  openShop() {
    if (this.state !== 'playing') return;
    this._wasPlayingBeforeShop = true;
    this.state = 'shop';
    this.critterSys.paused = true;
    this._refreshShop();
    this._shopOverlay.style.display = 'flex';
    requestAnimationFrame(() => { this._shopOverlay.style.opacity = '1'; });
  }

  closeShop() {
    if (!this._shopOverlay) return;
    this._shopOverlay.style.opacity = '0';
    setTimeout(() => { if (this._shopOverlay) this._shopOverlay.style.display = 'none'; }, 220);
    if (this._wasPlayingBeforeShop) {
      this.state = 'playing';
      this.critterSys.paused = false;
      this._wasPlayingBeforeShop = false;
    }
  }

  _refreshShop() {
    if (!this._shopOverlay || !this.voxelGrid) return;
    const credEl = this._shopOverlay.querySelector('#shop-credits');
    const yieldSec = this.voxelGrid.getTotalCreditYieldPerSec ? this.voxelGrid.getTotalCreditYieldPerSec() : 0;
    if (credEl) credEl.textContent = `💰 ${Math.floor(this.credits)} (+${yieldSec.toFixed(1)}/s)`;
    const content = this._shopOverlay.querySelector('#shop-content');
    if (!content) return;

    const colonies = [...this.voxelGrid._colonyState.entries()];
    const TIER_NAMES    = ['BASIC', 'SHIELDED', 'FORTIFIED', 'BASTIONED'];
    const TIER_COSTS    = [0, 50, 150, 400];
    const TIER_COLORS   = ['#88aacc', '#66ddff', '#aa44ff', '#ffaa00'];
    const TIER_BENEFITS = [
      'Standard hatchery shelter · base hardness',
      '+25% survival shield · 1.5× hardness · armor plates',
      '+50% survival shield · 2.5× hardness · spires & dome',
      '+75% survival shield · 4.2× hardness · golden bastion crown',
    ];

    let html = '';
    const destroyedCount = this.voxelGrid._totalDestroyed || 0;
    if (destroyedCount > 0) {
      html += `<div style="background:rgba(80,20,0,0.35);border:1px solid rgba(255,100,50,0.45);border-radius:7px;padding:6px 10px;margin-bottom:8px;color:#ffaa77;font-size:9px;">
        🏛💥 <b>${destroyedCount}</b> colon${destroyedCount === 1 ? 'y' : 'ies'} lost to extreme hazards this expedition — upgrade or repair damaged hulls below!
      </div>`;
    }
    if (colonies.length === 0) {
      html += `<div style="text-align:center;color:#88aacc;padding:12px;">
        No hatchery colonies planted yet. Press <b>[6]</b> and click the planet to establish one!
      </div>`;
    } else {
      colonies.forEach(([key, state], i) => {
        const tier = state.tier || 0;
        const nextTier = tier + 1;
        const cost = nextTier < TIER_COSTS.length ? TIER_COSTS[nextTier] : null;
        const canAfford = cost !== null && this.credits >= cost;
        const repairCost = this.voxelGrid.getRepairCost ? this.voxelGrid.getRepairCost(key) : 0;
        const canRepair = repairCost > 0 && this.credits >= repairCost;
        const tierCol = TIER_COLORS[tier];
        const lonDeg = Math.round(state.lon * 180 / Math.PI);
        const latDeg = Math.round(state.lat * 180 / Math.PI);
        const hpPct = Math.round((state.hp / Math.max(1, state.maxHp)) * 100);
        const hpCol = hpPct > 65 ? '#00ffcc' : hpPct > 35 ? '#ffaa22' : '#ff4444';
        const ventTag = (state.ventBonus || 0) > 0.62 ? ' · <span style="color:#00ffcc;">♨ VENT BONUS</span>' : '';
        html += `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;
            background:rgba(0,20,50,0.65);border:1px solid ${tierCol}55;border-radius:8px;padding:9px 12px;margin-bottom:7px;">
            <div style="flex:1;min-width:210px;">
              <div style="color:${tierCol};font-weight:700;font-size:10.5px;">COLONY ${i + 1} · ${TIER_NAMES[tier]}${ventTag}</div>
              <div style="color:#88aacc;font-size:8.8px;margin-top:2px;">📍 ${lonDeg}° / ${latDeg}° · <span style="color:${hpCol};font-weight:700;">HP ${hpPct}%</span> · ${TIER_BENEFITS[tier]}</div>
            </div>
            <div style="display:flex;gap:6px;align-items:center;">
              ${repairCost > 0
                ? `<button data-key="${key}" class="shop-repair-btn" ${canRepair ? '' : 'disabled'} style="
                    background:${canRepair ? 'rgba(0,95,80,0.95)' : 'rgba(20,45,45,0.4)'};
                    border:1.5px solid ${canRepair ? '#00ffcc' : '#336666'};
                    color:${canRepair ? '#ccffee' : '#557777'}; border-radius:6px; padding:6px 9px;
                    font-family:inherit; font-size:9px; cursor:${canRepair ? 'pointer' : 'not-allowed'}; white-space:nowrap;">
                    🔧 REPAIR · 💰${repairCost}
                  </button>`
                : ''}
              ${cost === null
                ? `<div style="color:#ffcc44;font-size:9px;letter-spacing:0.1em;">MAX</div>`
                : `<button data-key="${key}" class="shop-upgrade-btn" ${canAfford ? '' : 'disabled'} style="
                    background:${canAfford ? 'rgba(80,40,140,0.95)' : 'rgba(40,20,60,0.4)'};
                    border:1.5px solid ${canAfford ? '#aa66ff' : '#553377'};
                    color:${canAfford ? '#eeccff' : '#776688'}; border-radius:6px; padding:6px 10px;
                    font-family:inherit; font-size:9.5px; cursor:${canAfford ? 'pointer' : 'not-allowed'}; white-space:nowrap;">
                    ▲ ${TIER_NAMES[nextTier]} · 💰${cost}
                  </button>`}
            </div>
          </div>`;
      });
    }

    content.innerHTML = html + this._buildNetworkShopSection();
    content.querySelectorAll('.shop-repair-btn').forEach(btn => {
      btn.addEventListener('click', () => this._repairColony(btn.dataset.key));
    });
    content.querySelectorAll('.shop-upgrade-btn').forEach(btn => {
      btn.addEventListener('click', () => this._upgradeColony(btn.dataset.key));
    });
    content.querySelectorAll('.shop-net-upgrade-btn').forEach(btn => {
      btn.addEventListener('click', () => this._upgradeNetwork(parseInt(btn.dataset.id, 10)));
    });
  }

  _repairColony(cellKey) {
    if (!this.voxelGrid || !this.voxelGrid.getRepairCost) return;
    const cost = this.voxelGrid.getRepairCost(cellKey);
    if (cost <= 0 || this.credits < cost) return;
    this.credits -= cost;
    this.voxelGrid.repairColony(cellKey);
    this._refreshShop();
    this._flashMsg('🔧 Colony hull restored to 100%!', '#00ffcc');
    if (window._audioSystem?.playUpgrade) window._audioSystem.playUpgrade();
  }

  _buildNetworkShopSection() {
    if (!this.voxelGrid || !this.voxelGrid._networks) return '';
    const networks = [...this.voxelGrid._networks.values()].filter(n => n.nodeKeys.size >= 1);
    if (networks.length === 0) {
      return `<div style="margin-top:10px;padding-top:8px;border-top:1px dashed rgba(170,100,255,0.3);color:#7799bb;font-size:9.5px;text-align:center;">
        Connect Channels, Gates, or Pumps to form upgradeable Flow Networks.
      </div>`;
    }
    const TIER_NAMES  = ['BASIC', 'IMPROVED', 'PREMIUM'];
    const TIER_COLORS = ['#88aacc', '#ffcc44', '#ff66ff'];
    let html = `<div style="margin-top:12px;padding-top:10px;border-top:1px solid rgba(170,100,255,0.32);">
      <div style="color:#cc99ff;font-weight:700;font-size:10.5px;letter-spacing:0.14em;margin-bottom:7px;">🌊 FLOW NETWORKS</div>`;
    networks.forEach(net => {
      const tier = net.tier || 0;
      const nextTier = tier + 1;
      const cost = (nextTier === 1 ? 30 : nextTier === 2 ? 90 : 0) * net.nodeKeys.size;
      const canUpgrade = nextTier <= 2;
      const canAfford = canUpgrade && this.credits >= cost;
      const col = TIER_COLORS[tier];
      html += `
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;
          background:rgba(0,20,50,0.65);border:1px solid ${col}55;border-radius:8px;padding:8px 12px;margin-bottom:6px;">
          <div>
            <div style="color:${col};font-weight:700;font-size:10px;">NETWORK #${net.id} · ${TIER_NAMES[tier]} (${net.nodeKeys.size} cells)</div>
            <div style="color:#7799bb;font-size:8.5px;">${net.seeksColonyKey ? '→ Auto-routing to colony' : '→ Auto-routing from hazards'}</div>
          </div>
          ${!canUpgrade
            ? `<div style="color:#ffcc44;font-size:9px;">MAX</div>`
            : `<button data-id="${net.id}" class="shop-net-upgrade-btn" ${canAfford ? '' : 'disabled'} style="
                background:${canAfford ? 'rgba(80,40,140,0.95)' : 'rgba(40,20,60,0.4)'};
                border:1.5px solid ${canAfford ? '#aa66ff' : '#553377'};
                color:${canAfford ? '#eeccff' : '#776688'}; border-radius:6px; padding:6px 10px;
                font-family:inherit; font-size:9.5px; cursor:${canAfford ? 'pointer' : 'not-allowed'}; white-space:nowrap;">
                ▲ ${TIER_NAMES[nextTier]} · 💰${cost}
              </button>`}
        </div>`;
    });
    return html + '</div>';
  }

  _upgradeNetwork(networkId) {
    if (!this.voxelGrid) return;
    const net = this.voxelGrid._networks.get(networkId);
    if (!net) return;
    const nextTier = (net.tier || 0) + 1;
    if (nextTier > 2) return;
    const cost = (nextTier === 1 ? 30 : 90) * net.nodeKeys.size;
    if (this.credits < cost) return;
    this.credits -= cost;
    this.voxelGrid.upgradeNetwork(networkId, nextTier);
    this._refreshShop();
    this._flashMsg(`▲ Network upgraded to ${['', 'IMPROVED', 'PREMIUM'][nextTier]}`, '#ff66ff');
    if (window._audioSystem?.playUpgrade) window._audioSystem.playUpgrade();
  }

  _upgradeColony(cellKey) {
    if (!this.voxelGrid) return;
    const state = this.voxelGrid._colonyState.get(cellKey);
    if (!state) return;
    const TIER_COSTS    = [0, 50, 150, 400];
    const HARDNESS_BUMP = [0, 0.85, 1.85, 3.20];
    const nextTier = state.tier + 1;
    if (nextTier >= TIER_COSTS.length) return;
    const cost = TIER_COSTS[nextTier];
    if (this.credits < cost) return;
    this.credits -= cost;
    state.tier = nextTier;
    state.maxHp = 100 * (1 + HARDNESS_BUMP[nextTier]);
    state.hp = state.maxHp;
    if (this.critterSys?._influencers) {
      const inf = this.critterSys._influencers.get(cellKey);
      if (inf) inf.colonyTier = nextTier;
    }
    if (this.voxelGrid._upgradeColonyMesh) this.voxelGrid._upgradeColonyMesh(cellKey, nextTier);
    this._refreshShop();
    this._flashMsg(`▲ Colony ${['BASIC', 'SHIELDED', 'FORTIFIED', 'BASTIONED'][nextTier]}`, '#aa66ff');
    if (window._audioSystem?.playUpgrade) window._audioSystem.playUpgrade();
  }

  // ── Streamlined 1-Card Pre-Mission Dispatch (Zero redundant 4-page repeat!) ──
  _showDispatch(isResume = false) {
    this.state = 'dispatch';
    const wt = this.critterSys.worldType || {};
    const st = this.planet ? this.planet.getSolarType() : { name: 'Yellow Dwarf', subtitle: '' };
    const diffLabel = ['', 'EASY', 'NORMAL', 'HARD', 'BRUTAL'][this.launchConfig.difficulty || 2];
    const diffColor = ['', '#44ff88', '#00eeff', '#ff8800', '#ff2244'][this.launchConfig.difficulty || 2];
    const seedCode  = formatSeedCode(st.name, getSessionSeed());
    const cn = wt.critterName || 'Critters';
    const hazardLine = wt.isGasGiant
      ? `<b>☢ Gas Giant Regime:</b> Keep ${cn} inside the safe altitude pressure band and out of high-latitude <b>Van Allen radiation belts</b>.`
      : `<b>🌡 Thermal Regime:</b> Keep ${cn} along the safe twilight corridor between <b>solar scorch</b> and <b>cryogenic freeze</b> as ${st.name} insolation and moons shift the tides.`;
    const continentLine = (wt.continentCount || 0) > 0
      ? `<div style="color:#88ddff;margin-bottom:5px;"><b>⛰ Physical Continents:</b> Lay Channels or Gates across terrain barriers to carve luminous <b>Passages</b>.</div>`
      : '';

    const titleEl    = document.getElementById('overlay-title');
    const subtitleEl = document.getElementById('overlay-subtitle');
    const bodyEl     = document.getElementById('overlay-body');
    const scoreBreak = document.getElementById('overlay-score-breakdown');
    const evoArea    = document.getElementById('overlay-evolution-area');
    const initArea   = document.getElementById('overlay-initials-area');
    const lbArea     = document.getElementById('overlay-leaderboard-area');
    const btnEl      = document.getElementById('overlay-btn');

    if (scoreBreak) scoreBreak.style.display = 'none';
    if (evoArea)    evoArea.style.display    = 'none';
    if (initArea)   initArea.style.display   = 'none';
    if (lbArea)     lbArea.style.display     = 'none';
    const qb = document.getElementById('overlay-quit-btn');
    if (qb) qb.style.display = 'none';

    if (titleEl) {
      titleEl.textContent = `${wt.emoji || '🌍'} ${wt.name || 'EXO-WORLD'}`;
      titleEl.style.color = '#00eeff';
    }
    if (subtitleEl) {
      subtitleEl.textContent = `${st.name.toUpperCase()} · ${diffLabel} · SEED ${seedCode}`;
      subtitleEl.style.color = diffColor;
    }
    if (bodyEl) {
      bodyEl.innerHTML = `
        <div style="color:#00ffcc;font-style:italic;margin-bottom:12px;">${wt.description || ''}</div>
        <div style="background:rgba(0,18,46,0.84);border:1px solid rgba(0,210,255,0.3);border-radius:10px;padding:12px 16px;text-align:left;font-size:10px;line-height:1.7;color:#aaddff;">
          <div style="color:#ffcc44;margin-bottom:5px;">${hazardLine}</div>
          ${continentLine}
          <div style="color:#cc99ff;margin-bottom:5px;"><b>🏛 Hatcheries &amp; Flow:</b> Channels/Gates/Pumps auto-route toward Colonies. Colonies earn Credits/sec for <b>SHOP [B]</b> upgrades.</div>
          <div style="color:#88ffcc;"><b>🧬 Genesis Goal:</b> Survive <b>5 Rounds</b> (≥30% each round) while evolving traits to achieve <b>Tidal Genesis Ascension</b>. Press <b>[C]</b> anytime for Field Codex.</div>
        </div>
        <div style="margin-top:8px;color:#557799;font-size:8.5px;letter-spacing:0.14em;">${GAME_VERSION} · PRESS ENTER OR CLICK BELOW TO DEPLOY</div>
      `;
    }
    if (btnEl) {
      btnEl.textContent = isResume ? `▶ RESUME ROUND ${this.round + 1}` : '▶ DEPLOY HYDRO-SCULPTOR';
      btnEl.style.borderColor = '#00eeff';
      btnEl.style.color = '#00eeff';
      btnEl.style.opacity = '1';
      btnEl.style.pointerEvents = 'all';
    }

    this.overlay.style.display = 'flex';
    this.overlay.style.opacity = '1';
    this.timerEl.style.display = 'none';
    this.aliveEl.style.display = 'none';
    if (this._creditsHud) this._creditsHud.style.display = 'none';
  }

  _onOverlayBtn() {
    if (this.state === 'dispatch') {
      if (!this.launchConfig.resumeCheckpoint) {
        this.round = 0;
        this.totalScore = 0;
        this.roundHistory = [];
        this.credits = 0;
        this._totalCreditsEarned = 0;
        this._ascendedThisRun = false;
        this._tipPlaceShown = false;
        this._tipColonyShown = false;
        this._tipShopShown = false;
        if (this.critterSys) this.critterSys._sessionPlacements = 0;
      }
      this._startNextRound();
    } else if (this.state === 'roundEnd') {
      if (this._lastRoundFailed) {
        this._triggerGameOver();
      } else {
        // Apply selected (or default first) Genesis Evolution trait before launching next round
        if (!this._chosenTraitPending && this._pendingTraitChoices.length > 0) {
          this._chosenTraitPending = this._pendingTraitChoices[0].id;
        }
        if (this._chosenTraitPending) {
          genesisArchive.addTrait(this._chosenTraitPending);
          this._renderTraitsRibbon();
          if (window._audioSystem?.playOrnament) window._audioSystem.playOrnament('evolution');
        }
        this._chosenTraitPending = null;
        this._pendingTraitChoices = [];
        this._startNextRound();
      }
    } else if (this.state === 'gameOver') {
      this._returnToLobby();
    }
  }

  _returnToLobby() {
    if (this.callbacks.onReturnToLobby) {
      this.callbacks.onReturnToLobby();
    } else {
      window.location.reload();
    }
  }

  _renderTraitsRibbon() {
    const el = document.getElementById('active-traits-ribbon');
    if (!el) return;
    el.innerHTML = genesisArchive.sessionTraits.map(tid => {
      const t = EVOLUTION_TRAITS.find(item => item.id === tid);
      return t ? `<span class="trait-chip" title="${t.desc}">${t.icon} ${t.name}</span>` : '';
    }).join('');
  }

  _startNextRound() {
    this.round++;
    this.roundDuration = ROUND_DURATIONS[(this.round - 1) % ROUND_DURATIONS.length];
    this.roundTime     = 0;
    this.roundScore    = 0;
    this.state         = 'playing';
    this._displayAlivePct = 1.0;
    this._syzygySeenThisRound = false;
    this._lastWarnSec = -1;

    const startCount = Math.min(BASE_CRITTERS[Math.min(this.round - 1, BASE_CRITTERS.length - 1)], 60);
    this.critterSys.startRound(this.round, startCount);

    this.overlay.style.opacity = '0';
    setTimeout(() => { if (this.state === 'playing') this.overlay.style.display = 'none'; }, 350);

    this.timerEl.style.display = 'flex';
    this.aliveEl.style.display = 'flex';
    if (this._creditsHud) this._creditsHud.style.display = 'flex';

    const rl = document.getElementById('round-label');
    if (rl) rl.textContent = `ROUND ${this.round}`;
    const aliveLabel = document.getElementById('alive-label');
    if (aliveLabel) aliveLabel.textContent = `${(this.critterSys.worldType.critterName || 'CRITTERS').toUpperCase()}`;

    this._flashMsg(`◉ ROUND ${this.round} — ${this.roundDuration}s`, '#00eeff');
    if (window._audioSystem) window._audioSystem.playRoundStart(this.round);
  }

  // Single authoritative score formula via C99 WASM tidal_round_score!
  _calcRoundScore(aliveCount, startCount, overpopBonus, colonyBonus = 0, syzygySurvived = 0) {
    if (startCount === 0) return 0;
    const K = window.TIDAL_KERNEL;
    if (K && typeof K.round_score === 'function') {
      return K.round_score(aliveCount, startCount, this.round, overpopBonus, colonyBonus, syzygySurvived);
    }
    const pct = aliveCount / startCount;
    let base = pct >= 1 ? 1000 : pct >= 0.95 ? 700 + (pct - 0.95) / 0.05 * 300 : pct >= 0.30 ? 10 + (pct - 0.30) * 500 : (pct - 0.30) * 250;
    return Math.round(base * (1 + (this.round - 1) * 0.25) - overpopBonus * 8 + colonyBonus + syzygySurvived * 120);
  }

  _avgSurvival() {
    if (!this.roundHistory.length) return 0;
    return this.roundHistory.reduce((s, r) => s + r.pct, 0) / this.roundHistory.length;
  }

  _getColonyBonus() {
    let coloniesAlive = 0;
    let tierWeighted = 0;
    if (this.voxelGrid && this.voxelGrid._colonyState) {
      this.voxelGrid._colonyState.forEach(st => {
        coloniesAlive++;
        tierWeighted += 1 + (st.tier || 0) * 0.5;
      });
    }
    return { coloniesAlive, colonyBonus: Math.round(tierWeighted * 50) };
  }

  _endRound(reason = 'timeout') {
    this.state = 'roundEnd';
    this.critterSys.paused = true;
    if (this._creditsHud) this._creditsHud.style.display = 'none';

    const alive   = this.critterSys.getAliveCount();
    const start   = this.critterSys.getTotalCount();
    const overpop = this.critterSys.getOverpopBonus();
    const { coloniesAlive, colonyBonus } = this._getColonyBonus();
    const syzBonusCount = this._syzygySeenThisRound ? 1 : 0;

    const score = this._calcRoundScore(alive, start, overpop, colonyBonus, syzBonusCount);
    const pct   = start > 0 ? Math.round((alive / start) * 100) : 0;

    const isExtinction = reason === 'extinction' || alive === 0;
    const isFailed     = isExtinction || pct < 30;
    this._lastRoundFailed = isFailed;
    this._lastRoundReason = reason;

    this.totalScore += Math.max(score, -500);
    this.roundHistory.push({ round: this.round, alive, start, score, pct, failed: isFailed, coloniesAlive, colonyBonus });

    // Achievement triggers!
    if (!isFailed && pct >= 95) genesisArchive.unlock('ACH_PERFECT_ROUND');
    if (!isFailed && pct >= 70 && genesisArchive.roundBacklashCount >= 5) genesisArchive.unlock('ACH_BACKLASH_SURVIVOR');
    if (!isFailed && this._syzygySeenThisRound && coloniesAlive > 0) {
      genesisArchive.sessionSyzygySurvived++;
      genesisArchive.unlock('ACH_SYZYGY_SENTINEL');
    }
    if ((this._totalCreditsEarned || 0) >= 1500) genesisArchive.unlock('ACH_ENGINEER_ECONOMY');

    const justAscended = !isFailed && this.round === 5 && !this._ascendedThisRun;
    if (justAscended) {
      this._ascendedThisRun = true;
      genesisArchive.unlock('ACH_GENESIS_ASCENT');
      if (window._audioSystem?.playOrnament) window._audioSystem.playOrnament('genesis_win');
    } else if (window._audioSystem) {
      window._audioSystem.playRoundEnd(pct);
    }

    // Save persistent mid-session checkpoint on successful round clear!
    if (!isFailed) {
      const st = this.planet ? this.planet.getSolarType() : { name: 'Yellow Dwarf' };
      genesisArchive.saveCheckpoint({
        worldId: this.critterSys.worldType.id,
        solarId: st.name,
        seed: getSessionSeed(),
        seedCode: formatSeedCode(st.name, getSessionSeed()),
        difficulty: this.launchConfig.difficulty || 2,
        round: this.round,
        score: this.totalScore,
        credits: Math.floor(this.credits),
        totalCreditsEarned: Math.floor(this._totalCreditsEarned || 0),
        traits: [...genesisArchive.sessionTraits],
        roundHistory: this.roundHistory,
        ascended: this._ascendedThisRun,
      });
    } else {
      genesisArchive.clearSavedRun();
    }

    const grade = justAscended ? '🏆 TIDAL GENESIS ACHIEVED!' :
                  isExtinction ? '☠ EXTINCTION' :
                  pct < 30     ? '💀 FAILED' :
                  pct >= 95    ? '🌟 PERFECT' :
                  pct >= 85    ? '✨ GREAT' :
                  pct >= 70    ? '👍 GOOD' : '⚠ ROUGH';
    const scoreColor = justAscended ? '#ffcc44' : isFailed ? '#ff4444' : score > 0 ? '#00ff99' : '#ff4444';
    const cn = this.critterSys.worldType.critterName || 'Critters';

    const titleEl    = document.getElementById('overlay-title');
    const subtitleEl = document.getElementById('overlay-subtitle');
    const bodyEl     = document.getElementById('overlay-body');
    const scoreBreak = document.getElementById('overlay-score-breakdown');
    const evoArea    = document.getElementById('overlay-evolution-area');
    const initArea   = document.getElementById('overlay-initials-area');
    const lbArea     = document.getElementById('overlay-leaderboard-area');
    const btnEl      = document.getElementById('overlay-btn');

    if (titleEl) { titleEl.textContent = grade; titleEl.style.color = scoreColor; }
    if (subtitleEl) {
      subtitleEl.textContent = justAscended
        ? `LINEAGE SELF-SUSTAINING ON ${this.critterSys.worldType.name.toUpperCase()} · ${this.totalScore.toLocaleString()} PTS`
        : `${pct}% survived · ${this.totalScore.toLocaleString()} total pts`;
      subtitleEl.style.color = isFailed ? '#ff8888' : '#aa77ff';
    }
    if (bodyEl) bodyEl.innerHTML = '';
    if (initArea) initArea.style.display = 'none';
    if (lbArea) lbArea.style.display = 'none';

    if (scoreBreak) {
      scoreBreak.style.display = 'block';
      const histRows = this.roundHistory.map(h => {
        const hGrade = h.pct >= 95 ? '🌟' : h.pct >= 85 ? '✨' : h.pct >= 70 ? '👍' : h.pct >= 50 ? '⚠' : '💀';
        const hCol = h.score >= 0 ? '#00ff99' : '#ff4444';
        return `<div style="display:grid;grid-template-columns:46px 68px 1fr 74px;gap:4px;font-size:8.8px;color:#7799bb;padding:2px 0;border-bottom:1px solid rgba(0,100,150,0.14);">
          <span style="color:#aa77ff;">R${h.round}</span>
          <span>${hGrade} ${h.pct}%</span>
          <span style="color:#557799;">${h.alive}/${h.start} ${cn}</span>
          <span style="color:${hCol};text-align:right;">${h.score >= 0 ? '+' : ''}${h.score}</span>
        </div>`;
      }).join('');
      const failBanner = isExtinction ? `
        <div style="background:rgba(80,0,20,0.58);border:1px solid rgba(255,80,80,0.6);border-radius:8px;padding:9px 12px;margin-bottom:10px;color:#ff8888;font-size:10.5px;letter-spacing:0.12em;font-weight:700;">
          ☠ EXTINCTION EVENT — ALL ${cn.toUpperCase()} LOST
          <span style="display:block;color:#cc7777;font-size:8.8px;font-weight:400;letter-spacing:0.05em;margin-top:3px;">
            Session terminated. Unspent credits cash out at <b style="color:#ffcc44;">2 pts each</b> on the summary screen.
          </span>
        </div>` : isFailed ? `
        <div style="background:rgba(60,0,10,0.52);border:1px solid rgba(255,60,60,0.48);border-radius:8px;padding:8px 12px;margin-bottom:10px;color:#ff7777;font-size:10px;letter-spacing:0.1em;font-weight:700;">
          💀 CATASTROPHIC LOSS — UNDER 30% SURVIVED
          <span style="display:block;color:#cc7777;font-size:8.8px;font-weight:400;letter-spacing:0.05em;margin-top:3px;">
            Session terminated — the colony cannot rebuild below 30%. Remaining credits cash out at <b style="color:#ffcc44;">2 pts each</b> next.
          </span>
        </div>` : '';
      scoreBreak.innerHTML = `
        ${failBanner}
        ${justAscended ? `<div style="background:rgba(80,60,0,0.45);border:1px solid #ffcc44;border-radius:8px;padding:8px 12px;margin-bottom:10px;color:#ffe699;font-size:10px;line-height:1.6;">
          <b>M.S.V. THALASSA LOG:</b> ${cn} have mastered the tides across five cycles! Claim your Genesis Victory now or continue Endless Stewardship for Hall of Fame glory.
        </div>` : ''}
        <div style="color:#aaddff;font-size:11px;margin-bottom:4px;">
          ${cn} Survived: <b style="color:#00ffcc;">${alive} / ${start}</b> (${pct}%) &nbsp;·&nbsp;
          Avg: <b style="color:#aaffcc;">${Math.round(this._avgSurvival())}%</b>
        </div>
        <div style="color:#88b8dd;font-size:9.5px;margin-bottom:4px;">
          Colony bonus: +${colonyBonus} (${coloniesAlive} intact)
          ${syzBonusCount ? ' · <span style="color:#ffcc44;">Syzygy bonus: +120</span>' : ''}
          ${overpop > 0 ? ` · <span style="color:#ff8844;">Overpop: −${overpop * 8}</span>` : ''}
        </div>
        <div style="font-size:21px;font-weight:700;color:${scoreColor};text-shadow:0 0 14px ${scoreColor};margin:6px 0;">
          ${score >= 0 ? '+' : ''}${score} PTS
        </div>
        <div style="color:#7799bb;font-size:9.5px;">Total Score: <b style="color:#fff;">${this.totalScore.toLocaleString()}</b> · Unspent Credits: <b style="color:#ffcc44;">💰${Math.floor(this.credits)}</b></div>
        ${this.roundHistory.length > 1 ? `
          <div style="border-top:1px solid rgba(0,120,170,0.24);margin-top:8px;padding-top:6px;text-align:left;max-height:92px;overflow-y:auto;">
            <div style="color:#446688;font-size:7.8px;letter-spacing:0.12em;margin-bottom:3px;">ROUND HISTORY</div>
            ${histRows}
          </div>` : ''}
      `;
    }

    // ── BETWEEN-ROUND GENESIS EVOLUTION MUTATION PICKER ──
    this._chosenTraitPending = null;
    this._pendingTraitChoices = [];
    if (!isFailed && evoArea) {
      const choices = genesisArchive.rollTraitChoices(this.critterSys.worldType, rng);
      this._pendingTraitChoices = choices;
      if (choices.length > 0) {
        this._chosenTraitPending = choices[0].id;
        evoArea.style.display = 'block';
        evoArea.innerHTML = `
          <div style="color:#00ffcc;font-size:10px;font-weight:700;letter-spacing:0.15em;text-align:center;margin-bottom:8px;">
            🧬 SELECT GENESIS EVOLUTION TRAIT FOR ROUND ${this.round + 1}
          </div>
          <div style="display:grid;grid-template-columns:repeat(${choices.length}, 1fr);gap:8px;">
            ${choices.map((t, idx) => `
              <button class="evo-choice-card" data-trait="${t.id}" style="
                text-align:left; cursor:pointer; font-family:inherit;
                background:${idx === 0 ? 'rgba(0,65,85,0.88)' : 'rgba(0,16,38,0.84)'};
                border:2px solid ${idx === 0 ? '#00ffcc' : 'rgba(0,200,255,0.32)'};
                border-radius:9px; padding:9px 10px; color:#aaddff; transition:all 0.14s;
              ">
                <div style="font-size:15px;margin-bottom:3px;">${t.icon} <span style="font-size:9.5px;color:#00ffcc;font-weight:700;">${t.name}</span></div>
                <div style="font-size:8px;color:#cc99ff;letter-spacing:0.1em;margin-bottom:4px;">${t.branch.toUpperCase()}</div>
                <div style="font-size:8.5px;color:#99c4e0;line-height:1.45;">${t.desc.replace(/\s*\(Rust WASM[^)]*\)/g, '')}</div>
              </button>
            `).join('')}
          </div>
        `;
        evoArea.querySelectorAll('.evo-choice-card').forEach(card => {
          card.addEventListener('click', () => {
            this._chosenTraitPending = card.dataset.trait;
            evoArea.querySelectorAll('.evo-choice-card').forEach(other => {
              const sel = other.dataset.trait === this._chosenTraitPending;
              other.style.borderColor = sel ? '#00ffcc' : 'rgba(0,200,255,0.32)';
              other.style.background  = sel ? 'rgba(0,65,85,0.88)' : 'rgba(0,16,38,0.84)';
            });
          });
        });
      } else {
        evoArea.style.display = 'none';
      }
    } else if (evoArea) {
      evoArea.style.display = 'none';
    }

    if (btnEl) {
      if (isFailed) {
        btnEl.textContent = isExtinction ? '☠ SESSION OVER' : '💀 SESSION OVER';
        btnEl.style.borderColor = '#ff4444';
        btnEl.style.color = '#ff4444';
      } else if (justAscended) {
        btnEl.textContent = `ENDLESS STEWARDSHIP (R${this.round + 1}) →`;
        btnEl.style.borderColor = '#00ffcc';
        btnEl.style.color = '#00ffcc';
      } else {
        btnEl.textContent = `EVOLVE & START ROUND ${this.round + 1} →`;
        btnEl.style.borderColor = '#00ffcc';
        btnEl.style.color = '#00ffcc';
      }
      btnEl.style.opacity = '1';
      btnEl.style.pointerEvents = 'all';
    }

    this._ensureQuitBtn(justAscended);
    this.overlay.style.display = 'flex';
    setTimeout(() => { this.overlay.style.opacity = '1'; }, 40);
    this.timerEl.style.display = 'none';
    this.aliveEl.style.display = 'none';
  }

  _ensureQuitBtn(isVictory = false) {
    let quitBtn = document.getElementById('overlay-quit-btn');
    if (!quitBtn) {
      quitBtn = document.createElement('button');
      quitBtn.id = 'overlay-quit-btn';
      quitBtn.style.cssText = `
        background:rgba(45,10,15,0.82);border:1.5px solid rgba(255,90,90,0.5);border-radius:9px;
        padding:10px 18px;color:#ff7777;font-family:inherit;
        font-size:10px;letter-spacing:0.12em;cursor:pointer;transition:all 0.14s;
      `;
      quitBtn.addEventListener('click', () => this._triggerGameOver());
      const row = document.getElementById('overlay-btn-row');
      if (row) row.appendChild(quitBtn);
    }
    if (isVictory) {
      quitBtn.textContent = '🏆 CLAIM GENESIS VICTORY';
      quitBtn.style.borderColor = '#ffcc44';
      quitBtn.style.color = '#ffcc44';
      quitBtn.style.background = 'rgba(75,52,0,0.85)';
    } else {
      quitBtn.textContent = '⏹ END & CASH OUT';
      quitBtn.style.borderColor = 'rgba(255,90,90,0.5)';
      quitBtn.style.color = '#ff7777';
      quitBtn.style.background = 'rgba(45,10,15,0.82)';
    }
    quitBtn.style.display = this._lastRoundFailed ? 'none' : 'inline-block';
  }

  async _triggerGameOver() {
    this.state = 'gameOver';
    this.critterSys.paused = true;
    if (this._creditsHud) this._creditsHud.style.display = 'none';

    const unspentCredits = Math.floor(this.credits);
    const cashOutBonus = unspentCredits * 2;
    this.totalScore += cashOutBonus;

    const wt = this.critterSys.worldType;
    const st = this.planet ? this.planet.getSolarType() : { name: 'Yellow Dwarf' };
    const seedCode = formatSeedCode(st.name, getSessionSeed());
    const diffLabel = ['', 'EASY', 'NORMAL', 'HARD', 'BRUTAL'][this.launchConfig.difficulty || 2];
    const avgPct = Math.round(this._avgSurvival());
    const totalEarned = Math.floor(this._totalCreditsEarned || 0);
    const masteryStars = window.TIDAL_KERNEL
      ? window.TIDAL_KERNEL.mastery_stars(avgPct, this.round, totalEarned)
      : 1;

    // Final session achievements
    if (masteryStars >= 3) genesisArchive.unlock('ACH_TIDAL_MASTERY');
    if (wt.isGasGiant && this.round >= 2 && genesisArchive.sessionIrradiationDeaths === 0) {
      genesisArchive.unlock('ACH_GAS_STEWARD');
    }
    genesisArchive.recordRunEnd(wt.id, masteryStars, this.totalScore, this.round);

    const titleEl    = document.getElementById('overlay-title');
    const subtitleEl = document.getElementById('overlay-subtitle');
    const bodyEl     = document.getElementById('overlay-body');
    const scoreBreak = document.getElementById('overlay-score-breakdown');
    const evoArea    = document.getElementById('overlay-evolution-area');
    const initArea   = document.getElementById('overlay-initials-area');
    const lbArea     = document.getElementById('overlay-leaderboard-area');
    const btnEl      = document.getElementById('overlay-btn');
    const qb         = document.getElementById('overlay-quit-btn');

    if (qb) qb.style.display = 'none';
    if (bodyEl) bodyEl.innerHTML = '';
    if (evoArea) evoArea.style.display = 'none';

    if (titleEl) {
      titleEl.textContent = this._ascendedThisRun ? '🏆 GENESIS EXPEDITION COMPLETE' : '⬡ EXPEDITION COMPLETE';
      titleEl.style.color = this._ascendedThisRun ? '#ffcc44' : '#00eeff';
    }
    if (subtitleEl) {
      subtitleEl.textContent = `${this.round} ROUNDS · ${this.totalScore.toLocaleString()} PTS · ${avgPct}% AVG · SEED ${seedCode}`;
      subtitleEl.style.color = '#aa77ff';
    }

    const starStr = '★'.repeat(masteryStars) + '☆'.repeat(3 - masteryStars);
    const starCol = masteryStars === 3 ? '#ffdd44' : masteryStars === 2 ? '#aaddff' : '#8899aa';
    const totalColoniesDestroyed = (this.voxelGrid && this.voxelGrid._totalDestroyed) || 0;
    const cashOutRow = cashOutBonus > 0 ? `
      <div style="background:rgba(80,40,140,0.26);border:1px solid rgba(170,100,255,0.38);
        border-radius:8px;padding:7px 12px;margin:8px auto;max-width:460px;font-size:10px;color:#cc99ff;text-align:left;">
        <span style="color:#ffcc44;font-weight:700;">💰 CREDITS CASHED OUT</span>
        &nbsp;·&nbsp; ${unspentCredits.toLocaleString()} unspent → <span style="color:#00ff99;font-weight:700;">+${cashOutBonus.toLocaleString()} pts</span>
        <div style="color:#8899bb;font-size:8.5px;margin-top:2px;">(2 pts per unspent credit · total earned this expedition: ${totalEarned.toLocaleString()})</div>
      </div>` : '';
    const destroyedRow = totalColoniesDestroyed > 0 ? `
      <div style="background:rgba(80,20,0,0.30);border:1px solid rgba(255,100,50,0.42);
        border-radius:8px;padding:6px 12px;margin:6px auto;max-width:460px;font-size:9.5px;color:#ff9966;text-align:left;">
        🏛💥 <b>${totalColoniesDestroyed}</b> colon${totalColoniesDestroyed === 1 ? 'y' : 'ies'} destroyed this run by extreme environmental damage
      </div>` : '';
    const goHistRows = this.roundHistory.map(h => {
      const hGrade = h.pct >= 95 ? '🌟' : h.pct >= 85 ? '✨' : h.pct >= 70 ? '👍' : h.pct >= 50 ? '⚠' : '💀';
      const hCol = h.score >= 0 ? '#00ff99' : '#ff4444';
      return `<div style="display:grid;grid-template-columns:52px 68px 1fr 72px;gap:4px;font-size:8.8px;color:#7799bb;padding:2px 0;border-bottom:1px solid rgba(0,100,150,0.14);">
        <span style="color:#aa77ff;">Round ${h.round}</span>
        <span>${hGrade} ${h.pct}%</span>
        <span style="color:#557799;">${h.alive}/${h.start}</span>
        <span style="color:${hCol};text-align:right;">${h.score >= 0 ? '+' : ''}${h.score}</span>
      </div>`;
    }).join('');
    if (scoreBreak) {
      scoreBreak.style.display = 'block';
      scoreBreak.innerHTML = `
        <div style="color:${starCol};font-size:28px;letter-spacing:0.3em;text-shadow:0 0 18px ${starCol};margin-bottom:4px;">${starStr}</div>
        <div style="color:#6688aa;font-size:8.5px;letter-spacing:0.18em;margin-bottom:10px;">TIDAL MASTERY · ${wt.emoji} ${wt.name} · ${diffLabel}</div>
        <div style="display:flex;gap:16px;justify-content:center;flex-wrap:wrap;margin-bottom:8px;">
          <div><div style="color:#ffcc00;font-size:21px;font-weight:700;">${this.totalScore.toLocaleString()}</div><div style="color:#667788;font-size:8px;">FINAL SCORE</div></div>
          <div><div style="color:#00ffcc;font-size:21px;font-weight:700;">${avgPct}%</div><div style="color:#667788;font-size:8px;">AVG SURVIVAL</div></div>
          <div><div style="color:#aa77ff;font-size:21px;font-weight:700;">${this.round}</div><div style="color:#667788;font-size:8px;">ROUNDS</div></div>
          <div><div style="color:#ffcc44;font-size:21px;font-weight:700;">${totalEarned.toLocaleString()}</div><div style="color:#667788;font-size:8px;">💰 EARNED</div></div>
          <div><div style="color:#66ffaa;font-size:21px;font-weight:700;">+${cashOutBonus.toLocaleString()}</div><div style="color:#667788;font-size:8px;">CASH-OUT</div></div>
        </div>
        ${cashOutRow}
        ${destroyedRow}
        ${this.roundHistory.length > 0 ? `
          <div style="border-top:1px solid rgba(0,120,170,0.24);margin-top:8px;padding-top:6px;text-align:left;max-height:96px;overflow-y:auto;">
            <div style="color:#446688;font-size:7.8px;letter-spacing:0.12em;margin-bottom:3px;">ROUND HISTORY</div>
            ${goHistRows}
          </div>` : ''}
      `;
    }

    this.overlay.style.display = 'flex';
    setTimeout(() => { this.overlay.style.opacity = '1'; }, 40);
    this.timerEl.style.display = 'none';
    this.aliveEl.style.display = 'none';

    const isHS = highScores.isHighScore(this.totalScore);
    if (isHS && initArea) {
      this.state = 'initials';
      initArea.style.display = 'block';
      if (lbArea) lbArea.style.display = 'none';
      if (btnEl) { btnEl.style.opacity = '0.35'; btnEl.style.pointerEvents = 'none'; btnEl.textContent = '— ENTER INITIALS FIRST —'; }
      try {
        const initials = await promptInitials(initArea, this.totalScore, wt.name, this.launchConfig.difficulty || 2);
        const coloniesAlive = this.voxelGrid?._colonyState ? this.voxelGrid._colonyState.size : 0;
        const rank = highScores.submit(initials, this.totalScore, avgPct, this.round, wt.name, diffLabel, coloniesAlive, totalEarned, {
          worldId: wt.id,
          solarId: st.name,
          seed: seedCode,
          masteryStars,
          ascended: this._ascendedThisRun,
        });
        initArea.style.display = 'none';
        this.state = 'gameOver';
        if (lbArea) {
          lbArea.style.display = 'block';
          lbArea.innerHTML = `<div style="color:#ffcc00;font-size:10px;font-weight:700;margin-bottom:6px;text-align:center;">🏆 RANK #${rank} — HALL OF FAME</div>` +
            buildLeaderboardHTML(highScores.getAll(), initials, this.totalScore, 0);
          bindLeaderboardInteractions(lbArea, highScores.getAll(), { highlightInitials: initials, highlightScore: this.totalScore });
        }
      } catch (_) {
        this.state = 'gameOver';
      }
    } else if (lbArea && highScores.getAll().length > 0) {
      lbArea.style.display = 'block';
      lbArea.innerHTML = buildLeaderboardHTML(highScores.getAll(), null, null, 0);
      bindLeaderboardInteractions(lbArea, highScores.getAll());
    }

    if (btnEl) {
      btnEl.textContent = '↩ NEW EXPEDITION (LOBBY)';
      btnEl.style.borderColor = '#00eeff';
      btnEl.style.color = '#00eeff';
      btnEl.style.opacity = '1';
      btnEl.style.pointerEvents = 'all';
    }
  }

  addBonusCredits(amount) {
    this.credits += amount;
    this._totalCreditsEarned = (this._totalCreditsEarned || 0) + amount;
  }

  update(dt, time) {
    if (this.state !== 'playing') return;

    this.roundTime += dt;
    const remaining = Math.max(0, this.roundDuration - this.roundTime);

    if (this.moonSystem?.getSyzygyState?.().active) {
      this._syzygySeenThisRound = true;
    }

    // D WASM + Bathymetry .geo thermal-vent credit generation!
    if (this.voxelGrid) {
      const perSec = this.voxelGrid.getTotalCreditYieldPerSec ? this.voxelGrid.getTotalCreditYieldPerSec() : 0;
      if (perSec > 0) {
        this.credits += perSec * dt;
        this._totalCreditsEarned = (this._totalCreditsEarned || 0) + perSec * dt;
      }
      const intCredits = Math.floor(this.credits);
      if (intCredits !== this._lastDisplayedCredits) {
        this._lastDisplayedCredits = intCredits;
        const dispEl = document.getElementById('credits-display');
        if (dispEl) dispEl.textContent = `💰 ${intCredits}`;
      }
    }

    // Unified live projected score pushed to top HUD #score-val!
    const alive = this.critterSys.getAliveCount();
    const start = this.critterSys.getTotalCount();
    const { colonyBonus } = this._getColonyBonus();
    const liveProj = this.totalScore + Math.max(0, this._calcRoundScore(alive, start, this.critterSys.getOverpopBonus(), colonyBonus, this._syzygySeenThisRound ? 1 : 0));
    if (liveProj !== this._lastDisplayedScore) {
      this._lastDisplayedScore = liveProj;
      const scEl = document.getElementById('score-val');
      if (scEl) scEl.textContent = liveProj.toLocaleString();
    }

    const timerFill = document.getElementById('timer-bar-fill');
    const timerText = document.getElementById('timer-text');
    if (timerFill) timerFill.style.width = `${(remaining / this.roundDuration) * 100}%`;
    if (timerText) {
      timerText.textContent = Math.ceil(remaining);
      timerText.style.color = remaining < 10 ? `hsl(${(time * 5 % 1) * 30},100%,65%)` : '#fff';
    }

    const alivePct = start > 0 ? alive / start : 1;
    if (this._displayAlivePct === undefined) this._displayAlivePct = alivePct;
    const delta = alivePct - this._displayAlivePct;
    this._displayAlivePct = delta < 0
      ? Math.max(alivePct, this._displayAlivePct + delta * Math.min(1, 0.55 * dt))
      : Math.min(alivePct, this._displayAlivePct + delta * Math.min(1, 4.0 * dt));

    const aliveFill = document.getElementById('alive-bar-fill');
    const aliveText = document.getElementById('alive-text');
    if (aliveFill) {
      aliveFill.style.width = `${this._displayAlivePct * 100}%`;
      const r = Math.round(255 * (1 - this._displayAlivePct));
      const g = Math.round(255 * this._displayAlivePct);
      aliveFill.style.background = `linear-gradient(90deg, rgb(${r},${g},80), rgb(0,255,180))`;
    }
    if (aliveText) aliveText.textContent = `${alive} / ${start}`;

    if (Math.ceil(remaining) === 10 && this._lastWarnSec !== 10) {
      this._lastWarnSec = 10;
      this._flashMsg('⏱ 10 SECONDS LEFT!', '#ff8800');
      if (window._audioSystem) window._audioSystem.playWarning();
    }

    if (this.round === 1) {
      const hasPlacements = this.critterSys && this.critterSys._sessionPlacements > 0;
      const hasColony = this.voxelGrid?._colonyState?.size > 0;
      if (!hasPlacements && this.roundTime > 8 && !this._tipPlaceShown) {
        this._tipPlaceShown = true;
        this._flashMsg('💡 Click the planet to place Channels [1] — critters flow toward safety', '#88ddff');
      }
      if (hasPlacements && !hasColony && this.roundTime > 22 && !this._tipColonyShown) {
        this._tipColonyShown = true;
        this._flashMsg('💡 Press [6] to plant a Hatchery Colony — shelters critters & mints credits', '#00ffcc');
      }
      if (hasColony && this.roundTime > 40 && !this._tipShopShown) {
        this._tipShopShown = true;
        this._flashMsg('💡 Press [B] for Upgrade Shop · Press [C] for Field Codex', '#ffcc44');
      }
    }

    if (start > 0 && alive <= 0 && this.state === 'playing') {
      this._endRound('extinction');
      return;
    }
    if (remaining <= 0) this._endRound('timeout');
  }

  _flashMsg(msg, color = '#00eeff') {
    const el = document.getElementById('msg-text');
    if (!el) return;
    el.textContent = msg;
    el.style.color = color;
    el.style.opacity = '1';
    clearTimeout(this._flashTimer);
    this._flashTimer = setTimeout(() => { if (el) el.style.opacity = '0'; }, 2400);
  }

  isPlaying()     { return this.state === 'playing'; }
  getRound()      { return this.round; }
  getTotalScore() { return this.totalScore; }
  endSession()    { this._triggerGameOver(); }

  dispose() {
    if (this._keyHandler) {
      document.removeEventListener('keydown', this._keyHandler);
      this._keyHandler = null;
    }
    if (this.overlay) this.overlay.remove();
    if (this.timerEl) this.timerEl.remove();
    if (this.aliveEl) this.aliveEl.remove();
    if (this._creditsHud) this._creditsHud.remove();
    if (this._shopOverlay) this._shopOverlay.remove();
  }
}
