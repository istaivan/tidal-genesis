// ========================
// TIDAL GENESIS v4.00 — Unified 10-Page Clickable-Dot Title & Reference Deck
// Preserves the signature per-letter bobbing rainbow kinetic copyright
// (© 2026 Douglas P. Stoothoff) and v4.00 stamp, harmonized above the 30px
// bottom #musicDisplay soundtrack bar, culminating in the WHAT THIS IS MADE OF
// Line Count Splash synced with ROADMAP.md via tools/linecount.py --write.
// ========================
import { highScores, buildLeaderboardHTML, bindLeaderboardInteractions } from './highScoreSystem.js';
import { GAME_VERSION } from './version.js';
import { TALLY_VERSION, TALLY_ROWS, TALLY_TOTALS } from './src/linecount.js';
import { WORLD_TYPES, WORLD_CATEGORIES } from './worldTypes.js';
import { SOLAR_TYPES } from './sessionSeed.js';
import { ACHIEVEMENTS, EVOLUTION_TRAITS, genesisArchive } from './genesisSystems.js';
import { polyasset } from './polyasset/loader.js';
import { MUSIC_DB } from './music/musicDb.js';

function kbRow(key, desc) {
  return `<div style="display:flex;justify-content:space-between;gap:8px;margin-bottom:4px;align-items:baseline;">
    <kbd style="background:rgba(0,60,120,0.85);border:1px solid rgba(0,200,255,0.38);
      border-radius:4px;padding:2px 6px;font-family:monospace;font-size:9px;
      color:#fff;white-space:nowrap;flex-shrink:0;">${key}</kbd>
    <span style="color:#88b8d8;font-size:8.8px;text-align:right;">${desc}</span>
  </div>`;
}

function scoreRow(grade, pct, pts, col) {
  return `<div style="background:rgba(0,12,34,0.78);border:1px solid ${col}44;border-radius:6px;padding:6px 9px;">
    <div style="color:${col};font-weight:700;font-size:10px;margin-bottom:1px;">${grade}</div>
    <div style="color:#7799bb;font-size:8.5px;">${pct}</div>
    <div style="color:#ccddee;font-size:8.5px;">${pts}</div>
  </div>`;
}

