// ========================
// TIDAL GENESIS — World Types
// Defines all planet biome types and their gameplay/visual rules
// ========================

export const WORLD_TYPES = [

  // ─────────────────────────────────────────────────────────────────────────
  // ICE WORLDS — aquatic critters under frozen shell
  // ─────────────────────────────────────────────────────────────────────────
  {
    id: 'cryo_ocean',
    name: 'Cryo Ocean',
    category: 'ice',
    subtitle: 'Frozen shell, liquid deep',
    emoji: '🧊',
    description: 'Aquatic critters swim beneath a cracking ice crust. Tides split the shell open — freeze zones are instant death, burn zones boil the shallows.',
    critterName: 'Glaciels',
    critterDesc: 'Bioluminescent aquatic creatures that absorb heat through fin membranes. Too cold = crystallise. Too hot = evaporate.',
    // Visual
    surfaceColor: 0xaaddff,
    surfaceEmissive: 0x112255,
    surfaceOpacity: 0.72,
    liquidColor: 0xaa00ff,
    liquidEmissive: 0x220033,
    coreColor: 0x1a0a3a,
    atmosphereColor: 0x001133,
    surfaceTexture: 'assets/planet-surface-ice.webp',
    liquidTexture: 'assets/liquid-biome-texture.webp',
    critterSprite: 'assets/critter-sprite-aquatic.webp',
    // Critter palette override (null = use round palettes)
    paletteHint: [[0x00ffcc, 0x44aaff, 0xffffff], [0x44ffee, 0x8888ff, 0x00ccff]],
    // Gameplay
    deathRateMultiplier: 1.0,
    fleeSpeedMultiplier: 1.0,
    // Continent obstacles: none (open ocean)
    hasContinents: false,
    continentCount: 0,
    // Special mechanic label shown in UI
    mechanic: 'Avoid freeze & burn bands',
  },

  {
    id: 'shard_world',
    name: 'Shard World',
    category: 'ice',
    subtitle: 'Crystalline fracture fields',
    emoji: '💎',
    description: 'A world of jagged crystal formations jutting through the ice. Tidal cracking constantly reshapes the terrain — critters must navigate fracture corridors.',
    critterName: 'Refractors',
    critterDesc: 'Silicon-based creatures that refract light through crystal lattice bodies. They shatter in extreme cold or heat.',
    surfaceColor: 0x88ccff,
    surfaceEmissive: 0x003366,
    surfaceOpacity: 0.65,
    liquidColor: 0x0044aa,
    liquidEmissive: 0x001144,
    coreColor: 0x112233,
    atmosphereColor: 0x000a22,
    surfaceTexture: 'assets/planet-surface-crystal.webp',
    liquidTexture: 'assets/liquid-biome-texture.webp',
    critterSprite: 'assets/critter-sprite-aquatic.webp',
    paletteHint: [[0x88ddff, 0xccffff, 0xaaaaff], [0x44aaff, 0xffffff, 0x8866ff]],
    deathRateMultiplier: 1.3,
    fleeSpeedMultiplier: 0.85,  // harder to flee through shards
    hasContinents: true,
    continentCount: 3,
    continentStyle: 'crystal_shards',
    mechanic: 'Crystal barriers slow escape routes',
  },

  // ─────────────────────────────────────────────────────────────────────────
  // ROCKY WORLDS — surface creatures on continental shelves
  // ─────────────────────────────────────────────────────────────────────────
  {
    id: 'archipelago',
    name: 'Archipelago',
    category: 'rocky',
    subtitle: 'Island chains, tidal seas',
    emoji: '🏝️',
    description: 'Shallow seas between rocky island chains. Critters are semi-aquatic tide-pool dwellers. Continents block escape routes — tides flood and drain islands.',
    critterName: 'Tideweavers',
    critterDesc: 'Amphibious creatures that breathe both saltwater and gas-vented air. They cluster in tidal pools and must avoid being stranded on hot rock or deep freeze.',
    surfaceColor: 0x886644,
    surfaceEmissive: 0x221100,
    surfaceOpacity: 0.90,
    liquidColor: 0x004477,
    liquidEmissive: 0x001122,
    coreColor: 0x2a1a0a,
    atmosphereColor: 0x110a00,
    surfaceTexture: 'assets/planet-surface-rocky.webp',
    liquidTexture: 'assets/liquid-biome-texture.webp',
    critterSprite: 'assets/critter-sprite-rocky.webp',
    paletteHint: [[0xff8844, 0x44cc88, 0xffcc44], [0xcc6622, 0x33bb77, 0xffaa00]],
    deathRateMultiplier: 1.2,
    fleeSpeedMultiplier: 0.75,  // continents block paths
    hasContinents: true,
    continentCount: 5,
    continentStyle: 'rocky_islands',
    mechanic: 'Rocky islands block direct escape — channel water around them',
  },

  {
    id: 'lava_shelf',
    name: 'Lava Shelf',
    category: 'rocky',
    subtitle: 'Volcanic crust, magma tides',
    emoji: '🌋',
    description: 'A geologically violent world where magma tides surge through cracks in basalt shelves. Critters are thermophilic extremophiles — but even they have limits.',
    critterName: 'Igniforms',
    critterDesc: 'Dense molten-core creatures encased in ceramic shells. They thrive near heat but magma floods and radiation ice fronts can overwhelm even their hardened bodies.',
    surfaceColor: 0x331100,
    surfaceEmissive: 0x661100,
    surfaceOpacity: 0.88,
    liquidColor: 0xff3300,
    liquidEmissive: 0x882200,
    coreColor: 0x440000,
    atmosphereColor: 0x220400,
    surfaceTexture: 'assets/planet-surface-lava.webp',
    liquidTexture: 'assets/liquid-biome-texture.webp',
    critterSprite: 'assets/critter-sprite-lava.webp',
    paletteHint: [[0xff4400, 0xff8800, 0xffcc00], [0xff2200, 0xcc4400, 0xff6600]],
    deathRateMultiplier: 1.6,
    fleeSpeedMultiplier: 1.1,
    hasContinents: true,
    continentCount: 4,
    continentStyle: 'lava_flows',
    mechanic: 'Magma flows surge & reshape corridors · Igniforms resist heat, vulnerable to freeze',
    // Thermophilic heat bias — burn zone is resisted (-30%), cryogenic freeze zone is extra lethal (+45%)
    invertDanger: true,
    // Safe zone is narrower
    safeMinOverride: 0.38,
    safeMaxOverride: 0.62,
  },

  {
    id: 'dustlands',
    name: 'Dustlands',
    category: 'rocky',
    subtitle: 'Arid plains, subsurface rivers',
    emoji: '🏜️',
    description: 'A bone-dry rock world with liquid hidden in subsurface river channels. Critters emerge at blowholes — vast plains of bare rock separate water sources.',
    critterName: 'Burrowers',
    critterDesc: 'Worm-like creatures that tunnel through porous rock between water pockets. On the surface they are exposed — tides of heat and freeze cross the bare rock fast.',
    surfaceColor: 0xcc8833,
    surfaceEmissive: 0x331100,
    surfaceOpacity: 0.94,
    liquidColor: 0x225588,
    liquidEmissive: 0x112233,
    coreColor: 0x331a00,
    atmosphereColor: 0x1a0800,
    surfaceTexture: 'assets/planet-surface-rocky.webp',
    liquidTexture: 'assets/liquid-biome-texture.webp',
    critterSprite: 'assets/critter-sprite-rocky.webp',
    paletteHint: [[0xffaa44, 0xcc6600, 0xff8833], [0xddaa22, 0xff7700, 0xcc5500]],
    deathRateMultiplier: 1.4,
    fleeSpeedMultiplier: 0.6,  // burrowing is slow
    hasContinents: true,
    continentCount: 6,
    continentStyle: 'mesa_terrain',
    mechanic: 'Subsurface channels are the only safe routes across exposed plains',
  },

  // ─────────────────────────────────────────────────────────────────────────
  // GAS GIANT WORLDS — atmospheric layer dwellers
  // ─────────────────────────────────────────────────────────────────────────
  {
    id: 'jovian_ribbon',
    name: 'Jovian Ribbon',
    category: 'gas',
    subtitle: 'Ammonia jet-stream bands',
    emoji: '🌀',
    description: 'A Jupiter-analogue giant. Creatures live in the temperate ammonia cloud layer — between the scalding upper atmosphere and crushing pressure below. Tidal forces compress and stretch the band, pushing critters into lethal zones. Drift to high altitude and the Van Allen belts will irradiate them instantly.',
    critterName: 'Zephyrins',
    critterDesc: 'Balloon-bodied gas-bag creatures with trailing electromagnetic tendrils. They float in ammonia thermals, feeding on lightning-synthesised organic compounds. Their gas-sacs must stay at precise pressure — too high (deep) or too low (surface) and they implode/explode. Above the cloud layer: instant radiation death.',
    surfaceColor: 0xcc9944,
    surfaceEmissive: 0x443300,
    surfaceOpacity: 0.60,
    liquidColor: 0xaa7733,
    liquidEmissive: 0x442211,
    coreColor: 0x553322,
    atmosphereColor: 0x332200,
    surfaceTexture: 'assets/planet-surface-gas.webp',
    liquidTexture: 'assets/liquid-biome-texture.webp',
    critterSprite: 'assets/critter-sprite-gas.webp',
    paletteHint: [[0xffaa44, 0xffdd88, 0xcc7733], [0xff8822, 0xffcc66, 0xaa5511]],
    deathRateMultiplier: 1.5,
    fleeSpeedMultiplier: 1.3,  // wind-assisted but unpredictable
    hasContinents: false,
    continentCount: 0,
    // Gas special: danger is "depth pressure" not temp — same mechanic, different story
    mechanic: '☢ High altitude = Van Allen belt irradiation — keep them in the cloud band',
    isGasGiant: true,
    gasVariant: 'jovian',
    // Critters move along pressure bands (longitude = band position)
    bandColors: [0xcc8833, 0x886622, 0xddaa55, 0x775522],
  },

  {
    id: 'neptunian_veil',
    name: 'Neptunian Veil',
    category: 'gas',
    subtitle: 'Diamond rain, methane storms',
    emoji: '💠',
    description: 'An ice-giant wrapped in methane haze. Diamond rain falls from the upper storm layer. Creatures cling to warm vortex columns — tidal forcing from massive outer moons twists the vortices, flinging inhabitants into lethal methane ice or superheated pressure cores.',
    critterName: 'Vortexans',
    critterDesc: 'Crystalline tube-shaped creatures that ride updrafts inside permanent storm vortices. Their hollow bodies resonate with infrasound — they navigate by hearing the planet\'s deep tidal groans. When vortices merge or split under tidal forcing, Vortexans must rapidly migrate or be crushed.',
    surfaceColor: 0x2244aa,
    surfaceEmissive: 0x001133,
    surfaceOpacity: 0.55,
    liquidColor: 0x113399,
    liquidEmissive: 0x001155,
    coreColor: 0x0a1a44,
    atmosphereColor: 0x000a33,
    surfaceTexture: 'assets/planet-surface-neptune.webp',
    liquidTexture: 'assets/liquid-biome-texture.webp',
    critterSprite: 'assets/critter-sprite-gas.webp',
    paletteHint: [[0x44aaff, 0x88ccff, 0x2266dd], [0x6688ff, 0xaaddff, 0x3355cc]],
    deathRateMultiplier: 1.7,
    fleeSpeedMultiplier: 1.4,
    hasContinents: false,
    continentCount: 0,
    mechanic: '☢ Vortex columns flung to high altitude hit radiation belts — guide them back down',
    isGasGiant: true,
    gasVariant: 'neptunian',
    bandColors: [0x224488, 0x113366, 0x3355aa, 0x0a2244],
  },

  {
    id: 'chromatic_giant',
    name: 'Chromatic Giant',
    category: 'gas',
    subtitle: 'Plasma bands, electric life',
    emoji: '⚡',
    description: 'A super-Jupiter with exotic multi-coloured plasma cloud bands. Life here is electromagnetic — creatures ARE fields of plasma organised by magnetic resonance. Tidal forces from multiple moons bend the magnetic field lines, tearing colonies apart or crushing them into dense storm nodes.',
    critterName: 'Plasmidia',
    critterDesc: 'Sentient electromagnetic plasma structures that maintain coherence through mutual resonance. They have no body — just patterns of charge density in the upper cloud layer. Tidal magnetic distortions scramble their resonance, effectively killing them if the distortion is too strong or too sudden.',
    surfaceColor: 0x884488,
    surfaceEmissive: 0x440022,
    surfaceOpacity: 0.50,
    liquidColor: 0x662266,
    liquidEmissive: 0x330011,
    coreColor: 0x221122,
    atmosphereColor: 0x110022,
    surfaceTexture: 'assets/planet-surface-plasma.webp',
    liquidTexture: 'assets/liquid-biome-texture.webp',
    critterSprite: 'assets/critter-sprite-gas.webp',
    paletteHint: [[0xff44ff, 0xaa00ff, 0xff88ff], [0xcc44cc, 0xff00aa, 0xaa44ff]],
    deathRateMultiplier: 2.0,
    fleeSpeedMultiplier: 1.6,  // plasma moves fast but erratically
    hasContinents: false,
    continentCount: 0,
    mechanic: '☢ Plasma structures dissolve instantly in radiation belt field lines — most dangerous world',
    isGasGiant: true,
    gasVariant: 'plasma',
    bandColors: [0x880088, 0x440044, 0xaa00aa, 0x660066],
  },
];

// Category metadata
export const WORLD_CATEGORIES = {
  ice:   { label: 'Ice Worlds',      emoji: '🧊', color: '#88ccff' },
  rocky: { label: 'Rocky Worlds',    emoji: '🪨', color: '#cc9966' },
  gas:   { label: 'Gas Giants',      emoji: '🌀', color: '#cc88ff' },
};

export function getWorldById(id) {
  return WORLD_TYPES.find(w => w.id === id) || WORLD_TYPES[0];
}

export function getWorldsByCategory(cat) {
  return WORLD_TYPES.filter(w => w.category === cat);
}
