// ========================
// TIDAL GENESIS — Config
// ========================

export const CONFIG = {
  // Planet
  PLANET_RADIUS: 18,
  VOXEL_SIZE: 1.2,
  ICE_CAP_THICKNESS: 2.2,
  LIQUID_DEPTH: 5,

  // Rotation
  PLANET_ROTATION_SPEED: 0.008,   // rad/s — planet spins
  SUN_DIRECTION: [1, 0.2, 0],     // fixed sun direction (normalized)

  // Danger zones
  FREEZE_THRESHOLD: 0.25,         // below this latitudinal "temp" → freeze
  BURN_THRESHOLD: 0.75,           // above this latitudinal "temp" → burn
  SAFE_MIN: 0.32,
  SAFE_MAX: 0.68,

  // Tides
  TIDE_BASE: 0.5,                 // base tide level 0-1
  TIDE_AMPLITUDE: 0.28,           // max swing per moon
  MOON_COUNT: 6,
  MOON_COLORS: ['#cc88ff', '#ffaa44', '#44ffcc', '#ff4488', '#aaffaa', '#ff8833'],
  MOON_RADII: [5, 7.5, 10, 13, 16, 20],         // orbital radii
  MOON_SPEEDS: [0.7, 0.45, 0.28, 0.18, 0.12, 0.07], // rad/s
  MOON_MASSES: [0.4, 0.6, 0.35, 0.8, 0.5, 0.3], // gravitational weight for tides
  MOON_SIZES: [0.4, 0.6, 0.45, 0.8, 0.55, 0.35],

  // Tool mechanics
  STRENGTH_LEVELS: 5,
  STRENGTH_DEFAULT: 2,

  // Strength-inverse-to-ease: at each level, instability/backlash increases
  // Level 1 = gentlest, most controlled. Level 5 = raw power, chaos.
  STRENGTH_FLOW_RATES: [0.02, 0.06, 0.14, 0.28, 0.5],   // how fast water moves
  STRENGTH_INSTABILITY: [0, 0.01, 0.04, 0.12, 0.35],     // random perturbation added
  STRENGTH_BACKLASH: [0, 0, 0.1, 0.3, 0.7],              // chance corridor breaks after use

  // Voxel grid
  GRID_SIZE: 30,         // 30 x 30 x 30 voxel space
  GRID_OFFSET: 15,       // center at 0

  // Colony
  COLONY_SAFE_SCORE: 10,  // pts per second per safe colony
  COLONY_MAX: 8,

  // Fluid sim
  FLUID_UPDATE_RATE: 0.08, // seconds between fluid steps
};

// Voxel types
export const VOXEL = {
  EMPTY: 0,
  ICE: 1,
  CHANNEL: 2,
  DAM: 3,
  PUMP: 4,
  GATE: 5,
  COLONY: 6,
  LIQUID: 7,
};

export const VOXEL_COLORS = {
  [VOXEL.ICE]:     0x88ddff,
  [VOXEL.CHANNEL]: 0x0066cc,
  [VOXEL.DAM]:     0x886644,
  [VOXEL.PUMP]:    0xff8800,
  [VOXEL.GATE]:    0xaa44ff,
  [VOXEL.COLONY]:  0x00ffcc,
  [VOXEL.LIQUID]:  0x2200aa,
};

export const VOXEL_EMISSIVE = {
  [VOXEL.ICE]:     0x112244,
  [VOXEL.CHANNEL]: 0x001133,
  [VOXEL.DAM]:     0x221100,
  [VOXEL.PUMP]:    0x331100,
  [VOXEL.GATE]:    0x110022,
  [VOXEL.COLONY]:  0x004433,
  [VOXEL.LIQUID]:  0x110044,
};
