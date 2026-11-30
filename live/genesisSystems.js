// live/genesisSystems.js — Tidal Genesis v4.00
// Inter-linked Narrative (M.S.V. Thalassa Panspermia Survey), Genesis Evolution Traits,
// 12 Wired Achievements (8 UE5 TidalAchievements.csv parity + 4 Genesis milestones),
// Multi-Slot Save Persistence (Web localStorage + Electron IPC), & Flight Recorder!

import { polyasset } from './polyasset/loader.js';

const SAVE_STORAGE_KEY = 'tidal_genesis_archive_v4';

// ── 12 Achievements (first 8 mirror ue5/datatables/TidalAchievements.csv 1:1!) ──
export const ACHIEVEMENTS = [
  { id: 'ACH_FIRST_COLONY',      bit: 0,  title: 'Homestead',           desc: 'Plant your first colony.', threshold: 1 },
  { id: 'ACH_PERFECT_ROUND',     bit: 1,  title: 'Not One Lost',        desc: 'Finish a round with 95%+ survival.', threshold: 95 },
  { id: 'ACH_CARVE_PASSAGE',     bit: 2,  title: 'Through The Mountain',desc: 'Guide a critter through a continent via a carved channel.', threshold: 1 },
  { id: 'ACH_DAM_SHELTER',       bit: 3,  title: 'Lee Side',            desc: 'Shelter 10 critters behind dams in one round.', threshold: 10 },
  { id: 'ACH_BACKLASH_SURVIVOR', bit: 4,  title: 'Power Has A Price',   desc: 'Trigger 5 backlash breaks and still finish the round at 70%+.', threshold: 5 },
  { id: 'ACH_TIDAL_MASTERY',     bit: 5,  title: 'Tidal Master',        desc: 'Earn the TIDAL MASTERY three-star rating.', threshold: 3 },
  { id: 'ACH_GAS_STEWARD',       bit: 6,  title: 'Belt Runner',         desc: 'Complete a gas giant session (2+ rounds) without a single irradiation death.', threshold: 0 },
  { id: 'ACH_ENGINEER_ECONOMY',  bit: 7,  title: 'Blue Chip Steward',   desc: 'Earn 1500 credits in one session.', threshold: 1500 },
  // 4 New v4.00 Genesis Milestones
  { id: 'ACH_SYZYGY_SENTINEL',   bit: 8,  title: 'Syzygy Sentinel',     desc: 'Weather a multi-moon Spring-Tide Syzygy surge without losing your colony.', threshold: 1 },
  { id: 'ACH_BASTION_ARCHITECT', bit: 9,  title: 'Bastion Architect',   desc: 'Upgrade a hatchery colony to Tier 3 BASTIONED.', threshold: 3 },
  { id: 'ACH_GENESIS_ASCENT',    bit: 10, title: 'Tidal Genesis',       desc: 'Guide an extremophile lineage through Round 5 Genesis Ascension.', threshold: 5 },
  { id: 'ACH_SEED_CARTOGRAPHER', bit: 11, title: 'Cartographer of Tides', desc: 'Launch a deterministic seed-replay expedition.', threshold: 1 },
];

// ── 9 Genesis Evolution Traits (chosen between rounds — wired into Rust WASM + AI!) ──
export const EVOLUTION_TRAITS = [
  { id: 'thermal_fins',     bit: 0, icon: '🌡', name: 'Thermal Fin Membranes',  branch: 'Survival',   desc: '-22% scorch & freeze lethality across non-gas worlds (Rust WASM shield).' },
  { id: 'baro_carapace',    bit: 1, icon: '🫧', name: 'Baro-Flex Carapace',     branch: 'Survival',   desc: '-25% pressure crush & implosion lethality on Gas Giants (Rust WASM).' },
  { id: 'rad_sheath',       bit: 2, icon: '☢',  name: 'Radiotrophic Sheath',    branch: 'Survival',   desc: '-35% Van Allen radiation lethality in high-altitude belts (Rust WASM).' },
  { id: 'hydro_stream',     bit: 3, icon: '🌊', name: 'Hydro-Streamlining',     branch: 'Mobility',   desc: '+22% channel swim & flee velocity; smoother bends around continents.' },
  { id: 'magneto_homing',   bit: 4, icon: '🧭', name: 'Magneto-Sensing',        branch: 'Mobility',   desc: '+30% attraction range toward colonies & carved passages.' },
  { id: 'symbiotic_shell',  bit: 5, icon: '🏛', name: 'Symbiotic Shell',        branch: 'Resilience', desc: '-15% all hazard lethality AND +20% colony hatchery credit yield.' },
  { id: 'herd_cohesion',    bit: 6, icon: '🧠', name: 'Neural Herd Cohesion',   branch: 'Resilience', desc: '+45% morale recovery rate and -30% witness panic shock.' },
  { id: 'vent_foragers',    bit: 7, icon: '✨', name: 'Bathymetric Foragers',   branch: 'Economy',    desc: 'Food blooms near thermal vents grant +25 credits & calm nearby critters.' },
  { id: 'tidal_foresight',  bit: 8, icon: '🔭', name: 'Orbital Foresight',      branch: 'Resilience', desc: '-35% critter reaction delay when Syzygy or solar flares begin.' },
];

