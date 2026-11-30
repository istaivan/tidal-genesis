// ========================
// TIDAL GENESIS — Persistent Title Screen
// Shown ONCE on first load, before the lobby. Cycles through 4 pages
// (title, controls, scoring, hall of fame) via X / arrow buttons.
// Resolves its show() Promise when the user clicks BEGIN MISSION,
// at which point the lobby (mission parameters) takes over.
// ========================

import { highScores, buildLeaderboardHTML } from './highScoreSystem.js';
import { GAME_VERSION } from './version.js';

// ─── Small HTML helpers (shared style language with roundManager splash) ─────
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

// ─── Page definitions (title / controls / scoring / leaderboard) ─────────────
const PAGES = [
  {
    id: 'title',
    title: '⬡ TIDAL GENESIS ⬡',
    titleColor: '#00eeff',
    subtitle: 'GUIDE YOUR CRITTERS. SURVIVE THE TIDES.',
    buildBody: () => `
      <div style="max-width:620px;margin:0 auto;line-height:2;">
        <span style="color:#00ffcc;font-style:italic;display:block;margin-bottom:14px;font-size:1.05em;">
          On exotic alien worlds, tides sweep deadly heat and cold across the surface.
          Your job: guide the native life forms to safety using channels, dams, and gates.
        </span>
        <span style="color:#ffcc00">⬡ Survive timed rounds</span> as moon orbits shift the safe zone.<br>
        <span style="color:#00ffcc">Drag the planet</span> to look around. Click to place tools on the surface.<br>
        <span style="color:#ff8800">⚠ Higher tidal power produces richer food → more critters → more chaos to manage.</span><br>
        <br>
        <span style="color:#aa88ff">Scoring rewards near-perfect runs — save 95%+ for massive multipliers.</span>
      </div>
      <div style="margin-top:18px;color:#445566;font-size:9px;letter-spacing:0.1em;">
        PRESS <span style="color:#00eeff">X</span> OR <span style="color:#00eeff">▶</span> FOR CONTROLS
      </div>
    `,
  },
  {
    id: 'controls',
    title: '🎮 CONTROLS',
    titleColor: '#aa77ff',
    subtitle: 'KEYBOARD · MOUSE · TOUCH',
    buildBody: () => `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px 28px;text-align:left;max-width:520px;margin:0 auto;">
        <div>
          <div style="color:#00eeff;font-size:9px;font-weight:700;letter-spacing:0.12em;margin-bottom:8px;border-bottom:1px solid rgba(0,200,255,0.2);padding-bottom:4px;">CAMERA</div>
          ${kbRow('Left-drag', 'Orbit planet (primary)')}
          ${kbRow('Right-drag', 'Orbit planet (alt)')}
          ${kbRow('Scroll / Pinch', 'Zoom in / out')}
          ${kbRow('Q / E', 'Orbit left / right')}
          ${kbRow('W / S', 'Orbit up / down')}
          ${kbRow('A / D', 'Orbit left / right')}
        </div>
        <div>
          <div style="color:#00eeff;font-size:9px;font-weight:700;letter-spacing:0.12em;margin-bottom:8px;border-bottom:1px solid rgba(0,200,255,0.2);padding-bottom:4px;">TOOLS</div>
          ${kbRow('Click / Tap', 'Place selected tool')}
          ${kbRow('1', '🌊 Channel — guide flow')}
          ${kbRow('2', '🧱 Dam — block tides')}
          ${kbRow('3', '⚙️ Pump — force flow')}
          ${kbRow('4', '🔀 Gate — toggleable barrier')}
          ${kbRow('5', '❌ Remove — erase voxel')}
          ${kbRow('6', '🦎 Colony — plant outpost')}
        </div>
        <div>
          <div style="color:#ffcc00;font-size:9px;font-weight:700;letter-spacing:0.12em;margin-bottom:8px;border-bottom:1px solid rgba(255,200,0,0.2);padding-bottom:4px;">POWER</div>
          ${kbRow('+  /  −', 'Raise / lower tidal power')}
          ${kbRow('Touch ＋／－', 'Mobile power buttons (right side)')}
          <div style="color:#ff8800;font-size:8px;margin-top:6px;line-height:1.6;">
            ⚠ Higher power = more critters from food.<br>Hard to save all of them — choose wisely.
          </div>
        </div>
        <div>
          <div style="color:#aa77ff;font-size:9px;font-weight:700;letter-spacing:0.12em;margin-bottom:8px;border-bottom:1px solid rgba(170,100,255,0.2);padding-bottom:4px;">SYSTEM</div>
          ${kbRow('M', 'Toggle audio mute')}
          ${kbRow('X', 'Cycle pages')}
          ${kbRow('Enter', 'Confirm / advance')}
        </div>
      </div>
      <div style="margin-top:18px;color:#445566;font-size:9px;letter-spacing:0.1em;">
        PRESS <span style="color:#00eeff">X</span> OR <span style="color:#00eeff">▶</span> FOR SCORING GUIDE
      </div>
    `,
  },
  {
    id: 'scoring',
    title: '📊 SCORING GUIDE',
    titleColor: '#ffcc00',
    subtitle: 'THE MORE YOU SAVE, THE RICHER THE REWARD',
    buildBody: () => `
      <div style="max-width:520px;margin:0 auto;text-align:left;">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px 24px;margin-bottom:16px;">
          ${scoreRow('🌟 PERFECT','100% survived','1000 × round mult','#ffcc00')}
          ${scoreRow('✨ GREAT','95–100%','700–1000 × mult','#00ffcc')}
          ${scoreRow('👍 GOOD','85–95%','350–700 × mult','#00aaff')}
          ${scoreRow('💪 STEADY','60–85%','100–350 × mult','#88aaff')}
          ${scoreRow('⚠ ROUGH','30–60%','+10 to +100 × mult','#ffaa44')}
          ${scoreRow('💀 FAILED','< 30%','SESSION OVER','#ff4444')}
        </div>
        <div style="background:rgba(0,80,40,0.35);border:1px solid rgba(0,220,140,0.3);border-radius:8px;padding:10px 14px;margin-bottom:12px;font-size:10px;line-height:1.7;color:#aaddcc;">
          <span style="color:#44ddaa;font-weight:700;">Generous Scoring</span> — even rough rounds (30–60%
          survival) pay <em>small but positive</em> points. You're only deeply
          penalized for outright failure. Don't be afraid to take risks.
        </div>
        <div style="background:rgba(60,0,10,0.45);border:1px solid rgba(255,80,80,0.4);border-radius:8px;padding:10px 14px;margin-bottom:12px;font-size:10px;line-height:1.7;color:#ff9999;">
          <span style="color:#ff4444;font-weight:700;">⚠ Failed Round Rules</span> — a round ends the entire
          session if all critters die (extinction) OR fewer than 30% survive.
          <span style="color:#ff7777;font-size:9px;">Even on EASY, idle play wipes the colony — engage your tools.</span>
        </div>
        <div style="background:rgba(80,40,140,0.30);border:1px solid rgba(170,100,255,0.35);border-radius:8px;padding:10px 14px;margin-bottom:12px;font-size:10px;line-height:1.7;color:#ccaaff;">
          <span style="color:#cc99ff;font-weight:700;">💰 Colony Economy</span> —
          colonies are hatcheries that earn <b style="color:#ffcc44;">credits per second</b>
          while alive. Spend at the mid-round 🏪 SHOP to upgrade them: SHIELDED
          (50 cr) shrugs off scorch/freeze, FORTIFIED (150 cr) lets you place
          colonies in hostile terrain. Each surviving colony at round end adds
          <b style="color:#88ddff;">+50 pts × tier</b> to your score. ⚠ Place colonies in extreme
          zones at your peril — they CAN be destroyed.
        </div>
        <div style="background:rgba(40,80,160,0.30);border:1px solid rgba(100,200,255,0.35);border-radius:8px;padding:10px 14px;margin-bottom:12px;font-size:10px;line-height:1.7;color:#aaccee;">
          <span style="color:#66ddff;font-weight:700;">🌊 Flow Networks</span> —
          connected channels, gates &amp; pumps form a single network. Upgrade
          it at the shop: <b style="color:#ffcc44;">IMPROVED</b> (30 cr × cells)
          makes critters slurp harder into channels and ride them faster;
          <b style="color:#ff66ff;">PREMIUM</b> (90 cr × cells) makes them
          irresistibly drawn in. <b style="color:#ffaaff;">GATES</b> kick
          critters with a velocity impulse downstream (tier scales the kick).
          <b style="color:#ffaaff;">PUMPS</b> bounce critters straight toward
          the nearest colony for safety.
        </div>
        <div style="background:rgba(0,20,50,0.7);border:1px solid rgba(0,200,255,0.2);border-radius:8px;padding:10px 14px;margin-bottom:12px;font-size:10px;line-height:1.8;color:#88aacc;">
          <span style="color:#aa77ff;font-weight:700;">Round Multiplier</span> rises each round:
          R1 ×1.0 · R2 ×1.25 · R5 ×2.0.
          <span style="color:#ff8800;font-weight:700;">Babies count toward survival %</span> — a
          boom helps only if you keep them alive.
        </div>
        <div style="background:rgba(255,200,0,0.06);border:1px solid rgba(255,200,0,0.2);border-radius:8px;padding:10px 14px;font-size:10px;line-height:1.8;color:#ccaa44;">
          <span style="color:#ffcc00;font-weight:700;">Hall of Fame</span> records your top 20 runs.
          Tracks initials, points, average %, world, difficulty, farthest
          round, and colonies survived.
        </div>
      </div>
      <div style="margin-top:18px;color:#445566;font-size:9px;letter-spacing:0.1em;">
        PRESS <span style="color:#00eeff">X</span> OR <span style="color:#00eeff">▶</span> FOR HALL OF FAME
      </div>
    `,
  },
  {
    id: 'leaderboard',
    title: '🏆 HALL OF FAME',
    titleColor: '#ffcc00',
    subtitle: 'TOP 20 TIDE COMMANDERS',
    buildBody: () => {
      const scores = highScores.getAll();
      return `
        <div style="max-width:620px;width:100%;max-height:54vh;overflow-y:auto;
          padding:0 4px;margin:0 auto 6px;">
          ${buildLeaderboardHTML(scores)}
        </div>
        <div style="color:#445566;font-size:9px;letter-spacing:0.1em;margin-top:4px;">
          PRESS <span style="color:#00eeff">X</span> OR <span style="color:#00eeff">▶</span> TO RETURN TO TITLE
        </div>
      `;
    },
  },
];

