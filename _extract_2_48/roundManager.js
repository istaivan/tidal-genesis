// ========================
// RoundManager — timed rounds, scoring, game-over, splash screens, high scores
// ========================
import * as THREE from 'three';
import { rng } from './sessionSeed.js';
import { highScores, promptInitials, buildLeaderboardHTML } from './highScoreSystem.js';
import { GAME_VERSION } from './version.js';

const ROUND_DURATIONS = [60, 90, 120]; // cycles
const BASE_CRITTERS   = [14, 18, 22, 28, 35];

// ── Splash screen definitions (cycle with X) ──────────────────────────────────
const SPLASH_PAGES = [
  {
    id: 'title',
    title: () => '⬡ TIDAL GENESIS ⬡',
    titleColor: '#00eeff',
    subtitle: () => 'GUIDE YOUR CRITTERS. SURVIVE THE TIDES.',
    buildBody: (ctx) => {
      const wt  = ctx.worldType;
      const diffLabel = ['','EASY','NORMAL','HARD','BRUTAL'][ctx.difficulty || 2];
      const diffColor = ['','#44ff88','#00eeff','#ff8800','#ff2244'][ctx.difficulty || 2];
      const cn  = wt.critterName || 'Critters';
      const isGas = wt.isGasGiant;
      return `
        <div style="margin-bottom:12px;">
          <span style="color:#ffcc00;font-size:1.15em;">${wt.emoji || '🌍'} ${wt.name || 'Unknown'}</span>
          &nbsp;&nbsp;<span style="color:${diffColor};font-size:0.9em;font-weight:700;">${diffLabel}</span>
        </div>
        <span style="color:#00ffcc;font-style:italic;display:block;margin-bottom:14px;">${wt.description || ''}</span>
        <div style="text-align:left;max-width:520px;margin:0 auto;font-size:11px;line-height:1.7;">
          <div style="color:#ffcc00;margin-bottom:6px;"><b>⬡ Mission:</b> Keep ${cn} alive as tidal heat &amp; cold sweep the planet.</div>
          <div style="color:#88ddff;margin-bottom:6px;"><b>🧠 Critter AI:</b> ${cn} panic, die more when stressed, and spread fear by proximity. Calm colonies act smart; panicked ones make wrong-way mistakes.</div>
          <div style="color:#aaccff;margin-bottom:6px;"><b>🌊 Flow Networks:</b> Connected channels/gates/pumps form a network that auto-orients <i>toward</i> the nearest colony. Place a channel near critters &amp; they slurp in.</div>
          <div style="color:#cc99ff;margin-bottom:6px;"><b>💰 Economy:</b> Each colony produces credits/sec. Open the <b>🏪 SHOP</b> mid-round to upgrade colonies (shelter from death) or networks (channels pull harder, gates kick critters downstream, pumps bounce them straight to colonies).</div>
          <div style="color:#ff9999;margin-bottom:6px;"><b>💀 Session ends</b> if all ${cn} die OR survival drops below 30%. Unspent credits cash out as score.</div>
          ${isGas ? `<div style="color:#cc44ff;margin-bottom:6px;"><b>☢ Gas Giant:</b> High-latitude critters enter Van Allen radiation belts — lethal.</div>` : ''}
        </div>
        <div style="margin-top:14px;color:#334455;font-size:9px;">PRESS <span style="color:#00eeff">X</span> FOR CONTROLS &nbsp;·&nbsp; <span style="color:#00eeff">ENTER</span> or button to start</div>
        <div style="margin-top:6px;color:#445566;font-size:9px;letter-spacing:0.15em;
          opacity:0.65;font-family:'Orbitron',sans-serif;">${GAME_VERSION}</div>
      `;
    },
    btn: 'BEGIN MISSION',
  },
  {
    id: 'controls',
    title: () => '🎮 CONTROLS',
    titleColor: '#aa77ff',
    subtitle: () => 'KEYBOARD · MOUSE · TOUCH',
    buildBody: () => `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px 28px;text-align:left;max-width:500px;margin:0 auto;">
        <div>
          <div style="color:#00eeff;font-size:9px;font-weight:700;letter-spacing:0.12em;margin-bottom:8px;border-bottom:1px solid rgba(0,200,255,0.2);padding-bottom:4px;">CAMERA</div>
          ${kbRow('Right-drag / Touch','Orbit camera')}
          ${kbRow('Scroll / Pinch','Zoom in/out')}
          ${kbRow('Q / E','Orbit left / right')}
          ${kbRow('W / S','Orbit up / down')}
          ${kbRow('A / D','Orbit left / right')}
        </div>
        <div>
          <div style="color:#00eeff;font-size:9px;font-weight:700;letter-spacing:0.12em;margin-bottom:8px;border-bottom:1px solid rgba(0,200,255,0.2);padding-bottom:4px;">TOOLS</div>
          ${kbRow('Click / Tap','Place selected tool on surface')}
          ${kbRow('1','🌊 Channel — guide flow toward colony')}
          ${kbRow('2','🧱 Dam — block & redirect tides')}
          ${kbRow('3','⚙️ Pump — bounce critters to colonies')}
          ${kbRow('4','🔀 Gate — velocity kick downstream')}
          ${kbRow('5','❌ Remove — erase voxel')}
          ${kbRow('6','🏛 Colony — hatchery & shelter zone')}
        </div>
        <div>
          <div style="color:#ffcc00;font-size:9px;font-weight:700;letter-spacing:0.12em;margin-bottom:8px;border-bottom:1px solid rgba(255,200,0,0.2);padding-bottom:4px;">POWER</div>
          ${kbRow('+  /  −','Raise / lower tidal power')}
          ${kbRow('Touch ＋／－','Mobile power buttons (right side)')}
          <div style="color:#ff8800;font-size:8px;margin-top:6px;line-height:1.6;">
            ⚠ Higher power = more critters from food.<br>Hard to save all of them — choose wisely.
          </div>
        </div>
        <div>
          <div style="color:#aa77ff;font-size:9px;font-weight:700;letter-spacing:0.12em;margin-bottom:8px;border-bottom:1px solid rgba(170,100,255,0.2);padding-bottom:4px;">SYSTEM</div>
          ${kbRow('M','Toggle audio mute')}
          ${kbRow('X','Cycle splash screens')}
          ${kbRow('Enter','Confirm / advance')}
        </div>
      </div>
      <div style="margin-top:14px;color:#334455;font-size:9px;">PRESS <span style="color:#00eeff">X</span> FOR SCORING GUIDE &nbsp;·&nbsp; <span style="color:#00eeff">ENTER</span> or button to start</div>
    `,
    btn: 'BEGIN MISSION',
  },
  {
    id: 'scoring',
    title: () => '📊 SCORING GUIDE',
    titleColor: '#ffcc00',
    subtitle: () => 'THE MORE YOU SAVE, THE RICHER THE REWARD',
    buildBody: () => `
      <div style="max-width:520px;margin:0 auto;text-align:left;">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px 24px;margin-bottom:16px;">
          ${scoreRow('🌟 PERFECT','100% survived','1000 × mult','#ffcc00')}
          ${scoreRow('✨ GREAT','95–100%','700–1000 × mult','#00ffcc')}
          ${scoreRow('👍 GOOD','85–95%','350–700 × mult','#00aaff')}
          ${scoreRow('💪 STEADY','60–85%','100–350 × mult','#88aaff')}
          ${scoreRow('⚠ ROUGH','30–60%','+10 to +100 × mult','#ffaa44')}
          ${scoreRow('💀 FAILED','< 30%','SESSION ENDS','#ff4444')}
        </div>
        <div style="background:rgba(0,80,40,0.30);border:1px solid rgba(0,220,140,0.3);border-radius:8px;padding:9px 14px;margin-bottom:10px;font-size:10px;line-height:1.6;color:#aaddcc;">
          <span style="color:#44ddaa;font-weight:700;">Forgiving Scoring</span> — even rough rounds (30–60%)
          pay <em>small but positive</em> points. Only outright failure (&lt;30%) is deeply penalized.
        </div>
        <div style="background:rgba(80,40,140,0.30);border:1px solid rgba(170,100,255,0.35);border-radius:8px;padding:9px 14px;margin-bottom:10px;font-size:10px;line-height:1.6;color:#ccaaff;">
          <span style="color:#cc99ff;font-weight:700;">💰 Colony Bonus</span> +50 pts × (1 + 0.5 × tier)
          per surviving colony. <span style="color:#ffcc44;">Unspent credits cash out at +2 pts each</span> when the session ends.
        </div>
        <div style="background:rgba(60,0,10,0.45);border:1px solid rgba(255,80,80,0.4);border-radius:8px;padding:9px 14px;margin-bottom:10px;font-size:10px;line-height:1.6;color:#ff9999;">
          <span style="color:#ff4444;font-weight:700;">⚠ Session Ends When</span>
          all critters die (extinction) OR survival drops under 30% in a round.
        </div>
        <div style="background:rgba(0,20,50,0.7);border:1px solid rgba(0,200,255,0.2);border-radius:8px;padding:9px 14px;margin-bottom:10px;font-size:10px;line-height:1.6;color:#88aacc;">
          <span style="color:#aa77ff;font-weight:700;">Round Multiplier</span>
          R1 ×1.0 · R2 ×1.25 · R5 ×2.0. Babies count toward the survival denominator.
        </div>
        <div style="background:rgba(255,200,0,0.06);border:1px solid rgba(255,200,0,0.2);border-radius:8px;padding:9px 14px;font-size:10px;line-height:1.6;color:#ccaa44;">
          <span style="color:#ffcc00;font-weight:700;">Hall of Fame</span> records 20 runs.
          Tracks initials, points, average %, world, difficulty, farthest round, colonies survived, and credits earned.
        </div>
      </div>
      <div style="margin-top:12px;color:#334455;font-size:9px;">PRESS <span style="color:#00eeff">X</span> FOR HALL OF FAME &nbsp;·&nbsp; <span style="color:#00eeff">ENTER</span> or button to start</div>
    `,
    btn: 'BEGIN MISSION',
  },
  {
    id: 'leaderboard',
    title: () => '🏆 HALL OF FAME',
    titleColor: '#ffcc00',
    subtitle: () => 'TOP TIDE COMMANDERS',
    buildBody: () => {
      const scores = highScores.getAll();
      return `
        <div style="margin-bottom:10px;">
          ${buildLeaderboardHTML(scores)}
        </div>
        <div style="color:#334455;font-size:9px;">PRESS <span style="color:#00eeff">X</span> TO RETURN TO TITLE &nbsp;·&nbsp; <span style="color:#00eeff">ENTER</span> or button to start</div>
      `;
    },
    btn: 'BEGIN MISSION',
  },
];