// ── M.S.V. Thalassa In-Fiction Expedition Logs (inter-linking every rule & world) ──
export const EXPEDITION_LOGS = [
  {
    id: 'log_premise',
    title: '01 · M.S.V. THALASSA — THE GENESIS THRESHOLD',
    unlockHint: 'Available from mission start',
    body: 'Most life in the galaxy dies before it learns to swim. Around eccentric multi-moon worlds, tidal kneading keeps subsurface oceans and cloud-bands liquid — yet those same tides drag lethal solar heat, cryogenic night, and Van Allen belts across every habitat. As Tidal Shepherd AI aboard M.S.V. Thalassa, you sculpt temporary flow channels, dams, gates, pumps, and shielded hatcheries until a fragile lineage evolves enough traits to survive the tides unaided — achieving Tidal Genesis.',
  },
  {
    id: 'log_paradox',
    title: '02 · THE HYDRO-SCULPTOR POWER PARADOX',
    unlockHint: 'Available from mission start',
    body: 'Why does raising Power (1–5) make survival HARDER? Your orbital beam injects real tidal shear into the crust. Higher power forces richer geothermal upwelling into blooms — triggering explosive population booms (more mouths to keep above 30% survival!) while destabilizing the tidal envelope and fracturing adjacent structures via seismic backlash. Gentle precision beats brute force.',
  },
  {
    id: 'log_syzygy',
    title: '03 · KEPLERIAN SYZYGY & SOLAR CLASSES',
    unlockHint: 'Available from mission start',
    body: 'Every star class obeys real thermodynamics: Red Dwarfs expand the freeze zone; Blue Hypergiants and Red Giants push the scorch terminator deep; White Dwarfs flicker unpredictably; Neutron Pulsars fire periodic gamma sweeps. When two or more moons align with the star (Syzygy), their P2 tidal bulges stack into a Spring-Tide Surge. Watch the 8-second Orbital Forecast and reinforce dams before the crest arrives.',
  },
  {
    id: 'log_networks',
    title: '04 · INFRASTRUCTURE AS EVOLUTIONARY MEMORY',
    unlockHint: 'Unlocks when first colony is planted',
    reqAch: 'ACH_FIRST_COLONY',
    body: 'Connected channels, gates, and pumps self-orient toward the nearest hatchery colony. Across a session, critters build engineering affinity — trusting your channels more with every structure placed. Upgrading a network to IMPROVED or PREMIUM transforms simple troughs into high-velocity rescue arteries, while dams create sheltered lee-side pockets against tidal extremes.',
  },
  {
    id: 'log_continents',
    title: '05 · CARVING CORRIDORS THROUGH CONTINENTS',
    unlockHint: 'Unlocks on Through The Mountain',
    reqAch: 'ACH_CARVE_PASSAGE',
    body: 'On Shard World, Archipelago, Lava Shelf, and Dustlands, physical rock/crystal/magma barriers slow and deflect fleeing critters. Laying a Channel or Gate through a continent footprint carves a luminous Conduit Passage — neutralizing the barrier drag and pulling threatened swarms cleanly through the mountain.',
  },
  {
    id: 'log_ascension',
    title: '06 · GENESIS ASCENSION (ROUND 5+)',
    unlockHint: 'Unlocks on Tidal Genesis',
    reqAch: 'ACH_GENESIS_ASCENT',
    body: 'Once an extremophile lineage survives five complete tidal cycles and accumulates four evolutionary adaptations, its genome locks in tidal self-regulation. M.S.V. Thalassa logs the world as self-sustaining — you may claim your Genesis Victory or continue Endless Stewardship for Hall of Fame mastery.',
  },
  {
    id: 'log_biomes',
    title: '07 · EIGHT EXO-WORLD REGIMES & HULL REPAIR',
    unlockHint: 'Available from mission start',
    body: 'Every exo-world obeys distinct planetary physics: Cryo Ocean thermal rifts calm Glaciels; Shard World tidal fractures shift crystal spires; Archipelago floods island passages at high tide and forms rim tide-pools at low tide; Lava Shelf surges magma while Igniforms resist heat yet dread cryogenic cold; Dustlands forces Burrowers to bridge exposed rock between blowhole vents; Jovian Ribbon whips alternating ammonia jet streams & lightning blooms; Neptunian Veil twists sheltering storm vortices poleward under diamond rain; Chromatic Giant scrambles Plasmidia coherence during magnetic shear.',
  },
];