// ─── Animated copyright cascade ──────────────────────────────────────────────
// Per-letter bobbing wave + color hue rotation. Spans are wrapped one per
// character with staggered animation-delay so the wave appears to ripple
// left-to-right across the line. Keyframes injected once into <head>.
const COPYRIGHT_TEXT = '\u00A9 2026 Douglas P. Stoothoff';

function buildCopyrightHTML() {
  // Each char gets its own span with staggered delay. Spaces preserved with
  // \u00A0 so the wave doesn't collapse them. Total cycle = 2.4s.
  const chars = COPYRIGHT_TEXT.split('');
  const stagger = 0.08; // seconds between adjacent letters
  const spans = chars.map((c, i) => {
    const display = c === ' ' ? '\u00A0' : c;
    const delay = (i * stagger).toFixed(2);
    return `<span class="tg-copyright-letter" style="animation-delay:${delay}s;">${display}</span>`;
  }).join('');
  return `<div class="tg-copyright-line" aria-label="${COPYRIGHT_TEXT}">${spans}</div>`;
}

function injectCopyrightKeyframes() {
  if (document.getElementById('tg-copyright-style')) return;
  const s = document.createElement('style');
  s.id = 'tg-copyright-style';
  s.textContent = `
    .tg-copyright-line {
      font-family: 'Orbitron', sans-serif;
      font-size: clamp(9px, 1.2vw, 12px);
      letter-spacing: 0.18em;
      margin: 4px 0 18px;
      text-align: center;
      user-select: none;
      pointer-events: none;
    }
    .tg-copyright-letter {
      display: inline-block;
      animation: tg-copyright-wave 2.4s ease-in-out infinite,
                 tg-copyright-hue   6s linear        infinite;
      will-change: transform, color, text-shadow;
    }
    @keyframes tg-copyright-wave {
      0%, 100% { transform: translateY(0); }
      50%      { transform: translateY(-5px); }
    }
    @keyframes tg-copyright-hue {
      0%   { color: #00eeff; text-shadow: 0 0 8px #00eeff; }
      20%  { color: #aa77ff; text-shadow: 0 0 8px #aa77ff; }
      40%  { color: #ff44aa; text-shadow: 0 0 8px #ff44aa; }
      60%  { color: #ffcc00; text-shadow: 0 0 8px #ffcc00; }
      80%  { color: #44ffcc; text-shadow: 0 0 8px #44ffcc; }
      100% { color: #00eeff; text-shadow: 0 0 8px #00eeff; }
    }
  `;
  document.head.appendChild(s);
}

