// ========================
// TIDAL GENESIS — High Score System
// localStorage persistence, initials entry, leaderboard display
// ========================

const STORAGE_KEY = 'tidal_genesis_scores_v2';
const MAX_ENTRIES = 20;

// ── Data model ────────────────────────────────────────────────────────────────
// Each entry: { initials, score, avgSurvival, rounds, worldName, difficulty, date }

export class HighScoreSystem {
  constructor() {
    this._scores = this._load();
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch(e) { return []; }
  }

  _save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this._scores)); } catch(e) {}
  }

  // Returns the rank (1-based) this score would place at, or null if off-board
  getRank(score) {
    const sorted = [...this._scores].sort((a, b) => b.score - a.score);
    for (let i = 0; i < sorted.length; i++) {
      if (score > sorted[i].score) return i + 1;
    }
    if (sorted.length < MAX_ENTRIES) return sorted.length + 1;
    return null; // off the board
  }

  isHighScore(score) {
    return this.getRank(score) !== null;
  }

  // Submit a new entry. Returns rank achieved.
  submit(initials, score, avgSurvival, rounds, worldName, difficulty, coloniesAlive = 0, creditsEarned = 0) {
    const entry = {
      initials: (initials || 'AAA').toUpperCase().substring(0, 3).padEnd(3, 'A'),
      score,
      avgSurvival: Math.round(avgSurvival),
      rounds,
      worldName: worldName || '???',
      difficulty,
      coloniesAlive,
      creditsEarned: Math.floor(creditsEarned),
      date: new Date().toLocaleDateString('en-US', { month:'short', day:'numeric' }),
    };
    this._scores.push(entry);
    this._scores.sort((a, b) => b.score - a.score);
    if (this._scores.length > MAX_ENTRIES) this._scores = this._scores.slice(0, MAX_ENTRIES);
    this._save();
    return this._scores.indexOf(entry) + 1;
  }

  getAll() { return this._scores; }

  // Clear for debug
  clear() { this._scores = []; this._save(); }
}

// ── Singleton export ──────────────────────────────────────────────────────────
export const highScores = new HighScoreSystem();