class GenesisArchive {
  constructor() {
    this.data = this._load();
    this.flightLog = [];
    this._toastQueue = [];
    this._toastBusy = false;
    // Per-session live tracking (reset on new session)
    this.resetSession();
  }

  _defaultData() {
    return {
      version: '4.50',
      unlockedAch: {},        // id -> timestamp
      worldMastery: {},       // worldId -> { bestStars, bestScore, bestRound, runs }
      totalRuns: 0,
      totalAscensions: 0,
      savedRun: null,         // active mid-session checkpoint (worldId, solarId, seed, difficulty, round, score, credits, traits)
    };
  }

  _load() {
    try {
      let raw = null;
      if (typeof window !== 'undefined' && window.dpsDesktop && typeof window.dpsDesktop.loadSync === 'function') {
        raw = window.dpsDesktop.loadSync();
      }
      if (!raw && typeof localStorage !== 'undefined') {
        raw = localStorage.getItem(SAVE_STORAGE_KEY);
      }
      if (raw) {
        const parsed = JSON.parse(raw);
        return { ...this._defaultData(), ...parsed };
      }
    } catch (_) {}
    return this._defaultData();
  }

  save() {
    try {
      const str = JSON.stringify(this.data);
      if (typeof localStorage !== 'undefined') localStorage.setItem(SAVE_STORAGE_KEY, str);
      if (typeof window !== 'undefined' && window.dpsDesktop && typeof window.dpsDesktop.saveSync === 'function') {
        window.dpsDesktop.saveSync(str);
      }
    } catch (_) {}
  }

  resetSession() {
    this.sessionTraits = [];         // array of EVOLUTION_TRAITS ids
    this.sessionTraitMask = 0;       // bitmask fed straight to Rust WASM!
    this.roundDamSheltered = new Set();
    this.roundBacklashCount = 0;
    this.sessionIrradiationDeaths = 0;
    this.sessionSyzygySurvived = 0;
    this.sessionCarvedPassages = 0;
    this.flightLog = [];
  }

  logEvent(kind, detail = '') {
    this.flightLog.push({ t: Math.round(performance.now()), kind, detail });
    if (this.flightLog.length > 140) this.flightLog.shift();
  }

  addTrait(traitId) {
    const tr = EVOLUTION_TRAITS.find(t => t.id === traitId);
    if (!tr || this.sessionTraits.includes(traitId)) return false;
    this.sessionTraits.push(traitId);
    this.sessionTraitMask |= (1 << tr.bit);
    this.logEvent('evolution', tr.name);
    return true;
  }

  hasTrait(traitId) {
    return this.sessionTraits.includes(traitId);
  }

  // Pick 3 relevant unowned evolution traits for between-round Genesis Mutation choice
  rollTraitChoices(worldType, rngFn) {
    const pool = EVOLUTION_TRAITS.filter(t => {
      if (this.sessionTraits.includes(t.id)) return false;
      // Don't offer gas-only traits on non-gas worlds, or thermal-only on gas worlds
      if (!worldType?.isGasGiant && (t.id === 'baro_carapace' || t.id === 'rad_sheath')) return false;
      if (worldType?.isGasGiant && t.id === 'thermal_fins') return false;
      return true;
    });
    const out = [];
    const copy = [...pool];
    const r = rngFn || Math.random;
    while (out.length < 3 && copy.length > 0) {
      const idx = Math.floor(r() * copy.length);
      out.push(copy.splice(idx, 1)[0]);
    }
    return out;
  }