// ── Small HTML helpers ────────────────────────────────────────────────────────
function kbRow(key, desc) {
  return `<div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:5px;align-items:baseline;">
    <kbd style="background:rgba(0,60,120,0.8);border:1px solid rgba(0,200,255,0.35);
      border-radius:4px;padding:2px 6px;font-family:monospace;font-size:9px;
      color:#fff;white-space:nowrap;flex-shrink:0;">${key}</kbd>
    <span style="color:#6688aa;font-size:9px;text-align:right;">${desc}</span>
  </div>`;
}

function scoreRow(grade, pct, pts, col) {
  return `
    <div style="background:rgba(0,10,30,0.7);border:1px solid rgba(0,100,150,0.2);
      border-radius:6px;padding:8px 10px;">
      <div style="color:${col};font-weight:700;font-size:11px;margin-bottom:2px;">${grade}</div>
      <div style="color:#6688aa;font-size:9px;">${pct}</div>
      <div style="color:#aaaacc;font-size:9px;">${pts}</div>
    </div>`;
}

// ─────────────────────────────────────────────────────────────────────────────
export class RoundManager {
  constructor(scene, critterSystem, tideSystem, launchConfig = null) {
    this.scene         = scene;
    this.critterSys    = critterSystem;
    this.tideSystem    = tideSystem;
    this.launchConfig  = launchConfig || {};
    this.voxelGrid     = null;   // late-set via setVoxelGrid

    this.round         = 0;
    this.roundTime     = 0;
    this.roundDuration = 60;
    this.state         = 'title';   // 'title'|'playing'|'roundEnd'|'gameOver'|'initials'|'shop'
    this.totalScore    = 0;
    this.roundScore    = 0;
    this.roundHistory  = [];
    this.strengthLevel = 2;

    // ── Economy: credits earned from colony production. Persist across
    // rounds within a session. Reset on game over. ────────────────────
    this.credits       = 0;
    this._totalColoniesDestroyed = 0;
    this._totalColoniesEverBuilt = 0;

    // Splash page cursor (cycles with X key)
    this._splashPage   = 0;
    this._keyHandler   = null;

    this._buildScreenOverlay();
    this._buildShopOverlay();
    this._buildCreditsHUD();
    this._attachSplashKeyListener();
  }

  setVoxelGrid(vg) { this.voxelGrid = vg; }

  // ── Key listener for X (cycle), Enter (confirm) ───────────────────────────
  _attachSplashKeyListener() {
    this._keyHandler = (e) => {
      // X key behaviour varies by state
      if (e.code === 'KeyX') {
        if (this.state === 'title') {
          // Cycle splash pages
          this._splashPage = (this._splashPage + 1) % SPLASH_PAGES.length;
          this._showSplash(this._splashPage);
        } else if (this.state === 'roundEnd') {
          // X during round-end = end session early
          this._triggerGameOver();
        } else if (this.state === 'gameOver') {
          // X on game-over = back to title
          this._showTitle();
        }
      }
      // Enter = confirm / advance (not during initials entry or gameplay)
      if (e.code === 'Enter') {
        const btn = document.getElementById('overlay-btn');
        if (btn && this.overlay && this.overlay.style.display !== 'none' &&
            this.state !== 'initials' && this.state !== 'playing') {
          btn.click();
        }
      }
    };
    document.addEventListener('keydown', this._keyHandler);
  }