// ─── TitleScreen class ───────────────────────────────────────────────────────
export class TitleScreen {
  constructor() {
    this._pageIdx = 0;
    this._overlay = null;
    this._keyHandler = null;
    this._resolve = null;
  }

  show() {
    injectCopyrightKeyframes();
    this._build();
    return new Promise((resolve) => {
      this._resolve = resolve;
    });
  }

  _build() {
    const overlay = document.createElement('div');
    overlay.id = 'tg-title-overlay';
    overlay.style.cssText = `
      position:fixed; top:0; left:0; width:100%; height:100%;
      display:flex; flex-direction:column; align-items:center; justify-content:center;
      pointer-events:all; z-index:300;
      background: radial-gradient(ellipse at center, #001833 0%, #000010 65%, #000005 100%);
      font-family:'Orbitron',sans-serif;
      overflow-y:auto; padding:24px 12px;
      transition:opacity 0.45s ease;
      opacity:0;
    `;
    overlay.innerHTML = `
      <div id="tg-title-text" style="
        font-size:clamp(20px,4.4vw,42px);
        font-weight:700; letter-spacing:0.22em;
        margin-bottom:4px; text-align:center;
        color:#00eeff; text-shadow:0 0 30px #00eeff, 0 0 60px rgba(0,180,255,0.4);
      ">⬡ TIDAL GENESIS ⬡</div>

      <div id="tg-copyright-host">${buildCopyrightHTML()}</div>
      <div id="tg-version-stamp" style="
        margin-top:-8px; margin-bottom:14px; text-align:center;
        font-family:'Orbitron',sans-serif;
        font-size:clamp(8px,0.9vw,10px); letter-spacing:0.22em;
        color:#445566; opacity:0.7; user-select:none; pointer-events:none;
      ">${GAME_VERSION}</div>

      <div id="tg-page-subtitle" style="
        font-size:clamp(10px,1.7vw,13px); color:#aa77ff;
        letter-spacing:0.18em; margin-bottom:22px;
        text-align:center; text-shadow:0 0 10px #aa77ff;
      ">GUIDE YOUR CRITTERS. SURVIVE THE TIDES.</div>

      <div id="tg-page-body" style="
        font-size:clamp(10px,1.5vw,13px); color:#88ccff;
        text-align:center; line-height:2; letter-spacing:0.06em;
        max-width:680px; width:100%; margin-bottom:22px;
      "></div>

      <div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap;justify-content:center;">
        <button id="tg-begin-btn" style="
          background:rgba(0,80,160,0.92); border:2px solid #00eeff; border-radius:10px;
          padding:12px 36px; color:#00eeff; font-family:'Orbitron',sans-serif;
          font-size:clamp(11px,1.8vw,15px); letter-spacing:0.18em; cursor:pointer;
          text-shadow:0 0 10px #00eeff;
          box-shadow:0 0 22px rgba(0,200,255,0.32);
          transition:all 0.15s ease;
        ">BEGIN MISSION ▶</button>

        <div style="display:flex;align-items:center;gap:8px;">
          <button id="tg-prev-btn" aria-label="Previous page" style="
            background:rgba(0,20,50,0.85); border:1px solid rgba(0,200,255,0.35);
            border-radius:6px; padding:9px 13px; color:#558899; font-size:11px;
            cursor:pointer; font-family:'Orbitron',sans-serif; letter-spacing:0.08em;
            transition:all 0.15s;
          ">◀</button>
          <div id="tg-dots" style="display:flex;gap:6px;"></div>
          <button id="tg-next-btn" aria-label="Next page" style="
            background:rgba(0,20,50,0.85); border:1px solid rgba(0,200,255,0.35);
            border-radius:6px; padding:9px 13px; color:#00eeff; font-size:11px;
            cursor:pointer; font-family:'Orbitron',sans-serif; letter-spacing:0.08em;
            transition:all 0.15s;
          ">X  ▶</button>
        </div>
      </div>

      <div style="
        position:fixed; bottom:14px; left:50%; transform:translateX(-50%);
        color:#334455; font-size:8px; letter-spacing:0.16em; pointer-events:none;
      ">PRESS <span style="color:#00eeff">ENTER</span> TO BEGIN &nbsp;·&nbsp;
         <span style="color:#00eeff">X</span> TO CYCLE PAGES</div>
    `;

    document.body.appendChild(overlay);
    this._overlay = overlay;

    // Hover effects on begin button
    const begin = overlay.querySelector('#tg-begin-btn');
    begin.addEventListener('mouseenter', () => {
      begin.style.background = 'rgba(0,140,240,0.95)';
      begin.style.boxShadow  = '0 0 30px rgba(0,220,255,0.55)';
      begin.style.transform  = 'translateY(-1px)';
    });
    begin.addEventListener('mouseleave', () => {
      begin.style.background = 'rgba(0,80,160,0.92)';
      begin.style.boxShadow  = '0 0 22px rgba(0,200,255,0.32)';
      begin.style.transform  = 'translateY(0)';
    });
    begin.addEventListener('click', () => this._begin());

    overlay.querySelector('#tg-next-btn').addEventListener('click', () => this._cyclePage(+1));
    overlay.querySelector('#tg-prev-btn').addEventListener('click', () => this._cyclePage(-1));

    // Keyboard handling
    this._keyHandler = (e) => {
      if (e.key === 'Enter')       { e.preventDefault(); this._begin(); }
      else if (e.key === 'x' || e.key === 'X') { e.preventDefault(); this._cyclePage(+1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); this._cyclePage(+1); }
      else if (e.key === 'ArrowLeft')  { e.preventDefault(); this._cyclePage(-1); }
    };
    document.addEventListener('keydown', this._keyHandler);

    // Initial render + fade in
    this._renderPage();
    requestAnimationFrame(() => { overlay.style.opacity = '1'; });
  }