const PAGES = [
  // ── 1. TITLE & PREMISE ───────────────────────────────────────────────────
  {
    id: 'title',
    dotTitle: 'Title & Premise',
    title: '⬡ TIDAL GENESIS ⬡',
    titleColor: '#00eeff',
    subtitle: 'M.S.V. THALASSA · SHEPHERD ALIEN LIFE ACROSS THE TIDES',
    buildBody: () => `
      <div style="max-width:640px;margin:0 auto;line-height:1.85;font-size:11px;">
        <div style="color:#00ffcc;font-style:italic;margin-bottom:12px;font-size:11.5px;">
          Around eccentric multi-moon worlds, tidal kneading keeps oceans and cloud-bands alive —
          yet sweeps lethal solar heat, cryogenic night, and Van Allen belts over every habitat.
        </div>
        <div style="background:rgba(0,20,48,0.72);border:1px solid rgba(0,210,255,0.28);border-radius:10px;padding:11px 16px;text-align:left;font-size:10px;line-height:1.75;color:#aaddff;margin-bottom:12px;">
          <b style="color:#ffcc44;">⬡ Mission Objective:</b> As Tidal Shepherd AI aboard <b>M.S.V. Thalassa</b>, sculpt channels, dams, gates, pumps, and fortified hatcheries to carry native extremophiles through five tidal cycles.<br>
          <b style="color:#00ffcc;">🧬 Genesis Threshold:</b> Evolve new adaptive traits between rounds until the lineage achieves self-sustaining <b>Tidal Genesis</b> — or press on into Endless Stewardship.<br>
          <b style="color:#cc99ff;">🎵 Calm Acoustic Bed:</b> 38 curated calm ambient &amp; Baroque Moog tracks in the bottom player (<kbd style="background:rgba(0,60,110,0.8);padding:1px 5px;border-radius:3px;color:#fff;">[</kbd> / <kbd style="background:rgba(0,60,110,0.8);padding:1px 5px;border-radius:3px;color:#fff;">]</kbd>), mixed softly beneath clear spatial SFX.
        </div>
        <div style="color:#6688aa;font-size:8.5px;letter-spacing:0.12em;line-height:1.6;">
          Micro Jam 058 · © 2026 Douglas P. Stoothoff · Original code, art &amp; music · Three.js (MIT)
        </div>
      </div>
    `,
  },

  // ── 2. THE GENESIS LOOP (Live .dxf Astrolabe Blueprint!) ──────────────────
  {
    id: 'loop',
    dotTitle: 'The Genesis Loop',
    title: '⬡ THE GENESIS LOOP',
    titleColor: '#00ffcc',
    subtitle: 'HOW EVERY RULE ON THE PLANET INTER-LINKS',
    buildBody: () => `
      <div style="display:grid;grid-template-columns:220px 1fr;gap:14px;align-items:center;max-width:660px;margin:0 auto;text-align:left;">
        <div style="text-align:center;">
          <canvas id="tg-title-astrolabe" width="210" height="210" style="border:1px solid rgba(0,220,255,0.4);border-radius:10px;background:#000a1c;display:block;margin:0 auto;"></canvas>
          <div style="color:#6688aa;font-size:8px;margin-top:4px;letter-spacing:0.1em;">LIVE ORBITAL ASTROLABE PLATE</div>
        </div>
        <div style="font-size:9.8px;line-height:1.7;color:#aaddff;">
          <div style="margin-bottom:7px;"><b style="color:#00eeff;">1. READ THE TERMINATOR:</b> Planet spin, axial tilt, and star class move the habitable twilight belt between scorch and freeze (or safe altitude bands on Gas Giants).</div>
          <div style="margin-bottom:7px;"><b style="color:#aa77ff;">2. ANTICIPATE SYZYGY:</b> Eccentric moons stack tidal bulges when aligned. Watch the 8-second Orbital Forecast pill before Spring-Tide surges crest.</div>
          <div style="margin-bottom:7px;"><b style="color:#00ffcc;">3. LINK NETWORKS TO COLONIES:</b> Connected channels, gates, and pumps auto-route toward hatcheries. Colonies shelter swarms and mint Credits/sec (boosted over thermal vents).</div>
          <div><b style="color:#ffcc44;">4. UPGRADE &amp; EVOLVE:</b> Spend Credits in <b>SHOP [B]</b> to harden colonies &amp; networks, then choose a <b>Genesis Evolution Trait</b> after every round toward Round 5 Ascension.</div>
        </div>
      </div>
    `,
    afterRender: (root) => {
      const cv = root.querySelector('#tg-title-astrolabe');
      if (cv) {
        polyasset.drawAstrolabe(cv, {
          tide: 0.58,
          syzygy: false,
          moons: [0.42, 2.05, 4.18],
          tidalDir: { x: 0.82, y: 0, z: 0.57 },
        });
      }
    },
  },

  // ── 3. CONTROLS & INTERFACE ──────────────────────────────────────────────
  {
    id: 'controls',
    dotTitle: 'Controls & Interface',
    title: '🎮 CONTROLS & INTERFACE',
    titleColor: '#aa77ff',
    subtitle: 'DESKTOP · MOUSE · TOUCH SWIPE · SOUNDTRACK',
    buildBody: () => `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px 22px;text-align:left;max-width:600px;margin:0 auto;">
        <div>
          <div style="color:#00eeff;font-size:9px;font-weight:700;letter-spacing:0.12em;margin-bottom:6px;border-bottom:1px solid rgba(0,200,255,0.25);padding-bottom:3px;">ORBIT CAMERA</div>
          ${kbRow('Left / Right Drag', 'Orbit exo-world')}
          ${kbRow('Scroll / Pinch', 'Zoom camera')}
          ${kbRow('W A S D / Q E', 'Keyboard orbit')}
          ${kbRow('Click / Tap', 'Place selected tool')}
          ${kbRow('Swipe Toolbar', 'Cycle tools on touch')}
        </div>
        <div>
          <div style="color:#00ffcc;font-size:9px;font-weight:700;letter-spacing:0.12em;margin-bottom:6px;border-bottom:1px solid rgba(0,255,200,0.25);padding-bottom:3px;">CONSTRUCTION TOOLS</div>
          ${kbRow('1', '🌊 Channel — flow & carve')}
          ${kbRow('2', '🧱 Dam — wall & lee shelter')}
          ${kbRow('3', '⚙️ Pump — launch to colony')}
          ${kbRow('4', '🔀 Gate — flow velocity kick')}
          ${kbRow('5', '❌ Remove — clear voxel')}
          ${kbRow('6', '🏛 Colony — hatchery & credits')}
        </div>
        <div>
          <div style="color:#ffcc44;font-size:9px;font-weight:700;letter-spacing:0.12em;margin-bottom:6px;border-bottom:1px solid rgba(255,200,0,0.25);padding-bottom:3px;">HYDRO-SCULPTOR &amp; MODALS</div>
          ${kbRow('+  /  −', 'Tidal Power Level (1–5)')}
          ${kbRow('B', 'Open / Close Upgrade Shop')}
          ${kbRow('C', 'Open / Close Field Codex')}
          ${kbRow('H', 'Quick Tactical Reference')}
        </div>
        <div>
          <div style="color:#cc88ff;font-size:9px;font-weight:700;letter-spacing:0.12em;margin-bottom:6px;border-bottom:1px solid rgba(180,100,255,0.25);padding-bottom:3px;">AUDIO &amp; NAVIGATION</div>
          ${kbRow('M', 'Mute / Unmute Master Audio')}
          ${kbRow('[  /  ]', 'Previous / Next Music Track')}
          ${kbRow('X  /  ← →', 'Browse Briefing Pages')}
          ${kbRow('Enter', 'Begin / Advance Mission')}
        </div>
      </div>
    `,
  },

  // ── 4. INFRASTRUCTURE & FLOW NETWORKS ────────────────────────────────────
  {
    id: 'tools',
    dotTitle: 'Infrastructure & Networks',
    title: '🌊 INFRASTRUCTURE & FLOW NETWORKS',
    titleColor: '#00aaff',
    subtitle: 'ACCURATE PHYSICS FOR EVERY PLACEABLE STRUCTURE',
    buildBody: () => `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px 12px;max-width:650px;margin:0 auto;text-align:left;font-size:9.2px;line-height:1.55;">
        <div style="background:rgba(0,25,58,0.75);border:1px solid #00aaff55;border-radius:7px;padding:8px 10px;">
          <b style="color:#00aaff;">🌊 CHANNEL [1] &amp; CARVED PASSAGES</b><br>
          Auto-orients connected segments toward the nearest colony. Placing a Channel or Gate inside a Rocky continent footprint carves a glowing cyan <b>Passage</b> that removes mountain drag.
        </div>
        <div style="background:rgba(42,22,4,0.68);border:1px solid #cc885555;border-radius:7px;padding:8px 10px;">
          <b style="color:#dd9966;">🧱 DAM [2] &amp; LEE-SIDE SHELTER</b><br>
          Solid barrier that redirects swarms along its edge and cuts thermal/pressure hazard lethality by <b>50%</b> for critters sheltering behind it.
        </div>
        <div style="background:rgba(55,28,0,0.68);border:1px solid #ff880055;border-radius:7px;padding:8px 10px;">
          <b style="color:#ff9922;">⚙️ PUMP [3] — COLONY BOUNCE</b><br>
          Delivers an immediate vector impulse aimed straight toward the nearest hatchery colony while actively nudging global tidal velocity.
        </div>
        <div style="background:rgba(38,0,60,0.68);border:1px solid #aa44ff55;border-radius:7px;padding:8px 10px;">
          <b style="color:#cc88ff;">🔀 GATE [4] — VELOCITY ACCELERATOR</b><br>
          One-shot downstream speed kick along the network flow vector. Upgrade networks in <b>SHOP [B]</b> (BASIC → IMPROVED → PREMIUM) to magnify pull &amp; speed.
        </div>
        <div style="grid-column:1/-1;background:rgba(0,40,36,0.72);border:1px solid #00ffcc55;border-radius:7px;padding:8px 12px;">
          <b style="color:#00ffcc;">🏛 HATCHERY COLONIES [6] (TIER 0 → TIER 3 BASTIONED + LIVE HULL REPAIR)</b><br>
          Earn steady Credits/sec (boosted over thermal vents) and shield nearby critters. Each colony shows a live 3D hull integrity ring (cyan → amber → crimson). Upgrade through <b>SHIELDED</b>, <b>FORTIFIED</b>, and <b>BASTIONED</b> or <b>🔧 REPAIR</b> damaged hulls mid-round inside <b>SHOP [B]</b>.
        </div>
      </div>
    `,
  },

  // ── 5. POWER PARADOX & ORBITAL SYZYGY ────────────────────────────────────
  {
    id: 'paradox',
    dotTitle: 'Power Paradox & Syzygy',
    title: '⚡ POWER PARADOX & ORBITAL SYZYGY',
    titleColor: '#ff8822',
    subtitle: 'WHY GREATER BEAM POWER CARRIES GREATER RISK',
    buildBody: () => `
      <div style="max-width:630px;margin:0 auto;text-align:left;font-size:9.8px;line-height:1.68;color:#b8d4ee;">
        <div style="background:rgba(60,24,0,0.62);border:1px solid rgba(255,140,0,0.45);border-radius:8px;padding:10px 14px;margin-bottom:10px;">
          <b style="color:#ffaa33;">THE INVERSE LIMITATION (POWER 1–5)</b><br>
          Raising Hydro-Sculptor Power accelerates fluid injection, but injects real crustal shear:<br>
          • <b>Geothermal Blooms:</b> High power feeds explosive births (1–4 extra babies per meal), enlarging the survival denominator you must keep above 30%.<br>
          • <b>Tidal Instability &amp; Backlash:</b> At Power 4–5, each build jolts the tide envelope and carries a 22%–45% seismic chance to fracture an adjacent non-colony structure!
        </div>
        <div style="background:rgba(30,12,62,0.68);border:1px solid rgba(180,100,255,0.45);border-radius:8px;padding:10px 14px;">
          <b style="color:#dd99ff;">🌑 KEPLERIAN SYZYGY &amp; 8-SECOND FORECAST</b><br>
          Every moon travels an eccentric, inclined orbit (some retrograde) computing real gravitational pull. When 2+ moons align with the star, their bulges stack into a <b>SPRING-TIDE SYZYGY</b> — widening extremes and intensifying Gas Giant Van Allen storms. Watch the pill above the tide bar for advance warning.
        </div>
      </div>
    `,
  },

  // ── 6. THE EIGHT EXO-WORLDS ──────────────────────────────────────────────
  {
    id: 'worlds',
    dotTitle: 'Eight Exo-Worlds',
    title: '🌍 THE EIGHT EXO-WORLDS',
    titleColor: '#44ddff',
    subtitle: 'ICE MOONS · ROCKY CONTINENTS · GAS GIANTS',
    buildBody: () => `
      <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;max-width:670px;margin:0 auto;text-align:left;">
        ${Object.entries(WORLD_CATEGORIES).map(([catId, cat]) => `
          <div style="background:rgba(0,14,36,0.8);border:1px solid ${cat.color}44;border-radius:8px;padding:8px 10px;">
            <div style="color:${cat.color};font-size:8.5px;font-weight:700;letter-spacing:0.12em;margin-bottom:6px;border-bottom:1px solid ${cat.color}33;padding-bottom:3px;">
              ${cat.emoji} ${cat.label}
            </div>
            ${WORLD_TYPES.filter(w => w.category === catId).map(w => `
              <div style="margin-bottom:6px;font-size:8.5px;line-height:1.45;">
                <b style="color:#eef6ff;">${w.emoji} ${w.name}</b><br>
                <span style="color:#00ffcc;">${w.critterName}</span> · <span style="color:#7799bb;">${w.mechanic}</span>
              </div>
            `).join('')}
          </div>
        `).join('')}
      </div>
    `,
  },

  // ── 7. SIX STAR CLASSES & GENESIS EVOLUTION ──────────────────────────────
  {
    id: 'stars',
    dotTitle: 'Stars & Evolution',
    title: '☀ STAR CLASSES & GENESIS EVOLUTION',
    titleColor: '#ffcc44',
    subtitle: 'REAL STELLAR THERMODYNAMICS + BETWEEN-ROUND MUTATIONS',
    buildBody: () => `
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;max-width:660px;margin:0 auto;text-align:left;font-size:9px;line-height:1.55;">
        <div style="background:rgba(24,14,0,0.68);border:1px solid rgba(255,170,40,0.38);border-radius:8px;padding:9px 11px;">
          <div style="color:#ffcc44;font-weight:700;letter-spacing:0.12em;margin-bottom:5px;">SIX STELLAR CLASSES</div>
          ${SOLAR_TYPES.map(s => `
            <div style="margin-bottom:4px;">
              <b style="color:#fff;">${s.name}</b> <span style="color:#ffaa66;">(×${s.difficulty})</span>:
              <span style="color:#88b2d4;">${s.description}</span>
            </div>
          `).join('')}
        </div>
        <div style="background:rgba(0,26,38,0.72);border:1px solid rgba(0,255,200,0.36);border-radius:8px;padding:9px 11px;">
          <div style="color:#00ffcc;font-weight:700;letter-spacing:0.12em;margin-bottom:5px;">9 GENESIS EVOLUTION TRAITS</div>
          <div style="color:#88b8d8;margin-bottom:6px;">Survive a round to evolve your species with one of three adaptive traits:</div>
          ${EVOLUTION_TRAITS.slice(0, 6).map(t => `
            <div style="margin-bottom:3.5px;">
              <b style="color:#d8fff4;">${t.icon} ${t.name}:</b> <span style="color:#88b2cc;">${t.desc.replace(/\s*\(Rust WASM[^)]*\)/g, '')}</span>
            </div>
          `).join('')}
          <div style="color:#6699aa;font-size:8px;margin-top:4px;">+ 3 more traits unlocked across survival, mobility &amp; economy branches.</div>
        </div>
      </div>
    `,
  },

  // ── 8. SCORING, MASTERY & 12 ACHIEVEMENTS (Decoded .doi Seals!) ──────────
  {
    id: 'scoring',
    dotTitle: 'Scoring & Achievements',
    title: '📊 SCORING, MASTERY & SEALS',
    titleColor: '#ffcc00',
    subtitle: 'FORGIVING CURVE · COLONY CASH-OUT · 12 ACHIEVEMENTS',
    buildBody: () => {
      const unlocked = genesisArchive.getUnlockedCount();
      return `
        <div style="max-width:650px;margin:0 auto;text-align:left;">
          <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin-bottom:10px;">
            ${scoreRow('🌟 PERFECT', '100% survived', '1000 × round mult', '#ffcc00')}
            ${scoreRow('✨ GREAT',   '95–99%',        '700–1000 × mult',   '#00ffcc')}
            ${scoreRow('👍 GOOD',    '85–94%',        '350–700 × mult',    '#00aaff')}
            ${scoreRow('💪 STEADY',  '60–84%',        '100–350 × mult',    '#88aaff')}
            ${scoreRow('⚠ ROUGH',   '30–59%',        '+10 to +100 × mult','#ffaa44')}
            ${scoreRow('💀 FAILED',  '< 30% or 0',    'SESSION ENDS',      '#ff4444')}
          </div>
          <div style="background:rgba(0,22,52,0.75);border:1px solid rgba(0,200,255,0.28);border-radius:8px;padding:8px 12px;margin-bottom:9px;font-size:9.2px;line-height:1.6;color:#99ccff;">
            <b style="color:#00ffcc;">Colony Bonus:</b> +50 × (1 + 0.5×tier) pts per surviving colony each round.
            <b style="color:#ffcc44;">Cash-Out:</b> Unspent credits convert at +2 pts each at session end.
            <b style="color:#dd99ff;">★★★ Tidal Mastery:</b> 85%+ avg survival, 3+ rounds &amp; 500+ credits earned.
          </div>
          <div style="background:rgba(16,10,36,0.78);border:1px solid rgba(255,200,60,0.34);border-radius:8px;padding:8px 12px;">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <span style="color:#ffcc44;font-size:9px;font-weight:700;letter-spacing:0.12em;">🏆 EXPEDITION SEALS</span>
              <span style="color:#00ffcc;font-size:9px;font-weight:700;">${unlocked} / ${ACHIEVEMENTS.length} UNLOCKED</span>
            </div>
            <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:5px;">
              ${ACHIEVEMENTS.map(a => {
                const got = Boolean(genesisArchive.data.unlockedAch[a.id]);
                const img = polyasset.getSealDataUrl(a.bit);
                return `<div title="${a.desc}" style="display:flex;align-items:center;gap:5px;padding:3px 5px;border-radius:5px;background:${got ? 'rgba(0,75,95,0.55)' : 'rgba(0,10,24,0.65)'};border:1px solid ${got ? '#ffcc4488' : 'rgba(100,130,170,0.2)'};opacity:${got ? '1' : '0.58'};">
                  ${img ? `<img src="${img}" width="16" height="16" style="image-rendering:pixelated;flex-shrink:0;" alt="">` : '<span>🏅</span>'}
                  <span style="font-size:7.8px;color:${got ? '#fff' : '#7799aa'};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${a.title}</span>
                </div>`;
              }).join('')}
            </div>
          </div>
        </div>
      `;
    },
  },

  // ── 9. HALL OF FAME & SEED REPLAY ────────────────────────────────────────
  {
    id: 'leaderboard',
    dotTitle: 'Hall of Fame',
    title: '🏆 HALL OF FAME & SEED REPLAY',
    titleColor: '#ffcc00',
    subtitle: 'TOP 20 TIDE COMMANDERS · CLICK ↻ PLAY TO REPLAY ANY SEED',
    buildBody: () => {
      const scores = highScores.getAll();
      return `
        <div id="tg-title-lb-host" style="max-width:660px;width:100%;margin:0 auto;">
          ${buildLeaderboardHTML(scores, null, null, 0)}
        </div>
      `;
    },
    afterRender: (root, screen) => {
      const host = root.querySelector('#tg-title-lb-host');
      bindLeaderboardInteractions(host, highScores.getAll(), {
        onReplay: (cfg) => screen._triggerReplay(cfg),
      });
    },
  },

  // ── 10. WHAT THIS IS MADE OF (Riders-of-the-Nine-Planes Line Count Splash!) ─
  {
    id: 'linecount',
    dotTitle: 'What This Is Made Of',
    title: 'WHAT THIS IS MADE OF',
    titleColor: '#00eeff',
    subtitle: `TIDAL GENESIS v${TALLY_VERSION} · HAND-WRITTEN CODE & LIVE ENGINE INVENTORY`,
    buildBody: () => {
      const rows = TALLY_ROWS.filter(r => r.lines > 0);
      const maxLines = Math.max(1, ...rows.map(r => r.lines));
      const K = window.TIDAL_KERNEL;
      const who = K ? K.who() : {};
      const langBadges = ['c99', 'zig', 'rust', 'wat', 'd'].map(k => {
        const live = who[k] === 'wasm';
        return `<span style="padding:2px 7px;border-radius:4px;font-size:8px;letter-spacing:0.08em;background:${live ? 'rgba(0,95,80,0.7)' : 'rgba(40,40,70,0.7)'};border:1px solid ${live ? '#00ffcc' : '#6688aa'};color:${live ? '#88ffdd' : '#aaccff'};">${k.toUpperCase()}: ${live ? 'WASM ✓' : 'JS-TWIN'}</span>`;
      }).join(' ');
      const ps = polyasset.stats;
      const audioCount = MUSIC_DB.filter(t => !t.isMidi).length;
      const midiCount  = MUSIC_DB.filter(t => t.isMidi).length;

      return `
        <div style="max-width:660px;margin:0 auto;text-align:left;font-size:9px;">
          <div style="background:rgba(0,14,36,0.86);border:1px solid rgba(0,220,255,0.34);border-radius:9px;padding:10px 14px;margin-bottom:9px;">
            ${rows.map(r => {
              const wPct = Math.max(3, Math.round((r.lines / maxLines) * 100));
              return `
                <div style="display:grid;grid-template-columns:86px 1fr 56px 40px;gap:8px;align-items:center;margin-bottom:4px;">
                  <span style="color:#ffffff;font-weight:700;font-size:9px;">${r.lang}</span>
                  <div style="height:8px;background:rgba(0,40,80,0.7);border-radius:4px;overflow:hidden;" title="${r.what}">
                    <div style="height:100%;width:${wPct}%;background:linear-gradient(90deg,#00aaff,#00ffcc);border-radius:4px;"></div>
                  </div>
                  <span style="color:#00ffcc;text-align:right;font-weight:700;">${r.lines.toLocaleString()}</span>
                  <span style="color:#6688aa;text-align:right;font-size:8px;">${r.files}f</span>
                </div>`;
            }).join('')}
            <div style="margin-top:8px;padding-top:7px;border-top:1px solid rgba(0,200,255,0.22);display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px;font-size:9px;">
              <span style="color:#ffcc44;font-weight:700;">HAND-WRITTEN CODE: ${TALLY_TOTALS.codeLines.toLocaleString()} lines (${TALLY_TOTALS.codeFiles} files)</span>
              <span style="color:#88ccff;">GRAND TOTAL: <b>${TALLY_TOTALS.grand.toLocaleString()}</b> lines (${TALLY_TOTALS.grandFiles} files)</span>
            </div>
            <div style="color:#6688aa;font-size:7.8px;margin-top:4px;">
              Generated: ${TALLY_TOTALS.generated} · Docs: ${TALLY_TOTALS.docs.toLocaleString()} · Config/Data: ${TALLY_TOTALS.data.toLocaleString()} · Synced C99 kernel counted once (${TALLY_TOTALS.ue5SyncedC99} lines).
            </div>
          </div>

          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <div style="background:rgba(12,18,46,0.82);border:1px solid rgba(160,110,255,0.34);border-radius:8px;padding:8px 10px;">
              <div style="color:#cc99ff;font-size:8.2px;font-weight:700;letter-spacing:0.1em;margin-bottom:5px;">LIVE KERNELS (5 LANGUAGES)</div>
              <div style="display:flex;flex-wrap:wrap;gap:4px;">${langBadges}</div>
            </div>
            <div style="background:rgba(0,26,38,0.82);border:1px solid rgba(0,255,200,0.32);border-radius:8px;padding:8px 10px;font-size:8.2px;line-height:1.55;color:#99d8ee;">
              <div style="color:#00ffcc;font-weight:700;letter-spacing:0.1em;margin-bottom:3px;">LIVE DATA PACKS &amp; SOUNDTRACK</div>
              Formats: <b>.geo</b>(${ps.geo ? 'OK' : '—'}) · <b>.ndc</b>(${ps.ndc ? 'OK' : '—'}) · <b>.dxf</b>(${ps.dxf}) · <b>.doi</b>(${ps.doi}) · <b>.doa</b>(${ps.doa}) · <b>.wav</b> IR<br>
              Soundtrack: <b>${audioCount}</b> calm originals by Douglas P. Stoothoff + <b>${midiCount}</b> Baroque Moog pieces (${MUSIC_DB.length} total).
            </div>
          </div>
        </div>
      `;
    },
  },
];