  // ── Build persistent overlay shell ────────────────────────────────────────
  _buildScreenOverlay() {
    const overlay = document.createElement('div');
    overlay.id = 'round-overlay';
    overlay.style.cssText = `
      position:fixed; top:0; left:0; width:100%; height:100%;
      display:flex; flex-direction:column; align-items:center; justify-content:center;
      pointer-events:all; z-index:100;
      background:rgba(0,0,10,0.90);
      font-family:'Orbitron',sans-serif;
      transition:opacity 0.45s;
      overflow-y:auto; padding:24px 12px;
    `;
    overlay.innerHTML = `
      <div id="overlay-title" style="font-size:clamp(20px,4vw,40px);font-weight:700;
        letter-spacing:0.2em;margin-bottom:8px;text-shadow:0 0 28px currentColor;
        text-align:center;color:#00eeff;">⬡ TIDAL GENESIS ⬡</div>
      <div id="overlay-subtitle" style="font-size:clamp(10px,1.8vw,14px);color:#aa77ff;
        letter-spacing:0.15em;margin-bottom:24px;text-shadow:0 0 10px #aa77ff;text-align:center">
        GUIDE YOUR CRITTERS. SURVIVE THE TIDES.
      </div>
      <div id="overlay-body" style="font-size:clamp(10px,1.5vw,13px);color:#88ccff;
        text-align:center;line-height:2;letter-spacing:0.06em;
        max-width:620px;margin-bottom:20px;width:100%;">
      </div>
      <div id="overlay-score-breakdown" style="display:none;margin-bottom:18px;
        background:rgba(0,20,50,0.85);border:1px solid rgba(0,200,255,0.25);
        border-radius:12px;padding:16px 24px;min-width:260px;max-width:560px;
        width:100%;text-align:center;">
      </div>
      <div id="overlay-initials-area" style="display:none;margin-bottom:18px;text-align:center;"></div>
      <div id="overlay-leaderboard-area" style="display:none;margin-bottom:18px;
        max-width:620px;width:100%;max-height:50vh;overflow-y:auto;overflow-x:auto;"></div>
      <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:center;">
        <button id="overlay-btn" style="
          background:rgba(0,80,160,0.9);border:2px solid #00eeff;border-radius:10px;
          padding:11px 32px;color:#00eeff;font-family:'Orbitron',sans-serif;
          font-size:clamp(10px,1.6vw,14px);letter-spacing:0.15em;cursor:pointer;
          text-shadow:0 0 10px #00eeff;box-shadow:0 0 18px rgba(0,200,255,0.25);
          transition:all 0.15s;
        ">BEGIN MISSION</button>
        <div id="splash-nav" style="display:none;align-items:center;gap:8px;">
          <button id="splash-prev" style="
            background:rgba(0,20,50,0.8);border:1px solid rgba(0,200,255,0.3);
            border-radius:6px;padding:8px 12px;color:#558899;font-size:10px;
            cursor:pointer;font-family:'Orbitron',sans-serif;letter-spacing:0.08em;
            transition:all 0.15s;
          ">◀</button>
          <div id="splash-dots" style="display:flex;gap:5px;"></div>
          <button id="splash-next" style="
            background:rgba(0,20,50,0.8);border:1px solid rgba(0,200,255,0.3);
            border-radius:6px;padding:8px 12px;color:#00eeff;font-size:10px;
            cursor:pointer;font-family:'Orbitron',sans-serif;letter-spacing:0.08em;
            transition:all 0.15s;
          ">X  ▶</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    this.overlay = overlay;

    const btn = overlay.querySelector('#overlay-btn');
    btn.addEventListener('mouseenter', () => {
      btn.style.background  = 'rgba(0,140,240,0.95)';
      btn.style.boxShadow   = '0 0 28px rgba(0,220,255,0.55)';
    });
    btn.addEventListener('mouseleave', () => {
      btn.style.background  = 'rgba(0,80,160,0.9)';
      btn.style.boxShadow   = '0 0 18px rgba(0,200,255,0.25)';
    });
    btn.addEventListener('click', () => this._onOverlayBtn());

    overlay.querySelector('#splash-next').addEventListener('click', () => {
      if (this.state === 'title') {
        this._splashPage = (this._splashPage + 1) % SPLASH_PAGES.length;
        this._showSplash(this._splashPage);
      }
    });
    overlay.querySelector('#splash-prev').addEventListener('click', () => {
      if (this.state === 'title') {
        this._splashPage = (this._splashPage - 1 + SPLASH_PAGES.length) % SPLASH_PAGES.length;
        this._showSplash(this._splashPage);
      }
    });

    // Round timer HUD
    const timerEl = document.createElement('div');
    timerEl.id = 'round-timer';
    timerEl.style.cssText = `
      position:fixed; top:16px; left:50%; transform:translateX(-50%);
      display:none; flex-direction:column; align-items:center;
      pointer-events:none; z-index:20;
    `;
    timerEl.innerHTML = `
      <div id="round-label" style="font-family:'Orbitron',sans-serif;font-size:9px;
        color:#aa77ff;letter-spacing:0.15em;text-shadow:0 0 8px #aa77ff;margin-bottom:2px">ROUND 1</div>
      <div id="timer-bar-outer" style="width:200px;height:8px;
        background:rgba(0,20,40,0.8);border:1px solid rgba(180,100,255,0.4);border-radius:4px;overflow:hidden">
        <div id="timer-bar-fill" style="height:100%;width:100%;
          background:linear-gradient(90deg,#aa44ff,#ff44aa);border-radius:4px;transition:width 0.3s"></div>
      </div>
      <div id="timer-text" style="font-family:'Orbitron',sans-serif;font-size:18px;
        font-weight:700;color:#fff;text-shadow:0 0 16px #aa44ff;margin-top:2px">60</div>
    `;
    document.body.appendChild(timerEl);
    this.timerEl = timerEl;

    // Alive count bar
    const aliveEl = document.createElement('div');
    aliveEl.id = 'alive-bar-container';
    aliveEl.style.cssText = `
      position:fixed; top:60px; left:50%; transform:translateX(-50%);
      display:none; flex-direction:column; align-items:center;
      pointer-events:none; z-index:20;
    `;
    aliveEl.innerHTML = `
      <div id="alive-label" style="font-family:'Orbitron',sans-serif;font-size:9px;color:#00ffcc;
        letter-spacing:0.12em;text-shadow:0 0 6px #00ffcc;margin-bottom:2px">⬡ ALIVE</div>
      <div id="alive-bar-outer" style="width:160px;height:6px;
        background:rgba(0,20,40,0.8);border:1px solid rgba(0,255,150,0.35);border-radius:3px;overflow:hidden">
        <div id="alive-bar-fill" style="height:100%;width:100%;
          background:linear-gradient(90deg,#00ff99,#00ffcc);border-radius:3px;transition:width 0.4s"></div>
      </div>
      <div id="alive-text" style="font-family:'Orbitron',sans-serif;font-size:11px;
        color:#00ffcc;text-shadow:0 0 8px #00ffcc;margin-top:1px">0 / 0</div>
    `;
    document.body.appendChild(aliveEl);
    this.aliveEl = aliveEl;

    // Show initial splash
    this._showTitle();
  }

  // ── Credits HUD ───────────────────────────────────────────────────────────
  // A small floating display showing current credit balance plus a button
  // that opens the colony upgrade shop. Visible only during a playing round.
  _buildCreditsHUD() {
    const el = document.createElement('div');
    el.id = 'credits-hud';
    el.style.cssText = `
      position:fixed; top:14px; right:16px; z-index:50;
      display:none; align-items:center; gap:10px;
      background:rgba(0,15,35,0.85); border:1px solid rgba(0,200,255,0.4);
      border-radius:10px; padding:8px 14px;
      font-family:'Orbitron',sans-serif; font-size:13px; letter-spacing:0.08em;
      color:#ffcc44; text-shadow:0 0 8px #ffcc44;
      box-shadow:0 0 18px rgba(0,200,255,0.15);
    `;
    el.innerHTML = `
      <span id="credits-display" style="font-weight:700;">💰 0</span>
      <button id="shop-open-btn" style="
        background:rgba(80,40,140,0.85); border:1px solid #aa66ff;
        color:#eeccff; border-radius:6px; padding:5px 10px;
        font-family:'Orbitron',sans-serif; font-size:10px; letter-spacing:0.1em;
        cursor:pointer; text-shadow:0 0 6px #aa66ff;
        transition:all 0.12s;
      ">🏪 SHOP</button>
    `;
    document.body.appendChild(el);
    this._creditsHud = el;
    el.querySelector('#shop-open-btn').addEventListener('click', () => this._openShop());
  }

  // ── Shop overlay ──────────────────────────────────────────────────────────
  // Mid-round shop: pauses the round, lists every placed colony with upgrade
  // buttons. Click outside or Resume to unpause. Upgrades cost credits and
  // visibly fortify the colony.
  _buildShopOverlay() {
    const overlay = document.createElement('div');
    overlay.id = 'shop-overlay';
    overlay.style.cssText = `
      position:fixed; inset:0; z-index:210; display:none;
      align-items:center; justify-content:center;
      background:rgba(0,5,15,0.85);
      font-family:'Orbitron',sans-serif;
      opacity:0; transition:opacity 0.25s;
    `;
    overlay.innerHTML = `
      <div style="background:rgba(0,15,40,0.96); border:2px solid #aa66ff;
        border-radius:14px; padding:24px 28px; min-width:480px; max-width:720px;
        max-height:80vh; overflow-y:auto;
        box-shadow:0 0 40px rgba(170,100,255,0.45);">
        <div style="display:flex;justify-content:space-between;align-items:center;
          margin-bottom:12px;border-bottom:1px solid rgba(170,100,255,0.3);padding-bottom:10px;">
          <div style="color:#cc99ff;font-size:16px;font-weight:700;letter-spacing:0.15em;
            text-shadow:0 0 14px #aa66ff;">🏪 COLONY UPGRADES</div>
          <div id="shop-credits" style="color:#ffcc44;font-size:13px;
            text-shadow:0 0 8px #ffcc44;">💰 0</div>
        </div>
        <div id="shop-content" style="color:#aaddff;font-size:11px;line-height:1.7;
          margin-bottom:14px;"></div>
        <button id="shop-close-btn" style="
          width:100%; padding:9px;
          background:rgba(0,80,160,0.92); border:2px solid #00eeff; border-radius:8px;
          color:#00eeff; font-family:'Orbitron',sans-serif; font-size:11px;
          letter-spacing:0.14em; cursor:pointer;
          text-shadow:0 0 8px #00eeff;
        ">▶ RESUME ROUND</button>
      </div>
    `;
    document.body.appendChild(overlay);
    this._shopOverlay = overlay;
    overlay.querySelector('#shop-close-btn').addEventListener('click', () => this._closeShop());
    // Clicking the dark backdrop also closes
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) this._closeShop();
    });
  }

  _openShop() {
    if (this.state !== 'playing') return;
    this._wasPlayingBeforeShop = true;
    this.state = 'shop';
    this.critterSys.paused = true;
    this._refreshShop();
    this._shopOverlay.style.display = 'flex';
    requestAnimationFrame(() => { this._shopOverlay.style.opacity = '1'; });
  }

  _closeShop() {
    this._shopOverlay.style.opacity = '0';
    setTimeout(() => { this._shopOverlay.style.display = 'none'; }, 250);
    if (this._wasPlayingBeforeShop) {
      this.state = 'playing';
      this.critterSys.paused = false;
      this._wasPlayingBeforeShop = false;
    }
  }

  _refreshShop() {
    if (!this._shopOverlay || !this.voxelGrid) return;
    const credEl = this._shopOverlay.querySelector('#shop-credits');
    if (credEl) credEl.textContent = `💰 ${Math.floor(this.credits)} CREDITS`;
    const content = this._shopOverlay.querySelector('#shop-content');
    if (!content) return;

    const colonies = [...this.voxelGrid._colonyState.entries()];
    if (colonies.length === 0) {
      content.innerHTML = `
        <div style="text-align:center;color:#88aacc;padding:14px;">
          No colonies placed yet.<br>
          <span style="color:#6688aa;font-size:10px;">
            Each colony earns ~2 credits per second.
          </span>
        </div>
        ${this._buildNetworkShopSection()}`;
      // Wire network upgrade handlers even in colony-less state
      content.querySelectorAll('.shop-net-upgrade-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const id = parseInt(btn.dataset.id, 10);
          this._upgradeNetwork(id);
        });
      });
      return;
    }

    const TIER_NAMES   = ['BASIC', 'SHIELDED', 'FORTIFIED', 'BASTIONED'];
    const TIER_COSTS   = [0, 50, 150, 400];
    const TIER_COLORS  = ['#88aacc', '#66ddff', '#aa44ff', '#ffaa00'];
    const TIER_BENEFITS = [
      'Standard protection · base hardness',
      '+25% critter survival inside · +50% hardness · armor plates',
      '+50% critter survival inside · +120% hardness · spires + dome',
      '+75% critter survival inside · +220% hardness · floating crown + plasma halo',
    ];

    let html = `
      <div style="color:#aa77ff;font-size:10px;margin-bottom:10px;line-height:1.6;">
        Each colony is a hatchery. Critters near a colony are partially
        shielded from scorch / freeze / radiation. Fortified colonies survive
        harsher environments and protect more. Build up enough hardness and
        you can place a colony in genuinely dangerous terrain.
      </div>
    `;
    colonies.forEach(([key, state], i) => {
      const tier = state.tier;
      const nextTier = tier + 1;
      const cost = nextTier < TIER_COSTS.length ? TIER_COSTS[nextTier] : null;
      const canAfford = cost !== null && this.credits >= cost;
      const tierCol = TIER_COLORS[tier];
      const lonDeg = Math.round(state.lon * 180 / Math.PI);
      const latDeg = Math.round(state.lat * 180 / Math.PI);
      const hpPct = Math.round((state.hp / state.maxHp) * 100);
      html += `
        <div style="display:flex;justify-content:space-between;align-items:center;
          background:rgba(0,20,50,0.6); border:1px solid ${tierCol}55;
          border-radius:8px; padding:10px 14px; margin-bottom:8px;">
          <div>
            <div style="color:${tierCol};font-weight:700;font-size:11px;">
              COLONY ${i + 1} · <span style="letter-spacing:0.1em;">${TIER_NAMES[tier]}</span>
            </div>
            <div style="color:#88aacc;font-size:9px;margin-top:2px;">
              📍 ${lonDeg}° / ${latDeg}° &nbsp;·&nbsp; HP ${hpPct}%
            </div>
            <div style="color:#6688aa;font-size:9px;margin-top:2px;">
              ${TIER_BENEFITS[tier]}
            </div>
          </div>
          ${cost === null ? `
            <div style="color:#ffcc44;font-size:9px;letter-spacing:0.1em;">MAX TIER</div>
          ` : `
            <button data-key="${key}" class="shop-upgrade-btn" style="
              background:${canAfford ? 'rgba(80,40,140,0.95)' : 'rgba(40,20,60,0.4)'};
              border:1.5px solid ${canAfford ? '#aa66ff' : '#553377'};
              color:${canAfford ? '#eeccff' : '#776688'};
              border-radius:6px; padding:7px 12px;
              font-family:'Orbitron',sans-serif; font-size:10px; letter-spacing:0.08em;
              cursor:${canAfford ? 'pointer' : 'not-allowed'};
              text-shadow:${canAfford ? '0 0 6px #aa66ff' : 'none'};
              transition:all 0.12s;
            " ${canAfford ? '' : 'disabled'}>
              ▲ ${TIER_NAMES[nextTier]} · 💰${cost}
            </button>
          `}
        </div>
      `;
    });

    content.innerHTML = html + this._buildNetworkShopSection();
    content.querySelectorAll('.shop-upgrade-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const k = btn.dataset.key;
        this._upgradeColony(k);
      });
    });
    content.querySelectorAll('.shop-net-upgrade-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = parseInt(btn.dataset.id, 10);
        this._upgradeNetwork(id);
      });
    });
  }

  // Build the NETWORKS section: each connected channel/gate/pump network
  // is listed with its tier, size, and upgrade cost. Premium-tier networks
  // make critters slurp aggressively into channels, gates kick them
  // forcefully downstream, and pumps bounce them right at colonies.
  _buildNetworkShopSection() {
    if (!this.voxelGrid || !this.voxelGrid._networks) return '';
    const networks = [...this.voxelGrid._networks.values()].filter(n => n.nodeKeys.size >= 1);
    if (networks.length === 0) {
      return `
        <div style="margin-top:14px;padding-top:10px;border-top:1px dashed rgba(170,100,255,0.3);">
          <div style="color:#88aacc;font-size:10px;text-align:center;padding:10px 0;">
            No flow networks placed. Connect channels / gates / pumps for upgrades.
          </div>
        </div>
      `;
    }
    const TIER_NAMES   = ['BASIC', 'IMPROVED', 'PREMIUM'];
    const TIER_COLORS  = ['#88aacc', '#ffcc44', '#ff66ff'];
    const TIER_BENEFITS = [
      'Standard flow',
      '+50% pull · faster swim · gates kick harder · pumps bounce stronger',
      '+120% pull · max swim · gates fling critters · pumps bounce critters straight at colonies',
    ];
    let html = `
      <div style="margin-top:14px;padding-top:10px;border-top:1px solid rgba(170,100,255,0.3);">
        <div style="color:#cc99ff;font-weight:700;font-size:11px;letter-spacing:0.15em;
          margin-bottom:8px;">🌊 FLOW NETWORKS</div>
        <div style="color:#aa77ff;font-size:10px;margin-bottom:10px;line-height:1.6;">
          A network is any connected group of channels, gates, and pumps.
          Higher tiers make critters slurp irresistibly into channels and
          ride them straight to colonies. Cost scales with network size.
        </div>
    `;
    networks.forEach(net => {
      const tier = net.tier || 0;
      const nextTier = tier + 1;
      const baseCost = nextTier === 1 ? 30 : nextTier === 2 ? 90 : 0;
      const cost = baseCost * net.nodeKeys.size;
      const canUpgrade = nextTier <= 2;
      const canAfford = canUpgrade && this.credits >= cost;
      const tierCol = TIER_COLORS[tier];
      const colonySeek = net.seeksColonyKey
        ? '<span style="color:#00ffcc;">→ seeks colony</span>'
        : '<span style="color:#6688aa;">→ flees danger</span>';
      html += `
        <div style="display:flex;justify-content:space-between;align-items:center;
          background:rgba(0,20,50,0.6); border:1px solid ${tierCol}55;
          border-radius:8px; padding:9px 13px; margin-bottom:7px;">
          <div>
            <div style="color:${tierCol};font-weight:700;font-size:11px;">
              NETWORK · <span style="letter-spacing:0.1em;">${TIER_NAMES[tier]}</span>
            </div>
            <div style="color:#88aacc;font-size:9px;margin-top:2px;">
              ${net.nodeKeys.size} cells &nbsp;·&nbsp; ${colonySeek}
            </div>
            <div style="color:#6688aa;font-size:9px;margin-top:2px;">
              ${TIER_BENEFITS[tier]}
            </div>
          </div>
          ${!canUpgrade ? `
            <div style="color:#ffcc44;font-size:9px;letter-spacing:0.1em;">MAX TIER</div>
          ` : `
            <button data-id="${net.id}" class="shop-net-upgrade-btn" style="
              background:${canAfford ? 'rgba(80,40,140,0.95)' : 'rgba(40,20,60,0.4)'};
              border:1.5px solid ${canAfford ? '#aa66ff' : '#553377'};
              color:${canAfford ? '#eeccff' : '#776688'};
              border-radius:6px; padding:7px 12px;
              font-family:'Orbitron',sans-serif; font-size:10px; letter-spacing:0.08em;
              cursor:${canAfford ? 'pointer' : 'not-allowed'};
              text-shadow:${canAfford ? '0 0 6px #aa66ff' : 'none'};
            " ${canAfford ? '' : 'disabled'}>
              ▲ ${TIER_NAMES[nextTier]} · 💰${cost}
            </button>
          `}
        </div>
      `;
    });
    html += '</div>';
    return html;
  }

  _upgradeNetwork(networkId) {
    if (!this.voxelGrid) return;
    const net = this.voxelGrid._networks.get(networkId);
    if (!net) return;
    const nextTier = (net.tier || 0) + 1;
    if (nextTier > 2) return;
    const baseCost = nextTier === 1 ? 30 : 90;
    const cost = baseCost * net.nodeKeys.size;
    if (this.credits < cost) return;
    this.credits -= cost;
    this.voxelGrid.upgradeNetwork(networkId, nextTier);
    this._refreshShop();
    const tierName = ['', 'IMPROVED', 'PREMIUM'][nextTier];
    this._flashMsg(`▲ Network upgraded to ${tierName}`, '#ff66ff');
    if (window._audioSystem && window._audioSystem.playUpgrade) window._audioSystem.playUpgrade();
  }

  _upgradeColony(cellKey) {
    if (!this.voxelGrid) return;
    const state = this.voxelGrid._colonyState.get(cellKey);
    if (!state) return;
    const TIER_COSTS = [0, 50, 150, 400];
    const HARDNESS_BUMP = [0, 0.85, 1.85, 3.20];   // multiplicative hp scaling
    const nextTier = state.tier + 1;
    if (nextTier >= TIER_COSTS.length) return;
    const cost = TIER_COSTS[nextTier];
    if (this.credits < cost) return;
    this.credits -= cost;
    state.tier = nextTier;
    state.maxHp = 100 * (1 + HARDNESS_BUMP[nextTier]);
    state.hp = state.maxHp;                       // refill on upgrade
    // Push tier into the influencer so critter protection uses it
    if (this.critterSys && this.critterSys._influencers) {
      const inf = this.critterSys._influencers.get(cellKey);
      if (inf) inf.colonyTier = nextTier;
    }
    // Visual upgrade on the mesh
    if (this.voxelGrid._upgradeColonyMesh) {
      this.voxelGrid._upgradeColonyMesh(cellKey, nextTier);
    }
    this._refreshShop();
    const TIER_NAMES = ['BASIC', 'SHIELDED', 'FORTIFIED', 'BASTIONED'];
    this._flashMsg(`▲ Colony ${TIER_NAMES[nextTier]}`, '#aa66ff');
    if (window._audioSystem && window._audioSystem.playUpgrade) window._audioSystem.playUpgrade();
  }

  // ── Splash display ────────────────────────────────────────────────────────
  _showTitle() {
    this._splashPage = 0;
    this._showSplash(0);
  }

  _showSplash(pageIdx) {
    const page = SPLASH_PAGES[pageIdx];
    const ctx  = {
      worldType:  this.critterSys.worldType,
      difficulty: this.launchConfig.difficulty,
    };

    const titleEl    = document.getElementById('overlay-title');
    const subtitleEl = document.getElementById('overlay-subtitle');
    const bodyEl     = document.getElementById('overlay-body');
    const scoreBreak = document.getElementById('overlay-score-breakdown');
    const initArea   = document.getElementById('overlay-initials-area');
    const lbArea     = document.getElementById('overlay-leaderboard-area');
    const btnEl      = document.getElementById('overlay-btn');
    const navEl      = document.getElementById('splash-nav');
    const dotsEl     = document.getElementById('splash-dots');

    // Reset areas
    if (scoreBreak) scoreBreak.style.display = 'none';
    if (initArea)   initArea.style.display   = 'none';
    if (lbArea)     lbArea.style.display     = 'none';

    if (titleEl) {
      titleEl.textContent = typeof page.title === 'function' ? page.title(ctx) : page.title;
      titleEl.style.color = page.titleColor || '#00eeff';
      titleEl.style.textShadow = `0 0 28px ${page.titleColor || '#00eeff'}`;
    }
    if (subtitleEl) subtitleEl.textContent = typeof page.subtitle === 'function' ? page.subtitle(ctx) : page.subtitle;
    if (bodyEl) bodyEl.innerHTML = typeof page.buildBody === 'function' ? page.buildBody(ctx) : '';
    if (btnEl)  btnEl.textContent = page.btn || 'BEGIN MISSION';

    // Reset button colors
    if (btnEl) {
      btnEl.style.borderColor = '#00eeff';
      btnEl.style.color       = '#00eeff';
    }

    // Nav dots
    if (navEl) navEl.style.display = 'flex';
    if (dotsEl) {
      dotsEl.innerHTML = SPLASH_PAGES.map((_, i) =>
        `<div style="width:${i===pageIdx?'18':'7'}px;height:7px;border-radius:4px;
          background:${i===pageIdx?'#00eeff':'rgba(0,200,255,0.2)'};
          transition:all 0.25s;cursor:pointer;" data-page="${i}"></div>`
      ).join('');
      dotsEl.querySelectorAll('[data-page]').forEach(d => {
        d.addEventListener('click', () => {
          if (this.state === 'title') {
            this._splashPage = parseInt(d.dataset.page);
            this._showSplash(this._splashPage);
          }
        });
      });
    }

    // Hide quit button on splash/title screens
    const qb = document.getElementById('overlay-quit-btn');
    if (qb) qb.style.display = 'none';

    this.overlay.style.display = 'flex';
    this.overlay.style.opacity = '1';
    this.timerEl.style.display  = 'none';
    this.aliveEl.style.display  = 'none';
    this.state = 'title';
  }