  getAchievementMask() {
    let mask = 0;
    for (const a of ACHIEVEMENTS) {
      if (this.data.unlockedAch[a.id]) mask |= (1 << a.bit);
    }
    return mask;
  }

  getUnlockedCount() {
    const K = typeof window !== 'undefined' ? window.TIDAL_KERNEL : null;
    const mask = this.getAchievementMask();
    return K && K.popcount12 ? K.popcount12(mask) : Object.keys(this.data.unlockedAch).length;
  }

  unlock(achId) {
    const ach = ACHIEVEMENTS.find(a => a.id === achId);
    if (!ach || this.data.unlockedAch[achId]) return false;
    this.data.unlockedAch[achId] = Date.now();
    this.save();
    this.logEvent('achievement', ach.title);
    this._enqueueToast(ach);
    if (typeof window !== 'undefined' && window._audioSystem && window._audioSystem.playOrnament) {
      window._audioSystem.playOrnament('achievement');
    }
    return true;
  }

  recordRunEnd(worldId, stars, score, rounds) {
    this.data.totalRuns = (this.data.totalRuns || 0) + 1;
    if (rounds >= 5) this.data.totalAscensions = (this.data.totalAscensions || 0) + 1;
    const cur = this.data.worldMastery[worldId] || { bestStars: 0, bestScore: 0, bestRound: 0, runs: 0 };
    cur.bestStars = Math.max(cur.bestStars, stars || 0);
    cur.bestScore = Math.max(cur.bestScore, score || 0);
    cur.bestRound = Math.max(cur.bestRound, rounds || 0);
    cur.runs++;
    this.data.worldMastery[worldId] = cur;
    this.data.savedRun = null;
    this.save();
  }

  saveCheckpoint(payload) {
    this.data.savedRun = { ...payload, savedAt: Date.now() };
    this.save();
  }

  getSavedRun() {
    return this.data.savedRun || null;
  }

  clearSavedRun() {
    this.data.savedRun = null;
    this.save();
  }

  _enqueueToast(ach) {
    if (typeof document === 'undefined') return;
    this._toastQueue.push(ach);
    if (!this._toastBusy) this._drainToast();
  }

  _drainToast() {
    if (!this._toastQueue.length) { this._toastBusy = false; return; }
    this._toastBusy = true;
    const ach = this._toastQueue.shift();
    let el = document.getElementById('tg-ach-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'tg-ach-toast';
      el.style.cssText = `
        position:fixed; top:126px; left:50%; transform:translateX(-50%) translateY(-10px);
        z-index:380; pointer-events:none; opacity:0; transition:all 0.3s ease;
        background:rgba(0,18,44,0.96); border:2px solid #ffcc44; border-radius:10px;
        padding:8px 16px; display:flex; align-items:center; gap:10px;
        box-shadow:0 0 24px rgba(255,200,50,0.45); font-family:'Orbitron',sans-serif;
      `;
      document.body.appendChild(el);
    }
    const sealUrl = polyasset.getSealDataUrl(ach.bit);
    const imgHtml = sealUrl ? `<img src="${sealUrl}" width="26" height="26" style="image-rendering:pixelated;border-radius:4px;" alt="">` : '<span style="font-size:20px;">🏆</span>';
    el.innerHTML = `
      ${imgHtml}
      <div>
        <div style="color:#ffcc44;font-size:8px;letter-spacing:0.16em;">ACHIEVEMENT UNLOCKED</div>
        <div style="color:#ffffff;font-size:11px;font-weight:700;letter-spacing:0.08em;">${ach.title}</div>
        <div style="color:#88bbdd;font-size:8.5px;">${ach.desc}</div>
      </div>
    `;
    requestAnimationFrame(() => {
      el.style.opacity = '1';
      el.style.transform = 'translateX(-50%) translateY(0)';
    });
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transform = 'translateX(-50%) translateY(-10px)';
      setTimeout(() => this._drainToast(), 350);
    }, 3200);
  }
}

export const genesisArchive = new GenesisArchive();
if (typeof window !== 'undefined') window.TIDAL_ARCHIVE = genesisArchive;