// ─── Animated copyright cascade (Douglas P. Stoothoff signature kinetic rainbow wave) ───
const COPYRIGHT_TEXT = '\u00A9 2026 Douglas P. Stoothoff';

function buildCopyrightHTML() {
  const chars = COPYRIGHT_TEXT.split('');
  const stagger = 0.08;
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
      font-family: 'Orbitron', 'Segoe UI', system-ui, sans-serif;
      font-size: clamp(9px, 1.2vw, 12px);
      letter-spacing: 0.18em;
      margin: 2px 0 10px;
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
      50%      { transform: translateY(-4px); }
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

export class TitleScreen {
  constructor(opts = {}) {
    this._pageIdx = 0;
    this._overlay = null;
    this._keyHandler = null;
    this._resolve = null;
    this._onReplay = opts.onReplay || null;
  }

  getPageCount() { return PAGES.length; }
  getPageIndex() { return this._pageIdx; }

  goToPage(idx) {
    this._pageIdx = ((idx % PAGES.length) + PAGES.length) % PAGES.length;
    this._renderPage();
  }

  show() {
    injectCopyrightKeyframes();
    this._build();
    return new Promise((resolve) => {
      this._resolve = resolve;
    });
  }

  _build() {
    const existing = document.getElementById('tg-title-overlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'tg-title-overlay';
    overlay.style.cssText = `
      position:fixed; top:0; left:0; width:100%; height:100%;
      display:flex; flex-direction:column; align-items:center; justify-content:center;
      pointer-events:all; z-index:300;
      background: radial-gradient(ellipse at center, #001833 0%, #000010 65%, #000005 100%);
      font-family:'Orbitron','Segoe UI',system-ui,sans-serif;
      overflow-y:auto; padding:18px 14px 58px;
      transition:opacity 0.4s ease;
      opacity:0;
    `;
    overlay.innerHTML = `
      <div id="tg-title-text" style="
        font-size:clamp(20px,3.8vw,38px);
        font-weight:700; letter-spacing:0.2em;
        margin-bottom:2px; text-align:center;
        color:#00eeff; text-shadow:0 0 28px #00eeff, 0 0 54px rgba(0,180,255,0.4);
      ">⬡ TIDAL GENESIS ⬡</div>

      <div id="tg-copyright-host">${buildCopyrightHTML()}</div>
      <div id="tg-version-stamp" style="
        margin-top:-6px; margin-bottom:10px; text-align:center;
        font-size:9px; letter-spacing:0.22em; color:#6688aa; opacity:0.85;
      ">${GAME_VERSION} · PAGE <span id="tg-page-num">1 / ${PAGES.length}</span></div>

      <div id="tg-page-subtitle" style="
        font-size:clamp(9.5px,1.5vw,12px); color:#aa77ff;
        letter-spacing:0.16em; margin-bottom:14px;
        text-align:center; text-shadow:0 0 10px #aa77ff;
      "></div>

      <div id="tg-page-body" style="
        font-size:11px; color:#88ccff; text-align:center; line-height:1.8;
        letter-spacing:0.04em; max-width:700px; width:100%; margin-bottom:16px;
      "></div>

      <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;justify-content:center;">
        <button id="tg-begin-btn" style="
          background:rgba(0,80,160,0.92); border:2px solid #00eeff; border-radius:10px;
          padding:10px 30px; color:#00eeff; font-family:inherit;
          font-size:clamp(11px,1.6vw,14px); letter-spacing:0.18em; cursor:pointer;
          text-shadow:0 0 10px #00eeff; box-shadow:0 0 22px rgba(0,200,255,0.32);
          transition:all 0.14s ease; font-weight:700;
        ">BEGIN MISSION ▶</button>

        <div style="display:flex;align-items:center;gap:7px;">
          <button id="tg-prev-btn" aria-label="Previous page" style="
            background:rgba(0,20,50,0.88); border:1px solid rgba(0,200,255,0.38);
            border-radius:6px; padding:8px 11px; color:#88ccff; font-size:11px;
            cursor:pointer; font-family:inherit;
          ">◀</button>
          <div id="tg-dots" style="display:flex;gap:6px;align-items:center;"></div>
          <button id="tg-next-btn" aria-label="Next page" style="
            background:rgba(0,20,50,0.88); border:1px solid rgba(0,200,255,0.38);
            border-radius:6px; padding:8px 11px; color:#00eeff; font-size:11px;
            cursor:pointer; font-family:inherit;
          ">X  ▶</button>
        </div>
      </div>

      <div style="
        position:fixed; bottom:36px; left:50%; transform:translateX(-50%);
        color:#446688; font-size:8px; letter-spacing:0.14em; pointer-events:none; white-space:nowrap;
      ">PRESS <span style="color:#00eeff">ENTER</span> TO BEGIN &nbsp;·&nbsp;
         <span style="color:#00eeff">X / ← →</span> OR CLICK DOTS TO BROWSE ALL ${PAGES.length} BRIEFING PAGES</div>
    `;

    document.body.appendChild(overlay);
    this._overlay = overlay;

    const begin = overlay.querySelector('#tg-begin-btn');
    begin.addEventListener('mouseenter', () => {
      begin.style.background = 'rgba(0,140,240,0.95)';
      begin.style.boxShadow  = '0 0 30px rgba(0,220,255,0.55)';
    });
    begin.addEventListener('mouseleave', () => {
      begin.style.background = 'rgba(0,80,160,0.92)';
      begin.style.boxShadow  = '0 0 22px rgba(0,200,255,0.32)';
    });
    begin.addEventListener('click', () => this._begin(null));

    overlay.querySelector('#tg-next-btn').addEventListener('click', () => this._cyclePage(+1));
    overlay.querySelector('#tg-prev-btn').addEventListener('click', () => this._cyclePage(-1));

    this._keyHandler = (e) => {
      if (e.key === 'Enter') { e.preventDefault(); this._begin(null); }
      else if (e.key === 'x' || e.key === 'X' || e.key === 'ArrowRight') { e.preventDefault(); this._cyclePage(+1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); this._cyclePage(-1); }
    };
    document.addEventListener('keydown', this._keyHandler);

    // Refresh final page badges once async WASM / polyasset finishes loading
    const refreshIfLive = () => { if (this._overlay) this._renderPage(); };
    window.addEventListener('tidal-wasm-ready', refreshIfLive, { once: true });

    this._renderPage();
    requestAnimationFrame(() => { if (overlay) overlay.style.opacity = '1'; });
  }

  _cyclePage(delta) {
    this._pageIdx = (this._pageIdx + delta + PAGES.length) % PAGES.length;
    this._renderPage();
  }

  _renderPage() {
    const page = PAGES[this._pageIdx];
    if (!page || !this._overlay) return;

    const titleEl    = this._overlay.querySelector('#tg-title-text');
    const subtitleEl = this._overlay.querySelector('#tg-page-subtitle');
    const bodyEl     = this._overlay.querySelector('#tg-page-body');
    const numEl      = this._overlay.querySelector('#tg-page-num');

    if (numEl) numEl.textContent = `${this._pageIdx + 1} / ${PAGES.length}`;
    titleEl.textContent = page.title;
    titleEl.style.color = page.titleColor;
    titleEl.style.textShadow = `0 0 26px ${page.titleColor}, 0 0 48px ${page.titleColor}55`;
    subtitleEl.textContent = page.subtitle;
    subtitleEl.style.color = page.id === 'title' ? '#aa77ff' : '#88b8dd';

    bodyEl.innerHTML = page.buildBody();
    if (typeof page.afterRender === 'function') page.afterRender(this._overlay, this);
    this._renderDots();
  }

  _renderDots() {
    const dots = this._overlay.querySelector('#tg-dots');
    if (!dots) return;
    dots.innerHTML = PAGES.map((p, i) => `
      <button class="tg-dot-btn" data-dot="${i}" title="${i + 1}. ${p.dotTitle}" style="
        width:${i === this._pageIdx ? '18px' : '8px'}; height:8px; border-radius:4px;
        border:none; padding:0; cursor:pointer;
        background:${i === this._pageIdx ? '#00eeff' : 'rgba(0,200,255,0.32)'};
        box-shadow:${i === this._pageIdx ? '0 0 8px #00eeff' : 'none'};
        transition:all 0.2s;
      "></button>
    `).join('');
    dots.querySelectorAll('.tg-dot-btn').forEach(btn => {
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        this.goToPage(parseInt(btn.dataset.dot, 10));
      });
    });
  }

  _triggerReplay(cfg) {
    if (this._onReplay) this._onReplay(cfg);
    this._begin({ replayConfig: cfg });
  }

  _begin(result) {
    if (!this._overlay) return;
    if (this._keyHandler) {
      document.removeEventListener('keydown', this._keyHandler);
      this._keyHandler = null;
    }
    const ov = this._overlay;
    ov.style.opacity = '0';
    setTimeout(() => {
      if (ov) ov.remove();
      this._overlay = null;
      if (this._resolve) {
        const r = this._resolve;
        this._resolve = null;
        r(result);
      }
    }, 360);
  }
}