  // ── Button handler ────────────────────────────────────────────────────────
  _onOverlayBtn() {
    if (this.state === 'title') {
      this._splashPage = 0;
      this.round = 0;
      this.totalScore = 0;
      this.roundHistory = [];
      this.credits = 0;
      this._totalCreditsEarned = 0;
      this._lastCashOutBonus = 0;
      this._lastUnspentCredits = 0;
      this._lastDisplayedCredits = -1;
      this._lastRoundFailed = false;
      this._lastRoundReason = null;
      // Reset onboarding tip flags for fresh first-time-player session
      this._tipPlaceShown = false;
      this._tipColonyShown = false;
      this._tipShopShown = false;
      // Reset session affinity so prior runs don't carry over
      if (this.critterSys && this.critterSys._sessionPlacements !== undefined) {
        this.critterSys._sessionPlacements = 0;
      }
      this._startNextRound();
    } else if (this.state === 'roundEnd') {
      // If the just-completed round was a failure (extinction or <30% survival)
      // the session is over — go to game-over screen instead of next round.
      if (this._lastRoundFailed) {
        this._triggerGameOver();
      } else {
        this._startNextRound();
      }
    } else if (this.state === 'gameOver') {
      // Return to title (splash page 0)
      this._showTitle();
    }
  }

