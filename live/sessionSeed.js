// ========================
// Session Seed — Tidal Genesis v4.00 (Deterministic & Reseedable Seed Replay §4.3)
// Powered by Rust WASM seed_step / Mulberry32 twin for 100% reproducible worlds & runs.
// ========================
import * as THREE from 'three';
import { CONFIG } from './config.js';

let _currentSeed = Math.floor(Math.random() * 0xFFFFFFFF) >>> 0;
let _state = _currentSeed >>> 0;
let _wasExplicitSeed = false;

export let SESSION_SEED = _currentSeed;

function stepState() {
  const K = typeof window !== 'undefined' ? window.TIDAL_KERNEL : null;
  _state = (_state + 0x6D2B79F5) >>> 0;
  if (K && typeof K.seed_step === 'function') {
    // Pass pre-incremented state? Note rust_seed_step adds 0x6D2B79F5 internally;
    // keep exact mulberry32 sequence identical whether wasm or js runs:
    const prev = ((_state - 0x6D2B79F5) >>> 0);
    return (K.seed_step(prev) >>> 0) / 4294967296;
  }
  let t = Math.imul(_state ^ (_state >>> 15), 1 | _state);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function rng() {
  return stepState();
}

export function parseSeedInput(raw) {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim().toUpperCase();
  if (!s) return null;
  // Format like "YEL-A1B2C3D4" or "A1B2C3D4"
  const hexMatch = s.match(/^(?:[A-Z]{2,4}-)?([0-9A-F]{1,8})$/);
  if (hexMatch) {
    return (parseInt(hexMatch[1], 16) >>> 0);
  }
  // Arbitrary phrase -> deterministic FNV-1a 32-bit hash
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function reseed(seedVal, isExplicit = false) {
  const parsed = typeof seedVal === 'number'
    ? (seedVal >>> 0)
    : (parseSeedInput(seedVal) ?? (Math.floor(Math.random() * 0xFFFFFFFF) >>> 0));
  _currentSeed = parsed;
  _state = parsed;
  SESSION_SEED = parsed;
  _wasExplicitSeed = Boolean(isExplicit);
  return _currentSeed;
}

export function getSessionSeed() {
  return _currentSeed >>> 0;
}

export function wasExplicitSeed() {
  return _wasExplicitSeed;
}

export function formatSeedCode(solarName = 'SOL', seedNum = _currentSeed) {
  const prefix = (solarName || 'SOL').replace(/[^A-Za-z]/g, '').substring(0, 3).toUpperCase().padEnd(3, 'X');
  return `${prefix}-${(seedNum >>> 0).toString(16).toUpperCase().padStart(8, '0')}`;
}

// ── Solar Types (NOW genuinely drive physics via planet.getEffectiveTemp!) ──
export const SOLAR_TYPES = [
  {
    name: 'Yellow Dwarf',
    subtitle: 'G-type — Balanced Terminator',
    color: [1.0, 0.95, 0.75],
    glowColor: 0xffee88,
    lightColor: 0xffeeaa,
    burnIntensity: 1.0,
    burnColor: [1.0, 0.34, 0.0],
    freezeColor: [0.0, 0.27, 0.67],
    atmosphereColor: 0x001133,
    difficulty: 1.0,
    description: 'Balanced insolation. Predictable dusk/dawn safe band.',
  },
  {
    name: 'Red Giant',
    subtitle: 'K/M Giant — Deep Scorch Swells',
    color: [1.0, 0.3, 0.05],
    glowColor: 0xff3300,
    lightColor: 0xff6622,
    burnIntensity: 2.2,
    burnColor: [1.0, 0.1, 0.0],
    freezeColor: [0.05, 0.0, 0.3],
    atmosphereColor: 0x220400,
    difficulty: 1.8,
    description: 'Massive scorching hemisphere with slow thermal swells. Shift refuges nightward.',
  },
  {
    name: 'Blue Hypergiant',
    subtitle: 'O-type — Extreme UV Burn',
    color: [0.5, 0.7, 1.0],
    glowColor: 0x88aaff,
    lightColor: 0xaaccff,
    burnIntensity: 3.0,
    burnColor: [0.6, 0.6, 1.0],
    freezeColor: [0.0, 0.0, 0.5],
    atmosphereColor: 0x000033,
    difficulty: 2.5,
    description: 'Blistering UV flux pushes the burn zone deep. Only twilight corridors endure.',
  },
  {
    name: 'Red Dwarf',
    subtitle: 'M-type — Cool & Glacial',
    color: [1.0, 0.2, 0.1],
    glowColor: 0xff2200,
    lightColor: 0xdd4411,
    burnIntensity: 0.55,
    burnColor: [0.8, 0.15, 0.05],
    freezeColor: [0.0, 0.1, 0.5],
    atmosphereColor: 0x100000,
    difficulty: 0.7,
    description: 'Dim warmth. The cryogenic freeze zone dominates — hug the sunward terminator.',
  },
  {
    name: 'White Dwarf',
    subtitle: 'Degenerate — Erratic Flares',
    color: [0.95, 0.98, 1.0],
    glowColor: 0xeeeeff,
    lightColor: 0xffffff,
    burnIntensity: 1.6,
    burnColor: [1.0, 1.0, 0.9],
    freezeColor: [0.1, 0.1, 0.4],
    atmosphereColor: 0x050510,
    difficulty: 1.4,
    description: 'Flickering stellar flares rattle the terminator unpredictably.',
  },
  {
    name: 'Neutron Pulsar',
    subtitle: 'Exotic — Periodic Gamma Sweeps',
    color: [0.7, 1.0, 0.9],
    glowColor: 0x44ffcc,
    lightColor: 0x88ffee,
    burnIntensity: 2.8,
    burnColor: [0.2, 1.0, 0.7],
    freezeColor: [0.0, 0.15, 0.3],
    atmosphereColor: 0x001a10,
    difficulty: 3.0,
    description: 'Periodic gamma-ray surges spike heat & radiation every ~14s. Build bastions!',
  },
];

export function randomiseMoon(index, r = rng) {
  const idx = Math.max(0, Math.min((CONFIG.MOON_COUNT || 6) - 1, index | 0));
  const inclinationX = (r() * 2 - 1) * Math.PI * 0.94;
  const inclinationY = r() * Math.PI * 2;
  const inclinationZ = (r() * 2 - 1) * Math.PI * 0.94;
  const retrograde = r() < 0.35 ? -1 : 1;
  const eccentricity = r() * 0.42;
  const spinTiltX = (r() * 2 - 1) * Math.PI;
  const spinTiltZ = (r() * 2 - 1) * Math.PI;
  const spinSpeed = (r() * 1.5 + 0.1) * retrograde;
  const isTumbling = r() < 0.3;
  const tumbleX = isTumbling ? (r() * 2 - 1) * 2.0 : 0;
  const tumbleZ = isTumbling ? (r() * 2 - 1) * 2.0 : 0;
  const startAngle = r() * Math.PI * 2;
  // Ground orbital radii, masses, sizes, speeds & tint palette on canonical CONFIG.MOON_* arrays
  const cfgRad   = (CONFIG.MOON_RADII  && CONFIG.MOON_RADII[idx])  || (5 + idx * 3);
  const cfgMass  = (CONFIG.MOON_MASSES && CONFIG.MOON_MASSES[idx]) || 0.5;
  const cfgSize  = (CONFIG.MOON_SIZES  && CONFIG.MOON_SIZES[idx])  || 0.5;
  const cfgSpeed = (CONFIG.MOON_SPEEDS && CONFIG.MOON_SPEEDS[idx]) || 0.25;
  const cfgCol   = (CONFIG.MOON_COLORS && CONFIG.MOON_COLORS[idx]) || '#cc88ff';

  const baseRadius = CONFIG.PLANET_RADIUS + 4.0 + cfgRad * 1.65;
  const orbitRadius = baseRadius + (r() - 0.5) * 3.2;
  const mass = Math.max(0.22, cfgMass * (0.75 + r() * 0.65));
  const size = Math.max(0.25, cfgSize * (0.78 + r() * 0.52));
  const speed = Math.max(0.12, cfgSpeed * (0.72 + r() * 0.58)) * retrograde;
  const baseC = new THREE.Color(cfgCol);
  const hsl = {};
  baseC.getHSL(hsl);
  const c = new THREE.Color().setHSL(
    (hsl.h + (r() - 0.5) * 0.14 + 1) % 1,
    Math.min(1, Math.max(0.48, hsl.s + (r() - 0.5) * 0.18)),
    Math.min(0.84, Math.max(0.50, hsl.l + (r() - 0.5) * 0.14))
  );
  const color = `#${c.getHexString()}`;

  return {
    inclinationX, inclinationY, inclinationZ,
    eccentricity, spinTiltX, spinTiltZ, spinSpeed,
    isTumbling, tumbleX, tumbleZ,
    startAngle, orbitRadius, mass, size, speed, color,
    retrograde, index: idx,
  };
}

export function randomPlanetTilt(r = rng) {
  const presets = [
    () => (r() * 0.5),
    () => (r() * 0.6 + 0.4),
    () => (r() * 0.8 + 0.8),
    () => (r() * 0.5 + 1.2),
  ];
  return presets[Math.floor(r() * presets.length)]();
}

export function pickSolarType(r = rng) {
  return SOLAR_TYPES[Math.floor(r() * SOLAR_TYPES.length)];
}

export function randomRotationSpeed(r = rng) {
  const base = CONFIG.PLANET_ROTATION_SPEED || 0.008;
  const mults = [0.45, 0.75, 1.15, 1.85, 3.0];
  return base * mults[Math.floor(r() * mults.length)] * (0.75 + r() * 0.5);
}

export function randomMoonCount(r = rng) {
  const maxMoons = Math.max(1, Math.min(6, CONFIG.MOON_COUNT || 6));
  const weights = [0.05, 0.15, 0.25, 0.25, 0.18, 0.12].slice(0, maxMoons);
  const sum = weights.reduce((a, b) => a + b, 0) || 1;
  const roll = r() * sum;
  let acc = 0;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i];
    if (roll < acc) return i + 1;
  }
  return maxMoons;
}