// ── Initials Entry Widget — arcade rotary style ───────────────────────────────
// Three character slots, each showing dim prev letter above + bright current
// letter + dim next letter below (the classic 1980s arcade "barrel scroll"
// affordance). Controls:
//   ↑ / ↓        — scroll the active slot through A-Z
//   ← / →        — move between slots
//   A-Z          — type directly into the active slot (modern convenience)
//   Enter / Fire — confirm. From the last slot it submits; from earlier slots
//                  it advances to the next.
//   Backspace    — go back / blank current
// Mouse / touch: per-slot ▲ / ▼ buttons, slot clicks to focus.
// Returns a Promise<string> with the final 3-char initials.
export function promptInitials(container, score, worldName, difficulty) {
  return new Promise(resolve => {
    const diffLabels = ['', 'EASY', 'NORMAL', 'HARD', 'BRUTAL'];
    const diffColors = ['', '#44ff88', '#00eeff', '#ff8800', '#ff2244'];
    const diffLabel  = diffLabels[difficulty] || 'NORMAL';
    const diffColor  = diffColors[difficulty] || '#00eeff';

    // State: each slot is an integer 0-25 (A-Z). Default to A.
    const SLOTS = 3;
    const letters = [0, 0, 0];
    let cursor = 0;

    function charAt(idx) { return String.fromCharCode(65 + ((idx % 26) + 26) % 26); }

    const wrap = document.createElement('div');
    wrap.style.cssText = `
      display:flex; flex-direction:column; align-items:center; gap:10px;
      animation: fadeInUp 0.4s ease;
    `;
    wrap.innerHTML = `
      <div style="color:#ffcc00;font-size:clamp(13px,2vw,18px);font-weight:700;
        letter-spacing:0.15em;text-shadow:0 0 16px #ffcc00;margin-bottom:4px;">
        ★ NEW HIGH SCORE ★
      </div>
      <div style="color:#aaddff;font-size:11px;letter-spacing:0.1em;margin-bottom:2px;">
        <span style="color:#ffcc00">${score.toLocaleString()} PTS</span>
        &nbsp;·&nbsp; ${worldName}
        &nbsp;·&nbsp; <span style="color:${diffColor}">${diffLabel}</span>
      </div>
      <div style="color:#88aacc;font-size:10px;letter-spacing:0.08em;margin-bottom:8px;">
        ENTER YOUR INITIALS
      </div>

      <div id="ri-slots" style="display:flex;gap:14px;margin-bottom:6px;align-items:stretch;">
        ${[0,1,2].map(i => `
          <div id="ri-slot-${i}" data-slot="${i}" style="
            display:flex;flex-direction:column;align-items:center;gap:4px;
            cursor:pointer;user-select:none;
          ">
            <button class="ri-up" data-slot="${i}" aria-label="Letter up" style="
              background:rgba(0,40,90,0.85); border:1px solid rgba(0,200,255,0.4);
              border-radius:6px 6px 2px 2px; padding:3px 14px; color:#00eeff;
              font-family:'Orbitron',sans-serif; font-size:14px; cursor:pointer;
              text-shadow:0 0 6px #00eeff; transition:all 0.12s;
            ">▲</button>

            <div class="ri-barrel" id="ri-barrel-${i}" style="
              width:54px; height:96px; position:relative;
              background:rgba(0,20,50,0.92);
              border:2px solid ${i === 0 ? '#00eeff' : 'rgba(0,200,255,0.25)'};
              border-radius:8px; overflow:hidden;
              transition:border-color 0.15s, box-shadow 0.15s;
            ">
              <div class="ri-prev" id="ri-prev-${i}" style="
                position:absolute; top:6px; left:0; right:0; text-align:center;
                font-family:'Orbitron',sans-serif; font-size:14px;
                color:rgba(0,200,255,0.35); letter-spacing:0;
              ">A</div>
              <div class="ri-curr" id="ri-curr-${i}" style="
                position:absolute; top:50%; left:0; right:0;
                transform:translateY(-50%); text-align:center;
                font-family:'Orbitron',sans-serif; font-size:32px; font-weight:700;
                color:#fff; text-shadow:0 0 14px #00eeff; letter-spacing:0;
              ">A</div>
              <div class="ri-next" id="ri-next-${i}" style="
                position:absolute; bottom:6px; left:0; right:0; text-align:center;
                font-family:'Orbitron',sans-serif; font-size:14px;
                color:rgba(0,200,255,0.35); letter-spacing:0;
              ">B</div>
            </div>

            <button class="ri-down" data-slot="${i}" aria-label="Letter down" style="
              background:rgba(0,40,90,0.85); border:1px solid rgba(0,200,255,0.4);
              border-radius:2px 2px 6px 6px; padding:3px 14px; color:#00eeff;
              font-family:'Orbitron',sans-serif; font-size:14px; cursor:pointer;
              text-shadow:0 0 6px #00eeff; transition:all 0.12s;
            ">▼</button>
          </div>
        `).join('')}
      </div>

      <div style="color:#556677;font-size:8px;letter-spacing:0.08em;line-height:1.8;text-align:center;max-width:380px;">
        ↑↓ SCROLL LETTER &nbsp;·&nbsp; ←→ CHANGE SLOT<br>
        OR TYPE A-Z &nbsp;·&nbsp; ENTER TO CONFIRM
      </div>
      <button id="ri-confirm" style="
        margin-top:4px; padding:9px 30px;
        background:rgba(0,80,160,0.92); border:2px solid #00eeff; border-radius:8px;
        color:#00eeff; font-family:'Orbitron',sans-serif; font-size:11px;
        letter-spacing:0.14em; cursor:pointer;
        text-shadow:0 0 8px #00eeff;
        transition:all 0.15s;
      ">CONFIRM ↵</button>
    `;

    if (!document.getElementById('initials-style')) {
      const s = document.createElement('style');
      s.id = 'initials-style';
      s.textContent = `
        @keyframes fadeInUp { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }
        @keyframes ri-flash { 0%{transform:translateY(-50%) scale(1.18);text-shadow:0 0 22px #00eeff} 100%{transform:translateY(-50%) scale(1);text-shadow:0 0 14px #00eeff} }
        .ri-curr.flash { animation: ri-flash 0.2s ease-out; }
        .ri-up:hover, .ri-down:hover { background:rgba(0,80,160,0.95) !important; box-shadow:0 0 10px rgba(0,220,255,0.5); }
      `;
      document.head.appendChild(s);
    }

    container.innerHTML = '';
    container.appendChild(wrap);

    function refresh(animateSlot = -1) {
      for (let i = 0; i < SLOTS; i++) {
        const barrel = document.getElementById(`ri-barrel-${i}`);
        const prev   = document.getElementById(`ri-prev-${i}`);
        const curr   = document.getElementById(`ri-curr-${i}`);
        const next   = document.getElementById(`ri-next-${i}`);
        if (!barrel || !prev || !curr || !next) continue;
        prev.textContent = charAt(letters[i] - 1);
        curr.textContent = charAt(letters[i]);
        next.textContent = charAt(letters[i] + 1);
        const focused = i === cursor;
        barrel.style.borderColor = focused ? '#00eeff' : 'rgba(0,200,255,0.25)';
        barrel.style.boxShadow   = focused ? '0 0 14px rgba(0,200,255,0.5)' : 'none';
        if (focused && i === animateSlot) {
          curr.classList.remove('flash');
          // Force reflow so animation re-fires
          void curr.offsetWidth;
          curr.classList.add('flash');
        }
      }
    }

    function bumpLetter(delta) {
      letters[cursor] = ((letters[cursor] + delta) % 26 + 26) % 26;
      refresh(cursor);
    }

    function setSlot(i) {
      cursor = Math.max(0, Math.min(SLOTS - 1, i));
      refresh();
    }

    function finish() {
      const initials = letters.map(charAt).join('');
      document.removeEventListener('keydown', onKey);
      resolve(initials);
    }

    function onKey(e) {
      if (e.key === 'ArrowUp')    { e.preventDefault(); bumpLetter(+1); return; }
      if (e.key === 'ArrowDown')  { e.preventDefault(); bumpLetter(-1); return; }
      if (e.key === 'ArrowRight') { e.preventDefault(); setSlot(cursor + 1); return; }
      if (e.key === 'ArrowLeft')  { e.preventDefault(); setSlot(cursor - 1); return; }
      if (e.key === 'Enter')      {
        e.preventDefault();
        if (cursor < SLOTS - 1) setSlot(cursor + 1);
        else finish();
        return;
      }
      if (e.key === 'Backspace') {
        e.preventDefault();
        if (cursor > 0) setSlot(cursor - 1);
        return;
      }
      if (/^[A-Za-z]$/.test(e.key)) {
        e.preventDefault();
        letters[cursor] = e.key.toUpperCase().charCodeAt(0) - 65;
        refresh(cursor);
        if (cursor < SLOTS - 1) setSlot(cursor + 1);
        return;
      }
    }
    document.addEventListener('keydown', onKey);

    // Slot click → focus
    wrap.querySelectorAll('[data-slot]').forEach(el => {
      el.addEventListener('click', (ev) => {
        const s = parseInt(el.dataset.slot, 10);
        if (isNaN(s)) return;
        if (el.classList.contains('ri-up'))         { setSlot(s); bumpLetter(+1); }
        else if (el.classList.contains('ri-down'))  { setSlot(s); bumpLetter(-1); }
        else                                        { setSlot(s); }
        ev.stopPropagation();
      });
    });

    document.getElementById('ri-confirm').addEventListener('click', () => finish());

    refresh();
  });
}