  _cyclePage(delta) {
    this._pageIdx = (this._pageIdx + delta + PAGES.length) % PAGES.length;
    this._renderPage();
  }

  _renderPage() {
    const page = PAGES[this._pageIdx];
    if (!page || !this._overlay) return;

    // Title color updates per page (but we keep the main TIDAL GENESIS line
    // constant — the "page title" is the subtitle line in this layout for
    // pages 2-4, while page 1 uses the game name itself).
    const titleEl    = this._overlay.querySelector('#tg-title-text');
    const subtitleEl = this._overlay.querySelector('#tg-page-subtitle');
    const bodyEl     = this._overlay.querySelector('#tg-page-body');

    if (page.id === 'title') {
      // On the title page, the main title is the game name; subtitle is the tagline.
      titleEl.textContent = '⬡ TIDAL GENESIS ⬡';
      titleEl.style.color = '#00eeff';
      titleEl.style.textShadow = '0 0 30px #00eeff, 0 0 60px rgba(0,180,255,0.4)';
      subtitleEl.textContent = page.subtitle;
      subtitleEl.style.color = '#aa77ff';
      subtitleEl.style.textShadow = '0 0 10px #aa77ff';
    } else {
      // On info pages, repurpose the main title slot to show the page title
      // and use subtitle for its sub-tagline. Cleaner than rebuilding layout.
      titleEl.textContent = page.title;
      titleEl.style.color = page.titleColor;
      titleEl.style.textShadow = `0 0 28px ${page.titleColor}, 0 0 50px ${page.titleColor}55`;
      subtitleEl.textContent = page.subtitle;
      subtitleEl.style.color = '#88aacc';
      subtitleEl.style.textShadow = '0 0 8px #88aacc';
    }

    bodyEl.innerHTML = page.buildBody();
    this._renderDots();
  }

  _renderDots() {
    const dots = this._overlay.querySelector('#tg-dots');
    if (!dots) return;
    dots.innerHTML = PAGES.map((_, i) => `
      <span style="
        width:7px;height:7px;border-radius:50%;
        background:${i === this._pageIdx ? '#00eeff' : 'rgba(0,200,255,0.3)'};
        box-shadow:${i === this._pageIdx ? '0 0 8px #00eeff' : 'none'};
        transition:all 0.2s;
      "></span>
    `).join('');
  }

  _begin() {
    if (!this._overlay) return;
    // Detach key handler immediately so subsequent screens own the keyboard
    if (this._keyHandler) {
      document.removeEventListener('keydown', this._keyHandler);
      this._keyHandler = null;
    }
    // Fade out, then remove and resolve
    this._overlay.style.opacity = '0';
    setTimeout(() => {
      if (this._overlay) {
        this._overlay.remove();
        this._overlay = null;
      }
      if (this._resolve) {
        const r = this._resolve;
        this._resolve = null;
        r();
      }
    }, 450);
  }
}