  // ── Round lifecycle ───────────────────────────────────────────────────────
  _startNextRound() {
    this.round++;
    this.roundDuration = ROUND_DURATIONS[(this.round - 1) % ROUND_DURATIONS.length];
    this.roundTime     = 0;
    this.roundScore    = 0;
    this.state         = 'playing';
    this._displayAlivePct = 1.0;   // smooth bar starts full

    const startCount = Math.min(BASE_CRITTERS[Math.min(this.round - 1, BASE_CRITTERS.length - 1)], 60);
    this.critterSys.startRound(this.round, startCount);

    this.overlay.style.opacity = '0';
    setTimeout(() => { this.overlay.style.display = 'none'; }, 450);

    this.timerEl.style.display = 'flex';
    this.aliveEl.style.display = 'flex';
    document.getElementById('round-label').textContent = `ROUND ${this.round}`;
    const aliveLabel = document.getElementById('alive-label');
    if (aliveLabel) {
      aliveLabel.textContent = `⬡ ${(this.critterSys.worldType.critterName || 'Critters').toUpperCase()} ALIVE`;
    }

    // Hide nav during play
    const navEl = document.getElementById('splash-nav');
    if (navEl) navEl.style.display = 'none';

    this._flashMsg(`◉ ROUND ${this.round} — ${this.roundDuration}s`, '#00eeff');
    if (window._audioSystem) window._audioSystem.playRoundStart(this.round);
  }

  // ── Scoring ───────────────────────────────────────────────────────────────
  // The curve has a forgiving "positive floor" between 30% and 100% survival.
  // Even a poor-but-not-failed round (30-50%) yields a small positive score
  // (~10-60 pts × round mult), so the player isn't punished into negative
  // territory just for having a rough patch. Only outright failed rounds
  // (<30%) produce significant negatives, and those end the session anyway.
  //
  // Colony-survival bonus rewards keeping production facilities intact —
  // +50 pts per surviving colony, regardless of critter %.
  _calcRoundScore(aliveCount, startCount, overpopBonus, colonyBonus = 0) {
    if (startCount === 0) return 0;
    const pct = aliveCount / startCount;
    let base = 0;
    if      (pct >= 1.00) base = 1000;
    else if (pct >= 0.95) base = 700  + (pct - 0.95) / 0.05 * 300;
    else if (pct >= 0.85) base = 350  + (pct - 0.85) / 0.10 * 350;
    else if (pct >= 0.75) base = 200  + (pct - 0.75) / 0.10 * 150;   // was 120
    else if (pct >= 0.60) base = 100  + (pct - 0.60) / 0.15 * 100;   // was 20
    else if (pct >= 0.50) base = 60   + (pct - 0.50) / 0.10 * 40;    // was 5
    else if (pct >= 0.40) base = 30   + (pct - 0.40) / 0.10 * 30;    // new floor
    else if (pct >= 0.30) base = 10   + (pct - 0.30) / 0.10 * 20;    // still positive at bottom of non-failed
    else                  base = (pct - 0.30) * 250;                 // <30% (failed) is negative
    const roundMult      = 1.0 + (this.round - 1) * 0.25;
    const overpopPenalty = overpopBonus * 8;
    return Math.round((base * roundMult) - overpopPenalty + colonyBonus);
  }

