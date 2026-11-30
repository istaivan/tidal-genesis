// ========================
// TIDAL GENESIS v4.00 — High Score System
// localStorage persistence, arcade rotary initials entry (with hiscore BGM!),
// paginated Hall of Fame (§4.6), & deterministic ↻ REPLAY SEED buttons (§4.3)!
// ========================
import { musicPlayer } from './music/musicPlayer.js';

const STORAGE_KEY = 'tidal_genesis_scores_v2';
const MAX_ENTRIES = 20;
const PAGE_SIZE   = 5;

export class HighScoreSystem {
  constructor() {
    this._scores = this._load();
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (_) { return []; }
  }

  _save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this._scores)); } catch (_) {}
  }

  getRank(score) {
    const sorted = [...this._scores].sort((a, b) => b.score - a.score);
    for (let i = 0; i < sorted.length; i++) {
      if (score > sorted[i].score) return i + 1;
    }
    if (sorted.length < MAX_ENTRIES) return sorted.length + 1;
    return null;
  }

  isHighScore(score) {
    return this.getRank(score) !== null;
  }

  submit(
    initials, score, avgSurvival, rounds, worldName, difficulty,
    coloniesAlive = 0, creditsEarned = 0, extra = {}
  ) {
    const entry = {
      initials: (initials || 'AAA').toUpperCase().substring(0, 3).padEnd(3, 'A'),
      score: Math.round(score),
      avgSurvival: Math.round(avgSurvival),
      rounds,
      worldName: worldName || '???',
      worldId: extra.worldId || 'cryo_ocean',
      solarId: extra.solarId || 'random',
      seed: extra.seed || '',
      masteryStars: extra.masteryStars || 1,
      ascended: Boolean(extra.ascended),
      difficulty,
      coloniesAlive,
      creditsEarned: Math.floor(creditsEarned),
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    };
    this._scores.push(entry);
    this._scores.sort((a, b) => b.score - a.score);
    if (this._scores.length > MAX_ENTRIES) this._scores = this._scores.slice(0, MAX_ENTRIES);
    this._save();
    return this._scores.indexOf(entry) + 1;
  }

  getAll() { return this._scores; }
  clear()  { this._scores = []; this._save(); }
}

export const highScores = new HighScoreSystem();