// ── Leaderboard HTML builder ───────────────────────────────────────────────────
export function buildLeaderboardHTML(scores, highlightInitials = null, highlightScore = null) {
  if (scores.length === 0) {
    return `<div style="color:#445566;font-size:11px;letter-spacing:0.1em;padding:20px 0;">
      NO SCORES YET — BE THE FIRST!
    </div>`;
  }

  const diffColors = { 'EASY':'#44ff88','NORMAL':'#00eeff','HARD':'#ff8800','BRUTAL':'#ff2244' };

  const rows = scores.map((e, i) => {
    const rank = i + 1;
    const isHighlight = highlightScore !== null && e.score === highlightScore && e.initials === highlightInitials;
    const rankEmoji = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `${rank}.`;
    const dc = diffColors[e.difficulty] || '#00eeff';
    const rowBg = isHighlight
      ? 'background:rgba(0,180,255,0.12);border:1px solid rgba(0,220,255,0.4);'
      : 'background:rgba(0,10,30,0.6);border:1px solid rgba(0,100,150,0.15);';

    return `
      <div style="
        display:grid;grid-template-columns:30px 44px 1fr 32px 32px 52px 64px 44px 38px 44px;
        gap:3px;align-items:center;padding:6px 8px;border-radius:6px;
        ${rowBg}
        font-size:clamp(8px,1.2vw,11px);letter-spacing:0.05em;margin-bottom:3px;
        ${isHighlight ? 'box-shadow:0 0 12px rgba(0,200,255,0.25);' : ''}
      ">
        <span style="color:${rank<=3?'#ffcc00':'#445566'};font-size:${rank<=3?'14px':'10px'}">${rankEmoji}</span>
        <span style="color:#fff;font-weight:700;letter-spacing:0.15em;font-size:14px;
          text-shadow:${isHighlight?'0 0 10px #00eeff':'none'}">${e.initials}</span>
        <span style="color:#6688aa;font-size:9px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${e.worldName}</span>
        <span style="color:#aa88ff;text-align:center;font-weight:700;" title="Farthest round reached">R${e.rounds ?? '?'}</span>
        <span style="color:#88ddff;text-align:center;font-weight:700;" title="Colonies that survived">🏛${e.coloniesAlive ?? 0}</span>
        <span style="color:#ffcc44;text-align:right;font-size:9px;" title="Credits earned this run">💰${(e.creditsEarned ?? 0).toLocaleString()}</span>
        <span style="color:#ffcc00;font-weight:700;text-align:right">${e.score.toLocaleString()}</span>
        <span style="color:#00ffcc;text-align:right">${e.avgSurvival}%</span>
        <span style="color:${dc};font-size:8px;text-align:center">${e.difficulty || ''}</span>
        <span style="color:#445566;font-size:8px;text-align:right">${e.date}</span>
      </div>
    `;
  }).join('');

  return `
    <div style="width:100%;max-width:700px;">
      <div style="display:grid;grid-template-columns:30px 44px 1fr 32px 32px 52px 64px 44px 38px 44px;
        gap:3px;padding:0 8px 6px;font-size:8px;color:#334455;letter-spacing:0.08em;
        border-bottom:1px solid rgba(0,100,150,0.3);margin-bottom:6px;">
        <span>#</span><span>NAME</span><span>WORLD</span>
        <span style="text-align:center">RND</span>
        <span style="text-align:center">COL</span>
        <span style="text-align:right">CRED</span>
        <span style="text-align:right">SCORE</span>
        <span style="text-align:right">AVG%</span>
        <span style="text-align:center">DIFF</span>
        <span style="text-align:right">DATE</span>
      </div>
      ${rows}
    </div>
  `;
}