  _avgSurvival() {
    if (!this.roundHistory.length) return 0;
    return this.roundHistory.reduce((s, r) => s + r.pct, 0) / this.roundHistory.length;
  }

  // ── Round end screen ──────────────────────────────────────────────────────
  _endRound(reason = 'timeout') {
    this.state = 'roundEnd';
    if (this._creditsHud) this._creditsHud.style.display = 'none';
    const alive   = this.critterSys.getAliveCount();
    const start   = this.critterSys.getTotalCount();
    const overpop = this.critterSys.getOverpopBonus();

    // Colony survival bonus: +50 per surviving colony, tier-weighted so
    // upgraded colonies are worth a little more for keeping intact.
    let coloniesAlive = 0;
    let coloniesAliveTierWeighted = 0;
    if (this.voxelGrid && this.voxelGrid._colonyState) {
      this.voxelGrid._colonyState.forEach(state => {
        coloniesAlive++;
        coloniesAliveTierWeighted += 1 + state.tier * 0.5;
      });
    }
    const colonyBonus = Math.round(coloniesAliveTierWeighted * 50);
    const score   = this._calcRoundScore(alive, start, overpop, colonyBonus);
    const pct     = start > 0 ? Math.round(alive / start * 100) : 0;

    // A round is "failed" if EITHER:
    //   (a) extinction event — every critter died before the timer
    //   (b) catastrophic loss — survival under 30%
    // A failed round ends the session entirely (game over), not just the round.
    const isExtinction = reason === 'extinction' || alive === 0;
    const isFailed     = isExtinction || pct < 30;
    this._lastRoundFailed = isFailed;
    this._lastRoundReason = reason;

    this.totalScore += Math.max(score, -500);
    this.roundHistory.push({ round: this.round, alive, start, score, pct,
      failed: isFailed, extinction: isExtinction,
      coloniesAlive, colonyBonus });

    if (window._audioSystem) window._audioSystem.playRoundEnd(pct);

    const grade      = isExtinction ? '☠ EXTINCTION' :
                       pct < 30     ? '💀 FAILED'    :
                       pct >= 95    ? '🌟 PERFECT'   :
                       pct >= 85    ? '✨ GREAT'     :
                       pct >= 70    ? '👍 GOOD'      :
                       pct >= 50    ? '⚠ POOR'      : '💀 FAILED';
    const scoreColor = isFailed     ? '#ff4444' :
                       score > 0    ? '#00ff99' : '#ff4444';
    const cn         = this.critterSys.worldType.critterName || 'Critters';

    // History table
    const histRows = this.roundHistory.map(h => {
      const hGrade = h.pct >= 95 ? '🌟' : h.pct >= 85 ? '✨' : h.pct >= 70 ? '👍' : h.pct >= 50 ? '⚠' : '💀';
      const hCol   = h.score > 0 ? '#00ff99' : '#ff4444';
      return `<div style="display:grid;grid-template-columns:60px 80px 1fr 80px;gap:4px;
        font-size:9px;color:#6688aa;padding:2px 0;border-bottom:1px solid rgba(0,100,150,0.1);">
        <span style="color:#aa77ff">R${h.round}</span>
        <span>${hGrade} ${h.pct}%</span>
        <span style="color:#445566">${h.alive}/${h.start} ${cn}</span>
        <span style="color:${hCol};text-align:right">${h.score >= 0 ? '+' : ''}${h.score}</span>
      </div>`;
    }).join('');

    const breakdown = `
      ${isExtinction ? `
        <div style="background:rgba(80,0,20,0.55);border:1px solid rgba(255,80,80,0.55);
          border-radius:8px;padding:10px 14px;margin-bottom:10px;
          color:#ff8888;font-size:11px;letter-spacing:0.14em;font-weight:700;
          text-shadow:0 0 10px #ff4444;">
          ☠ EXTINCTION EVENT — ALL ${cn.toUpperCase()} LOST<br>
          <span style="color:#cc6666;font-size:9px;font-weight:400;letter-spacing:0.08em;
            display:block;margin-top:4px;text-shadow:none;">
            Session terminated. Unspent credits will cash out on the next screen.
          </span>
        </div>` : isFailed ? `
        <div style="background:rgba(60,0,10,0.45);border:1px solid rgba(255,60,60,0.4);
          border-radius:8px;padding:8px 14px;margin-bottom:10px;
          color:#ff7777;font-size:10px;letter-spacing:0.12em;">
          💀 CATASTROPHIC LOSS — UNDER 30% SURVIVED<br>
          <span style="color:#cc6666;font-size:9px;font-weight:400;letter-spacing:0.06em;
            display:block;margin-top:4px;">
            Session terminated. The colony cannot rebuild from below ${30}% — your remaining
            credits will cash out at <b style="color:#ffcc44;">2 pts each</b> on the next screen.
          </span>
        </div>` : ''}
      <div style="color:#00eeff;font-size:13px;font-weight:700;margin-bottom:8px;letter-spacing:0.1em">
        ROUND ${this.round} ${isFailed ? 'FAILED — SESSION ENDS' : 'COMPLETE'}
      </div>
      <div style="color:#aaddff;font-size:11px;margin-bottom:4px">
        ${cn} Survived: <b style="color:#00ffcc">${alive}</b> / ${start} &nbsp;·&nbsp; ${grade}
      </div>
      <div style="color:#aaddff;font-size:11px;margin-bottom:4px">
        Survival: <b style="color:#ffcc00">${pct}%</b>
        &nbsp;·&nbsp; Avg across rounds: <b style="color:#aaffcc">${Math.round(this._avgSurvival())}%</b>
      </div>
      ${coloniesAlive > 0 ? `<div style="color:#88ddff;font-size:9px;margin-bottom:4px">
        Colony bonus: +${colonyBonus} pts (${coloniesAlive} surviving)</div>` : ''}
      ${overpop > 0 ? `<div style="color:#ff8800;font-size:9px;margin-bottom:4px">Overpop penalty: −${overpop*8} pts</div>` : ''}
      <div style="font-size:22px;font-weight:700;color:${scoreColor};
        text-shadow:0 0 16px ${scoreColor};margin:8px 0;letter-spacing:0.1em">
        ${score >= 0 ? '+' : ''}${score} PTS
      </div>
      <div style="color:#888;font-size:10px;margin-bottom:12px">Total: <b style="color:#aaccff">${this.totalScore.toLocaleString()}</b> pts</div>
      ${this.roundHistory.length > 1 ? `
        <div style="border-top:1px solid rgba(0,100,150,0.2);padding-top:8px;text-align:left;">
          <div style="color:#334455;font-size:8px;letter-spacing:0.1em;margin-bottom:4px">ROUND HISTORY</div>
          ${histRows}
        </div>` : ''}
    `;

    const titleEl    = document.getElementById('overlay-title');
    const subtitleEl = document.getElementById('overlay-subtitle');
    const bodyEl     = document.getElementById('overlay-body');
    const scoreBreak = document.getElementById('overlay-score-breakdown');
    const initArea   = document.getElementById('overlay-initials-area');
    const lbArea     = document.getElementById('overlay-leaderboard-area');
    const navEl      = document.getElementById('splash-nav');
    const btnEl      = document.getElementById('overlay-btn');

    if (titleEl)    { titleEl.textContent = grade; titleEl.style.color = scoreColor; titleEl.style.textShadow = `0 0 28px ${scoreColor}`; }
    if (subtitleEl) {
      subtitleEl.textContent = isFailed
        ? `Session ended · ${this.totalScore.toLocaleString()} total pts`
        : `${pct}% survived · ${this.totalScore.toLocaleString()} total pts`;
      subtitleEl.style.color = isFailed ? '#ff8888' : '#aa77ff';
    }
    if (bodyEl)     bodyEl.innerHTML = '';
    if (initArea)   initArea.style.display = 'none';
    if (lbArea)     lbArea.style.display   = 'none';
    if (navEl)      navEl.style.display    = 'none';

    if (scoreBreak) { scoreBreak.style.display = 'block'; scoreBreak.innerHTML = breakdown; }
    if (btnEl) {
      if (isFailed) {
        // Round failed → button advances directly to game-over (which then
        // handles high-score entry + leaderboard reveal).
        btnEl.textContent   = isExtinction ? '☠ SESSION OVER' : '💀 SESSION OVER';
        btnEl.style.borderColor = '#ff4444';
        btnEl.style.color       = '#ff4444';
        btnEl.style.boxShadow   = '0 0 22px rgba(255,80,80,0.45)';
      } else {
        btnEl.textContent   = `ROUND ${this.round + 1} →`;
        btnEl.style.borderColor = score > 0 ? '#00ffcc' : '#ff4444';
        btnEl.style.color       = score > 0 ? '#00ffcc' : '#ff4444';
        btnEl.style.boxShadow   = '';
      }
      btnEl.style.opacity     = '1';
      btnEl.style.pointerEvents = 'all';
    }

    // Add/update quit button
    this._ensureQuitBtn();

    this.overlay.style.display = 'flex';
    setTimeout(() => { this.overlay.style.opacity = '1'; }, 50);
    this.timerEl.style.display = 'none';
    this.aliveEl.style.display = 'none';
  }