// ── Arcade Rotary Initials Entry Widget (triggers calm Halcyon Serenity hiscore BGM) ──
export function promptInitials(container, score, worldName, difficulty) {
  musicPlayer.playRole('hiscore');
  return new Promise(resolve => {
    const diffLabels = ['', 'EASY', 'NORMAL', 'HARD', 'BRUTAL'];
    const diffColors = ['', '#44ff88', '#00eeff', '#ff8800', '#ff2244'];
    const diffLabel  = diffLabels[difficulty] || 'NORMAL';
    const diffColor  = diffColors[difficulty] || '#00eeff';

    const SLOTS = 3;
    const letters = [0, 0, 0];
    let cursor = 0;

    function charAt(idx) { return String.fromCharCode(65 + ((idx % 26) + 26) % 26); }

    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:9px;animation:fadeInUp 0.4s ease;';
    wrap.innerHTML = `
      <div style="color:#ffcc00;font-size:clamp(13px,2vw,18px);font-weight:700;letter-spacing:0.15em;text-shadow:0 0 16px #ffcc00;">
        ★ NEW HIGH SCORE ★
      </div>
      <div style="color:#aaddff;font-size:10.5px;letter-spacing:0.1em;">
        <span style="color:#ffcc00">${score.toLocaleString()} PTS</span>
        &nbsp;·&nbsp; ${worldName}
        &nbsp;·&nbsp; <span style="color:${diffColor}">${diffLabel}</span>
      </div>
      <div style="color:#88aacc;font-size:9.5px;letter-spacing:0.08em;">ENTER YOUR INITIALS</div>
      <div id="ri-slots" style="display:flex;gap:14px;margin:4px 0;align-items:stretch;">
        ${[0, 1, 2].map(i => `
          <div id="ri-slot-${i}" data-slot="${i}" style="display:flex;flex-direction:column;align-items:center;gap:4px;cursor:pointer;user-select:none;">
            <button class="ri-up" data-slot="${i}" aria-label="Letter up" style="
              background:rgba(0,40,90,0.88);border:1px solid rgba(0,200,255,0.42);
              border-radius:6px 6px 2px 2px;padding:3px 14px;color:#00eeff;
              font-family:inherit;font-size:13px;cursor:pointer;">▲</button>
            <div class="ri-barrel" id="ri-barrel-${i}" style="
              width:52px;height:90px;position:relative;background:rgba(0,20,50,0.92);
              border:2px solid ${i === 0 ? '#00eeff' : 'rgba(0,200,255,0.25)'};
              border-radius:8px;overflow:hidden;transition:border-color 0.15s,box-shadow 0.15s;">
              <div class="ri-prev" id="ri-prev-${i}" style="position:absolute;top:5px;left:0;right:0;text-align:center;font-size:13px;color:rgba(0,200,255,0.35);">Z</div>
              <div class="ri-curr" id="ri-curr-${i}" style="position:absolute;top:50%;left:0;right:0;transform:translateY(-50%);text-align:center;font-size:30px;font-weight:700;color:#fff;text-shadow:0 0 14px #00eeff;">A</div>
              <div class="ri-next" id="ri-next-${i}" style="position:absolute;bottom:5px;left:0;right:0;text-align:center;font-size:13px;color:rgba(0,200,255,0.35);">B</div>
            </div>
            <button class="ri-down" data-slot="${i}" aria-label="Letter down" style="
              background:rgba(0,40,90,0.88);border:1px solid rgba(0,200,255,0.42);
              border-radius:2px 2px 6px 6px;padding:3px 14px;color:#00eeff;
              font-family:inherit;font-size:13px;cursor:pointer;">▼</button>
          </div>
        `).join('')}
      </div>
      <div style="color:#667788;font-size:8px;letter-spacing:0.08em;text-align:center;">
        ↑↓ SCROLL · ←→ SLOT · TYPE A-Z · ENTER CONFIRM
      </div>
      <button id="ri-confirm" style="
        margin-top:2px;padding:8px 28px;background:rgba(0,80,160,0.92);
        border:2px solid #00eeff;border-radius:8px;color:#00eeff;
        font-family:inherit;font-size:11px;letter-spacing:0.14em;cursor:pointer;">CONFIRM ↵</button>
    `;

    if (!document.getElementById('initials-style')) {
      const s = document.createElement('style');
      s.id = 'initials-style';
      s.textContent = `
        @keyframes fadeInUp { from{opacity:0;transform:translateY(14px)} to{opacity:1;transform:translateY(0)} }
        @keyframes ri-flash { 0%{transform:translateY(-50%) scale(1.16)} 100%{transform:translateY(-50%) scale(1)} }
        .ri-curr.flash { animation: ri-flash 0.2s ease-out; }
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
        barrel.style.boxShadow   = focused ? '0 0 14px rgba(0,200,255,0.48)' : 'none';
        if (focused && i === animateSlot) {
          curr.classList.remove('flash');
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
      if (e.key === 'Enter') {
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
      }
    }
    document.addEventListener('keydown', onKey);

    wrap.querySelectorAll('[data-slot]').forEach(el => {
      el.addEventListener('click', (ev) => {
        const s = parseInt(el.dataset.slot, 10);
        if (isNaN(s)) return;
        if (el.classList.contains('ri-up'))        { setSlot(s); bumpLetter(+1); }
        else if (el.classList.contains('ri-down')) { setSlot(s); bumpLetter(-1); }
        else                                       { setSlot(s); }
        ev.stopPropagation();
      });
    });

    document.getElementById('ri-confirm').addEventListener('click', () => finish());
    refresh();
  });
}

// ── Paginated Leaderboard HTML Builder + Interactive Binder (§4.6 + §4.3 Seed Replay) ──
export function buildLeaderboardHTML(scores, highlightInitials = null, highlightScore = null, page = 0) {
  if (!scores || scores.length === 0) {
    return `<div style="color:#556677;font-size:10.5px;letter-spacing:0.1em;padding:18px 0;text-align:center;">
      NO EXPEDITION RECORDS YET — LAUNCH YOUR FIRST SURVEY!
    </div>`;
  }

  const totalPages = Math.max(1, Math.ceil(scores.length / PAGE_SIZE));
  const safePage = Math.max(0, Math.min(totalPages - 1, page));
  const slice = scores.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);
  const diffColors = { EASY: '#44ff88', NORMAL: '#00eeff', HARD: '#ff8800', BRUTAL: '#ff2244' };

  const rows = slice.map((e, idx) => {
    const rank = safePage * PAGE_SIZE + idx + 1;
    const isHighlight = highlightScore !== null && e.score === highlightScore && e.initials === highlightInitials;
    const rankEmoji = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `${rank}.`;
    const dc = diffColors[e.difficulty] || '#00eeff';
    const rowBg = isHighlight
      ? 'background:rgba(0,180,255,0.14);border:1px solid rgba(0,220,255,0.45);'
      : 'background:rgba(0,10,30,0.65);border:1px solid rgba(0,100,150,0.18);';
    const starBadge = e.masteryStars ? '★'.repeat(Math.min(3, e.masteryStars)) : '';
    const replayPayload = encodeURIComponent(JSON.stringify({
      seed: e.seed || '',
      worldId: e.worldId || 'cryo_ocean',
      solarId: e.solarId || 'random',
      difficulty: e.difficulty || 'NORMAL',
    }));

    return `
      <div style="
        display:grid;grid-template-columns:26px 40px 1fr 28px 34px 44px 56px 38px 38px 54px;
        gap:4px;align-items:center;padding:5px 8px;border-radius:6px;
        ${rowBg} font-size:9.5px;letter-spacing:0.04em;margin-bottom:4px;">
        <span style="color:${rank <= 3 ? '#ffcc00' : '#556677'};font-size:${rank <= 3 ? '13px' : '9.5px'}">${rankEmoji}</span>
        <span style="color:#fff;font-weight:700;letter-spacing:0.12em;font-size:12px;">${e.initials}</span>
        <span style="color:#88b8dd;font-size:8.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" title="${e.seed || e.worldName}">
          ${e.worldName}${e.ascended ? ' 🏆' : ''} <span style="color:#ffcc44;font-size:8px;">${starBadge}</span>
        </span>
        <span style="color:#aa88ff;text-align:center;font-weight:700;">R${e.rounds ?? '?'}</span>
        <span style="color:#66ffcc;text-align:center;font-size:8.5px;" title="Colonies intact">🏛${e.coloniesAlive ?? 0}</span>
        <span style="color:#ffcc44;text-align:right;font-size:8.5px;">💰${(e.creditsEarned ?? 0).toLocaleString()}</span>
        <span style="color:#ffcc00;font-weight:700;text-align:right;">${e.score.toLocaleString()}</span>
        <span style="color:#00ffcc;text-align:right;">${e.avgSurvival}%</span>
        <span style="color:${dc};font-size:8px;text-align:center;">${e.difficulty || ''}</span>
        <button class="lb-replay-btn" data-replay="${replayPayload}" title="${e.seed ? 'Replay seed ' + e.seed : 'Replay world'}" style="
          background:rgba(0,60,115,0.85);border:1px solid rgba(0,220,255,0.45);
          border-radius:5px;padding:3px 5px;color:#00eeff;font-family:inherit;
          font-size:8px;cursor:pointer;white-space:nowrap;">↻ PLAY</button>
      </div>
    `;
  }).join('');

  const pager = totalPages > 1 ? `
    <div style="display:flex;justify-content:center;align-items:center;gap:10px;margin-top:8px;">
      <button class="lb-page-btn" data-lb-page="${Math.max(0, safePage - 1)}" ${safePage === 0 ? 'disabled' : ''} style="
        background:rgba(0,30,65,0.85);border:1px solid rgba(0,200,255,0.38);border-radius:5px;
        padding:4px 10px;color:${safePage === 0 ? '#445566' : '#00eeff'};font-family:inherit;font-size:8.5px;cursor:${safePage === 0 ? 'default' : 'pointer'};">◀ PREV</button>
      <span style="color:#7799bb;font-size:8.5px;letter-spacing:0.12em;">PAGE ${safePage + 1} / ${totalPages}</span>
      <button class="lb-page-btn" data-lb-page="${Math.min(totalPages - 1, safePage + 1)}" ${safePage >= totalPages - 1 ? 'disabled' : ''} style="
        background:rgba(0,30,65,0.85);border:1px solid rgba(0,200,255,0.38);border-radius:5px;
        padding:4px 10px;color:${safePage >= totalPages - 1 ? '#445566' : '#00eeff'};font-family:inherit;font-size:8.5px;cursor:${safePage >= totalPages - 1 ? 'default' : 'pointer'};">NEXT ▶</button>
    </div>` : '';

  return `
    <div class="tg-lb-root" style="width:100%;max-width:680px;margin:0 auto;">
      <div style="display:grid;grid-template-columns:26px 40px 1fr 28px 34px 44px 56px 38px 38px 54px;
        gap:4px;padding:0 8px 5px;font-size:8px;color:#446688;letter-spacing:0.08em;
        border-bottom:1px solid rgba(0,120,170,0.32);margin-bottom:5px;">
        <span>#</span><span>NAME</span><span>WORLD</span>
        <span style="text-align:center">RND</span>
        <span style="text-align:center">COL</span>
        <span style="text-align:right">CRED</span>
        <span style="text-align:right">SCORE</span>
        <span style="text-align:right">AVG%</span>
        <span style="text-align:center">DIFF</span>
        <span style="text-align:center">SEED</span>
      </div>
      ${rows}
      ${pager}
    </div>
  `;
}

export function bindLeaderboardInteractions(container, scores, opts = {}) {
  if (!container) return;
  const { highlightInitials = null, highlightScore = null, onReplay = null } = opts;
  container.querySelectorAll('.lb-page-btn').forEach(btn => {
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      const p = parseInt(btn.dataset.lbPage, 10);
      if (isNaN(p)) return;
      container.innerHTML = buildLeaderboardHTML(scores, highlightInitials, highlightScore, p);
      bindLeaderboardInteractions(container, scores, opts);
    });
  });
  container.querySelectorAll('.lb-replay-btn').forEach(btn => {
    btn.addEventListener('click', (ev) => {
      ev.stopPropagation();
      try {
        const cfg = JSON.parse(decodeURIComponent(btn.dataset.replay));
        if (onReplay) onReplay(cfg);
        else if (typeof window !== 'undefined' && typeof window._onReplaySeed === 'function') {
          window._onReplaySeed(cfg);
        }
      } catch (_) {}
    });
  });
}
