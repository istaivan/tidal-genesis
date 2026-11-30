// ========================
// Session Seed — every run is unique
// ========================
import * as THREE from 'three';

// Seeded PRNG (mulberry32) so we can reproduce a session from its seed
function mulberry32(seed) {
  return function() {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// Generate a fresh seed each session
export const SESSION_SEED = Math.floor(Math.random() * 0xFFFFFFFF);
export const rng = mulberry32(SESSION_SEED);

// ── Solar Types ─────────────────────────────────────────
export const SOLAR_TYPES = [
  {
    name: 'Yellow Dwarf',
    subtitle: 'G-type — Moderate',
    color: [1.0, 0.95, 0.75],
    glowColor: 0xffee88,
    lightColor: 0xffeeaa,
    burnIntensity: 1.0,
    burnColor: [1.0, 0.34, 0.0],   // orange-red
    freezeColor: [0.0, 0.27, 0.67],
    atmosphereColor: 0x001133,
    difficulty: 1.0,
    description: 'Standard conditions. Tides are manageable.',
  },
  {
    name: 'Red Giant',
    subtitle: 'K/M giant — Scorching',
    color: [1.0, 0.3, 0.05],
    glowColor: 0xff3300,
    lightColor: 0xff6622,
    burnIntensity: 2.2,
    burnColor: [1.0, 0.1, 0.0],    // deep crimson
    freezeColor: [0.05, 0.0, 0.3],
    atmosphereColor: 0x220400,
    difficulty: 1.8,
    description: 'Intense radiation. Burn zone is massive. Survive!',
  },
  {
    name: 'Blue Hypergiant',
    subtitle: 'O-type — Extreme UV',
    color: [0.5, 0.7, 1.0],
    glowColor: 0x88aaff,
    lightColor: 0xaaccff,
    burnIntensity: 3.0,
    burnColor: [0.6, 0.6, 1.0],    // ultraviolet blue-white
    freezeColor: [0.0, 0.0, 0.5],
    atmosphereColor: 0x000033,
    difficulty: 2.5,
    description: 'Lethal UV radiation. Only the deepest liquid survives.',
  },
  {
    name: 'Red Dwarf',
    subtitle: 'M-type — Cool & Dim',
    color: [1.0, 0.2, 0.1],
    glowColor: 0xff2200,
    lightColor: 0xdd4411,
    burnIntensity: 0.55,
    burnColor: [0.8, 0.15, 0.05],
    freezeColor: [0.0, 0.1, 0.5],
    atmosphereColor: 0x100000,
    difficulty: 0.6,
    description: 'Gentle star. The freeze zone is your bigger enemy.',
  },
  {
    name: 'White Dwarf',
    subtitle: 'Degenerate — Erratic',
    color: [0.95, 0.98, 1.0],
    glowColor: 0xeeeeff,
    lightColor: 0xffffff,
    burnIntensity: 1.6,
    burnColor: [1.0, 1.0, 0.9],    // blinding white
    freezeColor: [0.1, 0.1, 0.4],
    atmosphereColor: 0x050510,
    difficulty: 1.4,
    description: 'Flickering output. Danger zones shift unpredictably.',
  },
  {
    name: 'Neutron Pulsar',
    subtitle: 'Exotic — Pulsed radiation',
    color: [0.7, 1.0, 0.9],
    glowColor: 0x44ffcc,
    lightColor: 0x88ffee,
    burnIntensity: 2.8,
    burnColor: [0.2, 1.0, 0.7],    // green-teal death rays
    freezeColor: [0.0, 0.15, 0.3],
    atmosphereColor: 0x001a10,
    difficulty: 3.0,
    description: 'Pulsed gamma bursts. Safe windows are brief.',
  },
];

// ── Moon Randomisation ───────────────────────────────────
// Returns a fully randomised moon configuration for one moon
export function randomiseMoon(index, r) {
  // Radical ecliptic inclinations: up to ±85° (nearly polar orbits possible)
  const inclinationX = (r() * 2 - 1) * Math.PI * 0.94;  // ±170°
  const inclinationY = r() * Math.PI * 2;                  // full azimuth
  const inclinationZ = (r() * 2 - 1) * Math.PI * 0.94;

  // Retrograde? (negative speed)
  const retrograde = r() < 0.35 ? -1 : 1;

  // Eccentric orbit (simulate with varying radius per angle — stored as amplitude)
  const eccentricity = r() * 0.45; // 0 = circular, 0.45 = quite elliptical

  // Axial tilt of moon's own spin
  const spinTiltX = (r() * 2 - 1) * Math.PI;
  const spinTiltZ = (r() * 2 - 1) * Math.PI;
  const spinSpeed = (r() * 1.5 + 0.1) * retrograde;

  // Tumble state: some moons wobble chaotically
  const isTumbling = r() < 0.3;
  const tumbleX = isTumbling ? (r() * 2 - 1) * 2.0 : 0;
  const tumbleZ = isTumbling ? (r() * 2 - 1) * 2.0 : 0;

  // Starting phase
  const startAngle = r() * Math.PI * 2;

  // Orbit radius: well outside the planet (radius 18), scale by index
  const baseRadius = 26 + index * 7.0;
  const orbitRadius = baseRadius + (r() - 0.5) * 4.0;

  // Mass: affects tidal strength
  const mass = 0.2 + r() * 0.9;

  // Visual size
  const size = 0.25 + r() * 0.7;

  // Speed: ensures all moons visibly orbit — minimum 0.15 rad/s
  const speed = (0.15 + r() * 0.55) * retrograde;

  // Color: exotic palette
  const hue = r();
  const sat = 0.5 + r() * 0.5;
  const lum = 0.5 + r() * 0.35;
  const c = new THREE.Color().setHSL(hue, sat, lum);
  const color = `#${c.getHexString()}`;

  return {
    inclinationX, inclinationY, inclinationZ,
    eccentricity, spinTiltX, spinTiltZ, spinSpeed,
    isTumbling, tumbleX, tumbleZ,
    startAngle, orbitRadius, mass, size, speed, color,
    retrograde, index,
  };
}

// ── Planet Axial Tilt ────────────────────────────────────
export function randomPlanetTilt(r) {
  // Some planets have wild axial tilts (Uranus-style 90°+)
  const presets = [
    () => (r() * 0.5),                           // mild: 0–29°
    () => (r() * 0.6 + 0.4),                     // medium: 23–57°
    () => (r() * 0.8 + 0.8),                     // high: 46–91°
    () => (r() * 0.5 + 1.2),                     // extreme: 69–97°
  ];
  return presets[Math.floor(r() * presets.length)]();
}

// ── Pick solar type ──────────────────────────────────────
export function pickSolarType(r) {
  return SOLAR_TYPES[Math.floor(r() * SOLAR_TYPES.length)];
}

// ── Rotation speed ───────────────────────────────────────
export function randomRotationSpeed(r) {
  // Base + noise, occasionally very fast or very slow
  const speeds = [0.003, 0.006, 0.012, 0.022, 0.04];
  return speeds[Math.floor(r() * speeds.length)] * (0.7 + r() * 0.6);
}

// ── Active moon count (1-6) ──────────────────────────────
export function randomMoonCount(r) {
  // Weighted: fewer moons more common
  const weights = [0.05, 0.15, 0.25, 0.25, 0.18, 0.12];
  const roll = r();
  let acc = 0;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i];
    if (roll < acc) return i + 1;
  }
  return 6;
}