  _ensureQuitBtn() {
    let quitBtn = document.getElementById('overlay-quit-btn');
    if (!quitBtn) {
      quitBtn = document.createElement('button');
      quitBtn.id = 'overlay-quit-btn';
      quitBtn.style.cssText = `
        background:rgba(40,0,0,0.7);border:1px solid rgba(255,60,60,0.35);border-radius:8px;
        padding:8px 18px;color:#ff4444;font-family:'Orbitron',sans-serif;
        font-size:9px;letter-spacing:0.12em;cursor:pointer;
        text-shadow:0 0 6px #ff4444;transition:all 0.15s;
        margin-left:8px;
      `;
      quitBtn.textContent = '⏹ END SESSION';
      quitBtn.addEventListener('mouseenter', () => {
        quitBtn.style.background   = 'rgba(80,0,0,0.9)';
        quitBtn.style.borderColor  = 'rgba(255,80,80,0.7)';
      });
      quitBtn.addEventListener('mouseleave', () => {
        quitBtn.style.background   = 'rgba(40,0,0,0.7)';
        quitBtn.style.borderColor  = 'rgba(255,60,60,0.35)';
      });
      quitBtn.addEventListener('click', () => this._triggerGameOver());
      // Insert after the main button
      const btnRow = document.getElementById('overlay-btn').parentNode;
      btnRow.appendChild(quitBtn);
    }
    quitBtn.style.display = 'inline-block';
  }

  // ── Game over — session summary, high score entry, leaderboard ───────────
  async _triggerGameOver() {
    this.state = 'gameOver';
    this.critterSys.paused = true;
    if (this._creditsHud) this._creditsHud.style.display = 'none';

    // ── Cash out unspent credits ─────────────────────────────────────────
    // Each remaining credit converts to 2 points of score. This means
    // saving up for a fortified colony AND splurging at the end both
    // contribute to the score — there's no penalty for either strategy.
    // The conversion rate is calibrated so 500 unspent credits ≈ a
    // PERFECT round bonus (1000 pts).
    const CREDITS_TO_SCORE_RATE = 2;
    const unspentCredits = Math.floor(this.credits);
    const cashOutBonus = unspentCredits * CREDITS_TO_SCORE_RATE;
    if (cashOutBonus > 0) {
      this.totalScore += cashOutBonus;
    }
    this._lastCashOutBonus = cashOutBonus;
    this._lastUnspentCredits = unspentCredits;

    const wt          = this.critterSys.worldType;
    const diffLabels  = ['','EASY','NORMAL','HARD','BRUTAL'];
    const diffColors  = ['','#44ff88','#00eeff','#ff8800','#ff2244'];
    const diffLabel   = diffLabels[this.launchConfig.difficulty || 2];
    const diffColor   = diffColors[this.launchConfig.difficulty || 2];
    const avgPct      = Math.round(this._avgSurvival());
    const totalScore  = this.totalScore;
    const rounds      = this.round;

    const titleEl    = document.getElementById('overlay-title');
    const subtitleEl = document.getElementById('overlay-subtitle');
    const bodyEl     = document.getElementById('overlay-body');
    const scoreBreak = document.getElementById('overlay-score-breakdown');
    const initArea   = document.getElementById('overlay-initials-area');
    const lbArea     = document.getElementById('overlay-leaderboard-area');
    const navEl      = document.getElementById('splash-nav');
    const btnEl      = document.getElementById('overlay-btn');

    if (navEl)      navEl.style.display    = 'none';
    if (bodyEl)     bodyEl.innerHTML       = '';
    if (scoreBreak) scoreBreak.style.display = 'none';
    if (lbArea)     lbArea.style.display   = 'none';

    // Hide quit button on game over screen
    const qb = document.getElementById('overlay-quit-btn');
    if (qb) qb.style.display = 'none';

    // Session summary
    const histRows = this.roundHistory.map(h => {
      const hGrade = h.pct >= 95 ? '🌟' : h.pct >= 85 ? '✨' : h.pct >= 70 ? '👍' : h.pct >= 50 ? '⚠' : '💀';
      const hCol = h.score > 0 ? '#00ff99' : '#ff4444';
      return `<div style="display:grid;grid-template-columns:56px 72px 1fr 76px;gap:4px;
        font-size:9px;color:#6688aa;padding:3px 0;border-bottom:1px solid rgba(0,100,150,0.1);">
        <span style="color:#aa77ff">Round ${h.round}</span>
        <span>${hGrade} ${h.pct}%</span>
        <span style="color:#445566">${h.alive}/${h.start}</span>
        <span style="color:${hCol};text-align:right">${h.score >= 0 ? '+' : ''}${h.score}</span>
      </div>`;
    }).join('');

    if (titleEl)    { titleEl.textContent = '⬡ SESSION COMPLETE'; titleEl.style.color = '#00eeff'; titleEl.style.textShadow = '0 0 28px #00eeff'; }
    if (subtitleEl) subtitleEl.textContent = `${rounds} ROUND${rounds !== 1 ? 'S' : ''} · ${totalScore.toLocaleString()} PTS · ${avgPct}% AVG SURVIVAL`;

    if (scoreBreak) {
      scoreBreak.style.display = 'block';
      const totalEarned = Math.floor(this._totalCreditsEarned || 0);
      const totalColoniesDestroyed = (this.voxelGrid && this.voxelGrid._totalDestroyed) || 0;
      const cashOutRow = (this._lastCashOutBonus > 0) ? `
        <div style="background:rgba(80,40,140,0.25);border:1px solid rgba(170,100,255,0.35);
          border-radius:8px;padding:8px 14px;margin:10px auto;max-width:420px;
          font-size:11px;color:#cc99ff;text-align:left;">
          <span style="color:#ffcc44;font-weight:700;">💰 CREDITS CASHED OUT</span>
          &nbsp;·&nbsp; ${this._lastUnspentCredits.toLocaleString()} unspent
          → <span style="color:#00ff99;font-weight:700;">+${this._lastCashOutBonus.toLocaleString()} pts</span>
          <div style="color:#8888aa;font-size:9px;margin-top:2px;">
            (2 pts per unspent credit · total earned this run: ${totalEarned.toLocaleString()})
          </div>
        </div>
      ` : '';
      const destroyedRow = totalColoniesDestroyed > 0 ? `
        <div style="background:rgba(80,20,0,0.25);border:1px solid rgba(255,100,50,0.35);
          border-radius:8px;padding:6px 14px;margin:6px auto;max-width:420px;
          font-size:10px;color:#ff9966;text-align:left;">
          🏛💥 <b>${totalColoniesDestroyed}</b> colon${totalColoniesDestroyed === 1 ? 'y' : 'ies'}
          destroyed this run by extreme environmental damage
        </div>
      ` : '';
      scoreBreak.innerHTML = `
        <div style="display:flex;gap:20px;justify-content:center;margin-bottom:12px;flex-wrap:wrap;">
          <div style="text-align:center;">
            <div style="color:#ffcc00;font-size:26px;font-weight:700;letter-spacing:0.1em;
              text-shadow:0 0 18px #ffcc00">${totalScore.toLocaleString()}</div>
            <div style="color:#556677;font-size:9px;letter-spacing:0.1em;">TOTAL SCORE</div>
          </div>
          <div style="text-align:center;">
            <div style="color:#00ffcc;font-size:26px;font-weight:700;">${avgPct}%</div>
            <div style="color:#556677;font-size:9px;letter-spacing:0.1em;">AVG SURVIVAL</div>
          </div>
          <div style="text-align:center;">
            <div style="color:#aa77ff;font-size:26px;font-weight:700;">${rounds}</div>
            <div style="color:#556677;font-size:9px;letter-spacing:0.1em;">ROUNDS</div>
          </div>
          <div style="text-align:center;">
            <div style="color:#ffcc44;font-size:26px;font-weight:700;">${totalEarned.toLocaleString()}</div>
            <div style="color:#556677;font-size:9px;letter-spacing:0.1em;">💰 EARNED</div>
          </div>
          <div style="text-align:center;">
            <div style="color:${diffColor};font-size:18px;font-weight:700;">${diffLabel}</div>
            <div style="color:#556677;font-size:9px;letter-spacing:0.1em;">${wt.emoji} ${wt.name}</div>
          </div>
        </div>
        ${cashOutRow}
        ${destroyedRow}
        ${this.roundHistory.length > 0 ? `
          <div style="border-top:1px solid rgba(0,100,150,0.2);padding-top:8px;text-align:left;max-height:120px;overflow-y:auto;">
            <div style="color:#334455;font-size:8px;letter-spacing:0.1em;margin-bottom:4px;">ROUND HISTORY</div>
            ${histRows}
          </div>` : ''}
      `;
    }

    this.overlay.style.display = 'flex';
    setTimeout(() => { this.overlay.style.opacity = '1'; }, 50);
    this.timerEl.style.display = 'none';
    this.aliveEl.style.display = 'none';

    // ── Initials entry if it's a high score ──────────────────────────────
    const isHS = highScores.isHighScore(totalScore);

    if (isHS && initArea) {
      this.state = 'initials';
      initArea.style.display = 'block';
      if (btnEl) { btnEl.style.opacity = '0.3'; btnEl.style.pointerEvents = 'none'; btnEl.textContent = '— ENTER INITIALS FIRST —'; }

      try {
        const initials = await promptInitials(initArea, totalScore, wt.name, this.launchConfig.difficulty || 2);
        // Tally surviving colonies for the leaderboard
        const coloniesAlive = this.voxelGrid && this.voxelGrid._colonyState
          ? this.voxelGrid._colonyState.size : 0;
        const totalEarned = Math.floor(this._totalCreditsEarned || 0);
        const rank = highScores.submit(initials, totalScore, avgPct, rounds, wt.name, diffLabel, coloniesAlive, totalEarned);
        initArea.style.display = 'none';
        this.state = 'gameOver';

        // Show leaderboard with new entry highlighted
        if (lbArea) {
          lbArea.style.display = 'block';
          lbArea.innerHTML = `
            <div style="color:#ffcc00;font-size:10px;font-weight:700;letter-spacing:0.12em;
              margin-bottom:8px;text-shadow:0 0 10px #ffcc00;">
              🏆 RANK #${rank} — HALL OF FAME
            </div>
            ${buildLeaderboardHTML(highScores.getAll(), initials, totalScore)}
          `;
        }
      } catch(e) {
        this.state = 'gameOver';
      }
    } else if (lbArea && highScores.getAll().length > 0) {
      // Not a high score — still show the board
      lbArea.style.display = 'block';
      lbArea.innerHTML = `
        <div style="color:#445566;font-size:9px;letter-spacing:0.1em;margin-bottom:8px;">HALL OF FAME</div>
        ${buildLeaderboardHTML(highScores.getAll())}
      `;
    }

    if (btnEl) {
      btnEl.textContent         = '↩ BACK TO TITLE';
      btnEl.style.borderColor   = '#00eeff';
      btnEl.style.color         = '#00eeff';
      btnEl.style.opacity       = '1';
      btnEl.style.pointerEvents = 'all';
    }
  }

  // ── Update ────────────────────────────────────────────────────────────────
  update(dt, time) {
    if (this.state !== 'playing') return;

    this.roundTime += dt;
    const remaining = Math.max(0, this.roundDuration - this.roundTime);

    // ── Credits: each alive colony earns ~2 credits/sec (tier-scaled),
    // funneled to roundManager's wallet for the shop ────────────────────
    if (this.voxelGrid) {
      const colonies = this.voxelGrid._colonyState;
      let perSec = 0;
      colonies.forEach((state) => {
        const tier = state.tier || 0;
        // Higher tiers produce slightly more (the upgrade pays for itself
        // over time if your colony survives)
        perSec += 2.0 + tier * 0.6;
      });
      this.credits += perSec * dt;
      // Cumulative credits earned (never decreases) — separate from
      // this.credits which is the current spendable balance.
      this._totalCreditsEarned = (this._totalCreditsEarned || 0) + perSec * dt;
      // Push HUD update — only when integer changes to avoid DOM thrash
      const intCredits = Math.floor(this.credits);
      if (intCredits !== this._lastDisplayedCredits) {
        this._lastDisplayedCredits = intCredits;
        const dispEl = document.getElementById('credits-display');
        if (dispEl) dispEl.textContent = `💰 ${intCredits}`;
      }
      // Show HUD if any colony exists, hide if none
      if (this._creditsHud) {
        this._creditsHud.style.display = colonies.size > 0 ? 'flex' : 'none';
      }
    }

    const timerFill = document.getElementById('timer-bar-fill');
    const timerText = document.getElementById('timer-text');
    if (timerFill) timerFill.style.width = `${(remaining / this.roundDuration) * 100}%`;
    if (timerText) {
      timerText.textContent = Math.ceil(remaining);
      timerText.style.color = remaining < 10 ? `hsl(${(time*5%1)*30},100%,65%)` : '#fff';
    }

    const alive    = this.critterSys.getAliveCount();
    const start    = this.critterSys.getTotalCount();
    const alivePct = start > 0 ? alive / start : 1;

    // Smooth the displayed value so a sudden death wave doesn't slam the
    // bar to zero in a single frame. Asymmetric lerp: bar can DROP slowly
    // (the user asked for slower tick-down), but it RISES quickly to reflect
    // newborn babies or recoveries.
    if (this._displayAlivePct === undefined) this._displayAlivePct = alivePct;
    const dropRate = 0.55;      // per second — slower visual decay
    const riseRate = 4.0;       // per second — snap up quickly
    const delta = alivePct - this._displayAlivePct;
    if (delta < 0) {
      this._displayAlivePct = Math.max(alivePct,
        this._displayAlivePct + delta * Math.min(1, dropRate * dt));
    } else {
      this._displayAlivePct = Math.min(alivePct,
        this._displayAlivePct + delta * Math.min(1, riseRate * dt));
    }

    const aliveFill = document.getElementById('alive-bar-fill');
    const aliveText = document.getElementById('alive-text');
    if (aliveFill) {
      aliveFill.style.width = `${this._displayAlivePct * 100}%`;
      const r = Math.round(255 * (1 - this._displayAlivePct));
      const g = Math.round(255 * this._displayAlivePct);
      aliveFill.style.background = `linear-gradient(90deg, rgb(${r},${g},80), rgb(0,255,180))`;
    }
    // The text still shows the TRUE count — only the bar smooths visually.
    if (aliveText) aliveText.textContent = `${alive} / ${start}`;

    // 10s warning
    if (Math.ceil(remaining) === 10 && Math.ceil(remaining) !== this._lastWarnSec) {
      this._lastWarnSec = Math.ceil(remaining);
      this._flashMsg('⏱ 10 SECONDS LEFT!', '#ff8800');
      if (window._audioSystem) window._audioSystem.playWarning();
    }

    // ── First-round onboarding nudges ───────────────────────────────────
    // Only on round 1 of a fresh session. Friendly hints if the player
    // hasn't engaged after several seconds. Each tip fires at most once.
    if (this.round === 1) {
      const hasPlacements = this.critterSys && this.critterSys._sessionPlacements > 0;
      const hasColony = this.voxelGrid && this.voxelGrid._colonyState && this.voxelGrid._colonyState.size > 0;
      // After 8s with no placements: nudge them to click
      if (!hasPlacements && this.roundTime > 8 && !this._tipPlaceShown) {
        this._tipPlaceShown = true;
        this._flashMsg('💡 Tip: Click the surface to place channels — they guide critters away from danger', '#88ddff');
      }
      // After 25s with placements but no colony: nudge them to plant one
      if (hasPlacements && !hasColony && this.roundTime > 25 && !this._tipColonyShown) {
        this._tipColonyShown = true;
        this._flashMsg('💡 Tip: Press 6 then click to plant a colony — they earn credits & shelter critters', '#00ffcc');
      }
      // After 45s with a colony: nudge them about the shop
      if (hasColony && this.roundTime > 45 && !this._tipShopShown) {
        this._tipShopShown = true;
        this._flashMsg('💡 Tip: Open 🏪 SHOP (top right) to spend credits on upgrades', '#ffcc44');
      }
    }

    // EXTINCTION EVENT — all critters dead before timer ends. Round ends
    // immediately with the most catastrophic possible verdict, and the
    // session does not continue past this point.
    if (start > 0 && alive <= 0 && this.state === 'playing') {
      this._endRound('extinction');
      return;
    }

    if (remaining <= 0) this._endRound('timeout');
  }

  _flashMsg(msg, color = '#00eeff') {
    const el = document.getElementById('msg-text');
    if (el) {
      el.textContent = msg;
      el.style.color   = color;
      el.style.opacity = '1';
      clearTimeout(this._flashTimer);
      this._flashTimer = setTimeout(() => { if(el) el.style.opacity = '0'; }, 2500);
    }
  }

  // ── Public accessors ──────────────────────────────────────────────────────
  isPlaying()     { return this.state === 'playing'; }
  getRound()      { return this.round; }
  getTotalScore() { return this.totalScore; }

  // Call this to end a session early (e.g. from a "quit" button)
  endSession() { this._triggerGameOver(); }
}
