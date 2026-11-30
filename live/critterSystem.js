// ========================
// CritterSystem — v4.00 Canonical Solar/SafeBand Physics, Full ±π Wrap, All-Critter Crowding,
// Genesis Evolution Traits (Rust WASM), Zig WASM Network Pull & Lethality, WAT WASM Overpop,
// Continent Flow-Field Pathfinding (§4.4), Thermal-Vent .geo Blooms, & Achievement Tracking!
// ========================
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { rng } from './sessionSeed.js';
import { polyasset } from './polyasset/loader.js';
import { genesisArchive } from './genesisSystems.js';

const PLANET_R = CONFIG.PLANET_RADIUS;
const SURFACE_R = PLANET_R - CONFIG.ICE_CAP_THICKNESS + 0.55;

const ROUND_PALETTES = [
  [0x00ffcc, 0xff44aa, 0xffee00],
  [0xff6600, 0x44ffff, 0xcc00ff],
  [0x00ff44, 0xff0088, 0xffaa00],
  [0xff2244, 0x00aaff, 0xaaff00],
  [0xffcc00, 0x0066ff, 0xff44cc],
  [0x44ff88, 0xff3300, 0xaa88ff],
];

const FLEE_SPEED   = 0.65;
const WANDER_SPEED = 0.22;

function wrapDeltaLon(a, b) {
  let d = a - b;
  if (d >  Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function normLon(lon) {
  // Keep critter longitudes strictly in [-π, +π] matching VoxelGrid.gridToLonLat()!
  let l = ((lon + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
  return l;
}

export class CritterSystem {
  constructor(scene, planet, worldType = null, launchConfig = null, vanAllen = null) {
    this.scene     = scene;
    this.planet    = planet;
    this.worldType = worldType || {};
    this.critters  = [];
    this.foods     = [];
    this.group     = new THREE.Group();
    scene.add(this.group);

    this.roundPalette = ROUND_PALETTES[0];
    this.totalStartCount = 0;
    this.peakCount = 0;
    this.lostCount = 0;
    this.overpopBonus = 0;
    this.paused = false;

    this.deathMult  = launchConfig ? launchConfig.deathMult  : 1.0;
    // FIXED v4.00 SIGN: EASY = -0.07 (WIDER safe band!), NORMAL = 0, HARD = +0.045, BRUTAL = +0.095 (NARROWER!)
    this.safeShrink = launchConfig ? launchConfig.safeShrink : 0.0;
    this.difficulty = launchConfig ? (launchConfig.difficulty || 2) : 2;
    this.vanAllen   = vanAllen;
    this.fleeSpeedMult = worldType ? (worldType.fleeSpeedMultiplier || 1.0) : 1.0;
    this._worldPalettes = (worldType && worldType.paletteHint) ? worldType.paletteHint : null;

    this._loader = new THREE.TextureLoader();
    const critterSpritePath = (worldType && worldType.critterSprite) || 'assets/critter-sprite.webp';
    this._critterTex = this._loader.load(critterSpritePath);
    this._deathParticles = [];
    this._influencers = new Map();
    this._sessionPlacements = 0;
    this._continents = null;
    this._nextCritterId = 1;
    this._onBonusCredits = null; // late callback for Vent Foragers evolution trait
  }

  setContinents(continentSystem) { this._continents = continentSystem; }
  setCreditCallback(fn)          { this._onBonusCredits = fn; }
  notePlacement()                { this._sessionPlacements++; }

  _sessionAffinity() {
    return 1.0 + Math.min(0.6, this._sessionPlacements * 0.04);
  }

  startRound(roundNum, startCount) {
    this._clearAll();
    const palettes = this._worldPalettes || ROUND_PALETTES;
    this.roundPalette = palettes[(roundNum - 1) % palettes.length];
    this.totalStartCount = startCount;
    this.peakCount = startCount;
    this.lostCount = 0;
    this.overpopBonus = 0;
    this.paused = false;
    genesisArchive.roundDamSheltered.clear();
    genesisArchive.roundBacklashCount = 0;

    for (let i = 0; i < startCount; i++) {
      // Spawn inside the planet's safe terminator longitudes (±π/2) so round 1 begins readable
      const side = (i % 2 === 0 ? 1 : -1) * (Math.PI * 0.5);
      const lon = normLon(side + (rng() - 0.5) * 1.0);
      const lat = (rng() - 0.5) * 0.55;
      this._spawnCritter(i / startCount, lon, lat);
    }

    const foodCount = 5 + Math.floor(rng() * 3);
    for (let i = 0; i < foodCount; i++) this._spawnFood();
  }

  _clearAll() {
    while (this.group.children.length) this.group.remove(this.group.children[0]);
    this.critters = [];
    this.foods = [];
    this._deathParticles = [];
  }

  _spawnCritter(phaseFraction, lon = null, lat = null) {
    if (lon === null) lon = normLon((phaseFraction + (rng() - 0.5) * 0.3) * Math.PI * 2 - Math.PI);
    if (lat === null) lat = (rng() - 0.5) * 0.5;

    const baseColor = new THREE.Color(this.roundPalette[Math.floor(rng() * this.roundPalette.length)]);
    const hsl = {};
    baseColor.getHSL(hsl);
    const critterColor = new THREE.Color().setHSL(
      hsl.h + (rng() - 0.5) * 0.12,
      Math.min(1, hsl.s + 0.1),
      Math.min(0.95, hsl.l + (rng() - 0.5) * 0.12)
    );

    const critter = {
      id: this._nextCritterId++,
      lon: normLon(lon), lat,
      color: critterColor,
      speed: WANDER_SPEED * (0.75 + rng() * 0.5),
      phase: rng() * Math.PI * 2,
      wanderDir: (rng() < 0.5 ? 1 : -1),
      state: 'wander',
      size: 1.0 + rng() * 0.55,
      mesh: null, glowMesh: null, tailMeshes: [],
      alive: true, deathTimer: -1,
      morale: 1.0,
      bravery: 0.6 + rng() * 0.6,
      reactionDelay: 0,
      dangerTimer: 0,
      wrongWay: false,
      panicDuration: 0,
      freezePanic: false,
      _phaseOffset: rng() * Math.PI * 2,
    };
    this._spawnPanicProfile(critter);
    critter.mesh = this._buildCritterMesh(critter);
    this.group.add(critter.mesh);
    this._updateCritterPosition(critter);
    this.critters.push(critter);
    return critter;
  }

  // FIXED v4.00 MONOTONIC DIFFICULTY PANIC CURVE:
  // EASY(1) -> 0.70, NORMAL(2) -> 0.88, HARD(3) -> 1.06, BRUTAL(4) -> 1.25!
  _spawnPanicProfile(c) {
    const factor = [0.70, 0.70, 0.88, 1.06, 1.25][Math.min(4, Math.max(1, this.difficulty || 2))];
    c._maxReactionDelay = (0.35 + rng() * 1.10) * factor;
    c._maxWrongWay      = 0.10 + rng() * 0.25 * factor;
    c._maxFreezeChance  = 0.05 + rng() * 0.13 * factor;
    c._panicCommitMin   = 1.5 + rng() * 0.6;
    c._panicCommitMax   = 2.5 + rng() * 1.0;
  }

  _deriveBehaviorFromMorale(c) {
    const panicT = Math.pow(1 - c.morale, 1.5);
    const floor = 0.06 * (1.5 - Math.min(1.4, c.bravery));
    const t = Math.max(floor, panicT);
    const foresightMul = genesisArchive.hasTrait('tidal_foresight') ? 0.65 : 1.0;
    return {
      reactionDelay: t * (c._maxReactionDelay || 1.0) * foresightMul,
      wrongWay:      t * (c._maxWrongWay || 0.2),
      freeze:        t * (c._maxFreezeChance || 0.1),
    };
  }

  _rollPanicCommitment(c) {
    const b = this._deriveBehaviorFromMorale(c);
    if (rng() < b.freeze) {
      c.freezePanic = true; c.wrongWay = false;
    } else if (rng() < b.wrongWay) {
      c.freezePanic = false; c.wrongWay = true;
    } else {
      c.freezePanic = false; c.wrongWay = false;
    }
    c.panicDuration = c._panicCommitMin + rng() * Math.max(0.01, c._panicCommitMax - c._panicCommitMin);
  }

  _buildCritterMesh(critter) {
    const root = new THREE.Group();
    const s = critter.size;
    const bodyGeo = new THREE.CapsuleGeometry
      ? new THREE.CapsuleGeometry(s * 0.38, s * 0.55, 4, 10)
      : new THREE.SphereGeometry(s * 0.52, 10, 8);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: critter.color, emissive: critter.color, emissiveIntensity: 1.6,
      roughness: 0.25, metalness: 0.15, transparent: true, opacity: 0.96,
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.userData.isBody = true;
    body.rotation.z = Math.PI / 2;
    root.add(body);

    const head = new THREE.Mesh(
      new THREE.SphereGeometry(s * 0.32, 8, 7),
      new THREE.MeshStandardMaterial({ color: critter.color, emissive: critter.color, emissiveIntensity: 2.2, roughness: 0.15, metalness: 0.2 })
    );
    head.position.set(s * 0.55, s * 0.1, 0);
    head.userData.isBody = true;
    root.add(head);

    // Gas Giant species differentiation (v4.00 §4.2 visual identity per variant!)
    if (this.worldType.isGasGiant) {
      const gv = this.worldType.gasVariant;
      if (gv === 'jovian') {
        const sac = new THREE.Mesh(
          new THREE.TorusGeometry(s * 0.58, s * 0.08, 6, 14),
          new THREE.MeshBasicMaterial({ color: 0xffcc66, transparent: true, opacity: 0.55 })
        );
        sac.rotation.y = Math.PI / 2;
        root.add(sac);
      } else if (gv === 'neptunian') {
        const helix = new THREE.Mesh(
          new THREE.OctahedronGeometry(s * 0.52, 0),
          new THREE.MeshBasicMaterial({ color: 0x66ddff, wireframe: true, transparent: true, opacity: 0.55 })
        );
        root.add(helix);
      } else if (gv === 'plasma') {
        const arc = new THREE.Mesh(
          new THREE.TorusGeometry(s * 0.72, s * 0.05, 5, 16),
          new THREE.MeshBasicMaterial({ color: 0xff44ff, transparent: true, opacity: 0.70, blending: THREE.AdditiveBlending })
        );
        arc.rotation.x = Math.PI / 3;
        root.add(arc);
      }
    }

    const eyeGeo = new THREE.SphereGeometry(s * 0.085, 5, 4);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const eye1 = new THREE.Mesh(eyeGeo, eyeMat); eye1.position.set(s * 0.72, s * 0.21,  s * 0.18);
    const eye2 = new THREE.Mesh(eyeGeo, eyeMat); eye2.position.set(s * 0.72, s * 0.21, -s * 0.18);
    root.add(eye1, eye2);

    const pupilGeo = new THREE.SphereGeometry(s * 0.045, 4, 3);
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const p1 = new THREE.Mesh(pupilGeo, pupilMat); p1.position.set(s * 0.78, s * 0.21,  s * 0.18);
    const p2 = new THREE.Mesh(pupilGeo, pupilMat); p2.position.set(s * 0.78, s * 0.21, -s * 0.18);
    root.add(p1, p2);

    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(s * 1.05, 8, 6),
      new THREE.MeshBasicMaterial({ color: critter.color, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    root.add(glow);
    critter.glowMesh = glow;

    const spriteMat = new THREE.MeshBasicMaterial({
      map: this._critterTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.70,
    });
    spriteMat.color = critter.color.clone().lerp(new THREE.Color(0xffffff), 0.45);
    const sprite = new THREE.Mesh(new THREE.PlaneGeometry(s * 1.9, s * 2.4), spriteMat);
    sprite.position.y = s * 0.15;
    sprite.userData.billboard = true;
    root.add(sprite);

    for (let t = 0; t < 3; t++) {
      const fin = new THREE.Mesh(
        new THREE.ConeGeometry(s * 0.16, s * 0.55, 4),
        new THREE.MeshBasicMaterial({ color: critter.color, transparent: true, opacity: 0.65, blending: THREE.AdditiveBlending })
      );
      fin.position.set(-s * 0.6, (t - 1) * s * 0.28, (t - 1) * s * 0.15);
      fin.rotation.z = Math.PI / 2 + (t - 1) * 0.35;
      fin.userData.finIndex = t;
      root.add(fin);
      critter.tailMeshes.push(fin);
    }

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(s * 0.9, s * 0.1, 5, 20),
      new THREE.MeshBasicMaterial({ color: critter.color, transparent: true, opacity: 0.30, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -s * 0.2;
    root.add(ring);
    critter.auraRing = ring;

    return root;
  }

  _spawnFood() {
    // Preferentially locate food blooms on high-bathymetry .geo thermal vents!
    let bestLon = normLon(rng() * Math.PI * 2 - Math.PI);
    let bestLat = (rng() - 0.5) * 0.7;
    let bestVent = polyasset.sampleBathymetry(bestLon, bestLat);
    for (let k = 0; k < 4; k++) {
      const cl = normLon(rng() * Math.PI * 2 - Math.PI);
      const cla = (rng() - 0.5) * 0.7;
      const v = polyasset.sampleBathymetry(cl, cla);
      if (v > bestVent) { bestVent = v; bestLon = cl; bestLat = cla; }
    }
    return this._spawnFoodAt(bestLon, bestLat, bestVent > 0.60);
  }

  _spawnFoodAt(lon, lat, isVentRich = false) {
    const food = {
      lon: normLon(lon), lat: Math.max(-1.1, Math.min(1.1, lat)),
      type: rng() < 0.5 ? 'bloom' : 'crystal',
      isVentRich: Boolean(isVentRich),
      eaten: false, respawnTimer: 0, pulsePhase: rng() * Math.PI * 2,
      mesh: null, aura: null,
    };
    food.mesh = this._buildFoodMesh(food);
    this.group.add(food.mesh);
    this._updateFoodPosition(food);
    this.foods.push(food);
    return food;
  }

  _buildFoodMesh(food) {
    const root = new THREE.Group();
    const col = food.type === 'bloom'
      ? new THREE.Color().setHSL(rng() * 0.15 + 0.28, 1.0, 0.65)
      : new THREE.Color().setHSL(rng() * 0.15 + 0.55, 1.0, 0.72);
    if (food.type === 'bloom') {
      for (let p = 0; p < 6; p++) {
        const petal = new THREE.Mesh(
          new THREE.SphereGeometry(0.22 + rng() * 0.14, 7, 5),
          new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.8, roughness: 0.2, transparent: true, opacity: 0.88 })
        );
        const a = (p / 6) * Math.PI * 2;
        petal.position.set(Math.cos(a) * 0.35, 0.1 + rng() * 0.15, Math.sin(a) * 0.35);
        root.add(petal);
      }
      root.add(new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: col, emissiveIntensity: 3.0, roughness: 0 })));
    } else {
      for (let s = 0; s < 5; s++) {
        const h = 0.3 + rng() * 0.5;
        const shard = new THREE.Mesh(
          new THREE.ConeGeometry(0.09 + rng() * 0.07, h, 5),
          new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 2.2, roughness: 0.05, metalness: 0.8, transparent: true, opacity: 0.82 })
        );
        const a = (s / 5) * Math.PI * 2 + rng() * 0.4;
        shard.position.set(Math.cos(a) * 0.22, h * 0.4, Math.sin(a) * 0.22);
        shard.rotation.z = (rng() - 0.5) * 0.6;
        shard.rotation.x = (rng() - 0.5) * 0.4;
        root.add(shard);
      }
    }
    const aura = new THREE.Mesh(
      new THREE.SphereGeometry(0.8, 8, 6),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    root.add(aura);
    food.aura = aura;
    food.color = col;

    if (!CritterSystem._foodSpriteTex) {
      CritterSystem._foodSpriteTex = new THREE.TextureLoader().load('assets/food-source-sprite.webp');
    }
    const fSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: CritterSystem._foodSpriteTex, color: col, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    fSprite.scale.set(1.3, 1.3, 1);
    fSprite.position.y = 0.1;
    root.add(fSprite);
    return root;
  }

  _updateCritterPosition(critter) {
    if (!critter.mesh) return;
    critter.mesh.position.set(
      SURFACE_R * Math.cos(critter.lat) * Math.cos(critter.lon),
      SURFACE_R * Math.sin(critter.lat),
      SURFACE_R * Math.cos(critter.lat) * Math.sin(critter.lon)
    );
    critter.mesh.lookAt(0, 0, 0);
    critter.mesh.rotateX(Math.PI / 2);
  }

  _updateFoodPosition(food) {
    if (!food.mesh) return;
    const r = SURFACE_R - 0.3;
    food.mesh.position.set(r * Math.cos(food.lat) * Math.cos(food.lon), r * Math.sin(food.lat), r * Math.cos(food.lat) * Math.sin(food.lon));
    food.mesh.lookAt(0, 0, 0);
    food.mesh.rotateX(Math.PI / 2);
  }

  // Canonical temperature query via Planet (honors solar burnIntensity, flares, tilt & bathymetry!)
  _critterTemp(critter) {
    return this.planet.getEffectiveTemp(critter.lon, critter.lat);
  }

  update(dt, time, camera, tideLevel, strengthLevel) {
    if (this.paused) return;

    const { safeMin, safeMax } = this.planet.getSafeBounds(tideLevel, this.safeShrink);
    const K = window.TIDAL_KERNEL;
    const hydroBoost = genesisArchive.hasTrait('hydro_stream') ? 1.22 : 1.0;
    const wId = this.worldType.id || 'cryo_ocean';
    const wIdx = this.planet.getWorldIndex ? this.planet.getWorldIndex() : 0;
    const tideX1000 = Math.round(Math.max(0, Math.min(1, tideLevel)) * 1000);

    // Jovian Ribbon: Ammonia lightning strikes synthesize instant organic blooms!
    if (wId === 'jovian_ribbon' && this.planet.consumeLightningBurst) {
      const bolt = this.planet.consumeLightningBurst();
      if (bolt && this.foods.length < 11) {
        this._spawnFoodAt(bolt.lon, bolt.lat, true);
        this._triggerMsg('⚡ AMMONIA LIGHTNING — ORGANIC BLOOM SYNTHESIZED!', '#ffee66');
      }
    }

    for (const food of this.foods) {
      if (food.eaten) {
        food.respawnTimer -= dt;
        if (food.respawnTimer <= 0) { food.eaten = false; food.mesh.visible = true; }
        continue;
      }
      food.pulsePhase += dt * 1.8;
      if (food.aura) {
        food.aura.material.opacity = 0.09 + Math.sin(food.pulsePhase) * 0.10;
        food.aura.scale.setScalar(1.0 + Math.sin(food.pulsePhase * 1.3) * 0.15);
      }
      if (food.mesh) food.mesh.rotation.y += dt * 0.4;
    }

    this._updateMorale(dt, safeMin, safeMax);

    for (let i = this.critters.length - 1; i >= 0; i--) {
      const c = this.critters[i];
      if (!c.alive) {
        c.deathTimer -= dt;
        if (c.deathTimer <= 0) {
          this.group.remove(c.mesh);
          this.critters.splice(i, 1);
        } else {
          c.mesh.scale.setScalar(Math.max(0, c.deathTimer / 0.8));
        }
        continue;
      }

      const temp = this._critterTemp(c);
      const inDanger = temp < safeMin || temp > safeMax;
      const radiation = this.vanAllen ? this.vanAllen.getRadiationAt(c.lat) : 0;
      const inRadiation = radiation > 0.15 && this.worldType.isGasGiant;
      const wantsFlee = inDanger || inRadiation;

      if (wantsFlee) {
        c.dangerTimer = (c.dangerTimer || 0) + dt;
      } else {
        c.dangerTimer = 0;
        if (c.panicDuration > 0) { c.panicDuration = 0; c.wrongWay = false; c.freezePanic = false; }
      }

      const behavior = this._deriveBehaviorFromMorale(c);
      c.reactionDelay = behavior.reactionDelay;
      const reactionReady = c.dangerTimer >= c.reactionDelay;

      if (inRadiation && reactionReady) {
        if (c.state !== 'flee_radiation') this._rollPanicCommitment(c);
        c.state = 'flee_radiation';
      } else if (temp > safeMax + 0.06 && reactionReady) {
        if (c.state !== 'flee_burn') this._rollPanicCommitment(c);
        c.state = 'flee_burn';
      } else if (temp < safeMin - 0.06 && reactionReady) {
        if (c.state !== 'flee_freeze') this._rollPanicCommitment(c);
        c.state = 'flee_freeze';
      } else if (!wantsFlee && c.state !== 'eat') {
        c.state = 'wander';
      }

      if (c.panicDuration > 0) {
        c.panicDuration -= dt;
        if (c.panicDuration <= 0 && wantsFlee) this._rollPanicCommitment(c);
      }

      let dLon = 0, dLat = 0;
      const fleeSpeed = c.speed * (FLEE_SPEED / WANDER_SPEED) * this.fleeSpeedMult * hydroBoost;
      const isFrozen = c.freezePanic && wantsFlee;
      const dirMul = c.wrongWay ? -1 : 1;

      if (isFrozen) {
        dLon += Math.sin(time * 12 + c.phase) * 0.0008;
        dLat += Math.cos(time * 14 + c.phase) * 0.0008;
      } else if (c.state === 'flee_radiation') {
        dLat -= Math.sign(c.lat || 1) * fleeSpeed * dt * (1.5 + radiation * 3.0);
        dLon += dirMul * c.wanderDir * fleeSpeed * 0.4 * dt;
      } else if (c.state === 'flee_burn') {
        // Compute true gradient direction away from sun (+X is lon=0, -X is lon=±π)
        const awaySign = c.lon >= 0 ? +1 : -1;
        dLon += dirMul * awaySign * fleeSpeed * dt * (1.0 + (temp - safeMax) * 4.0);
        dLat += (c.lat < 0 ? -1 : 1) * fleeSpeed * 0.25 * dt;
      } else if (c.state === 'flee_freeze') {
        const towardSunSign = c.lon >= 0 ? -1 : +1;
        dLon += dirMul * towardSunSign * fleeSpeed * dt * (1.0 + (safeMin - temp) * 4.0);
        dLat -= (c.lat < 0 ? -1 : 1) * fleeSpeed * 0.25 * dt;
      } else {
        dLon += c.wanderDir * c.speed * dt * (0.6 + Math.sin(time * 0.4 + c.phase) * 0.4);
        dLat += Math.sin(time * 0.7 + c.phase * 1.3) * c.speed * dt * 0.25;
        if (rng() < 0.003) c.wanderDir *= -1;
      }

      // All-critter crowding (fixed from v2.60's 0..11 cap!)
      const crowd = this._computeCrowdForce(c, i);
      const crowdMul = isFrozen ? 0.1 : 1.0;
      dLon += crowd.x * dt * 0.3 * crowdMul;
      dLat += crowd.y * dt * 0.2 * crowdMul;

      // Structure influence (now aligned 1:1 with visible 3D meshes!)
      const struct = this._computeStructureInfluence(c, dt);
      const structMul = isFrozen ? 0.35 : 1.0;
      dLon += struct.dLon * structMul;
      dLat += struct.dLat * structMul;

      // Continent flow-field obstacle + carved passage check (§4.4)
      if (this._continents) {
        const passage = this._hasPassageNear(c);
        const obst = this._continents.getObstacleEffect(c.lon, c.lat, passage, dLon / Math.max(0.001, dt), dLat / Math.max(0.001, dt));
        if (obst) {
          dLon = dLon * obst.speedMul + obst.dLon * dt;
          dLat = dLat * obst.speedMul + obst.dLat * dt;
          if (obst.carved) {
            genesisArchive.unlock('ACH_CARVE_PASSAGE');
          }
        }
      }

      // ── v4.50 World-Specific Environmental Forces & Local Refuge Detection ──
      let nearWorldRefuge = false;
      if (wId === 'jovian_ribbon') {
        // Alternating E/W ammonia jet-stream wind shear (C99 WASM jet_stream_x1000!)
        const jetVel = K && K.jet_stream_x1000
          ? K.jet_stream_x1000(Math.round(c.lat * 1000), tideX1000) / 1000
          : (Math.sin(c.lat * 6.0) * 0.55);
        dLon += jetVel * dt * 0.16;
      } else if (wId === 'neptunian_veil' && this.planet.getVortices) {
        // Vortexans ride permanent storm vortices — sheltered inside, twisted poleward during surges!
        for (const v of this.planet.getVortices()) {
          const dvLon = wrapDeltaLon(v.lon, c.lon), dvLat = v.lat - c.lat;
          const d2 = dvLon * dvLon + dvLat * dvLat;
          if (d2 < 0.085) {
            nearWorldRefuge = true;
            dLon += dvLon * 0.42 * dt + v.speed * 0.45 * dt;
            dLat += dvLat * 0.48 * dt;
            break;
          }
        }
      } else if (wId === 'chromatic_giant' && this.planet.getMagCoherence) {
        // Magnetic shear scrambles unshielded Plasmidia coherence!
        const coh = this.planet.getMagCoherence();
        if (coh < 0.72) {
          const scramble = (0.72 - coh);
          dLon += Math.sin(time * 9.0 + c.id) * scramble * dt * 0.45;
          dLat += Math.cos(time * 8.0 + c.id) * scramble * dt * 0.35;
          if (this._colonyShelterMul(c) > 0.95 && this._damShelterMul(c) > 0.95) {
            c.morale = Math.max(0, c.morale - scramble * 0.25 * dt);
          }
        }
      } else if (wId === 'dustlands' && this.planet.getBlowholes) {
        // Blowholes & built channels shelter Burrowers from exposed bare rock!
        for (const b of this.planet.getBlowholes()) {
          const d = Math.hypot(wrapDeltaLon(b.lon, c.lon), b.lat - c.lat);
          if (d < b.radius) { nearWorldRefuge = true; c.morale = Math.min(1, c.morale + 0.08 * dt); break; }
        }
        if (!nearWorldRefuge && this._hasPassageNear(c)) nearWorldRefuge = true;
      } else if (wId === 'archipelago' && this._continents?.isNearTidePool) {
        if (this._continents.isNearTidePool(c.lon, c.lat)) nearWorldRefuge = true;
      } else if (wId === 'cryo_ocean') {
        const bathy = polyasset.sampleBathymetry(c.lon, c.lat);
        if (bathy > 0.62) {
          nearWorldRefuge = true;
          dLon += c.wanderDir * 0.06 * dt;
        }
      }

      c.lon = normLon(c.lon + dLon);
      c.lat = Math.max(-Math.PI * 0.45, Math.min(Math.PI * 0.45, c.lat + dLat));
      this._updateCritterPosition(c);
      this._checkFoodEating(c, strengthLevel);

      // Lethality multipliers from Zig WASM + Rust WASM Evolution Shield + Rust WASM World Hazard!
      const moraleMult = K && K.morale_lethality_x100
        ? K.morale_lethality_x100(Math.round(c.morale * 1000), c.freezePanic ? 1 : 0) / 100
        : (1.0 + (1.0 - c.morale) * 3.0) * (c.freezePanic ? 1.5 : 1.0);
      const worldDeathMult = this.worldType.deathRateMultiplier || 1.0;
      const colonyMul = this._colonyShelterMul(c);

      if (inRadiation) {
        const evoMul = K && K.evolution_shield_x100
          ? K.evolution_shield_x100(genesisArchive.sessionTraitMask, 1, 1) / 100 : 1.0;
        const radDeathChance = radiation * radiation * 0.055 * dt * this.deathMult * worldDeathMult * moraleMult * colonyMul * evoMul;
        if (rng() < radDeathChance) {
          genesisArchive.sessionIrradiationDeaths++;
          this._killCritter(c, 'irradiated');
          continue;
        }
      }

      if (inDanger) {
        const isBurn = temp > safeMax ? 1 : 0;
        const dangerDepth = isBurn ? (temp - safeMax) / 0.25 : (safeMin - temp) / 0.25;
        const extremeBoost = (temp >= (CONFIG.BURN_THRESHOLD || 0.75) || temp <= (CONFIG.FREEZE_THRESHOLD || 0.25)) ? 1.15 : 1.0;
        const damMul = this._damShelterMul(c);
        if (damMul < 0.96) {
          genesisArchive.roundDamSheltered.add(c.id);
          if (genesisArchive.roundDamSheltered.size >= 10) genesisArchive.unlock('ACH_DAM_SHELTER');
        }
        const evoMul = K && K.evolution_shield_x100
          ? K.evolution_shield_x100(genesisArchive.sessionTraitMask, this.worldType.isGasGiant ? 1 : 0, 0) / 100 : 1.0;
        // Wire worldType.invertDanger (Lava Shelf Igniforms) & per-world refuges via Rust WASM!
        let worldHazMul = K && K.world_hazard_mul_x100
          ? K.world_hazard_mul_x100(wIdx, isBurn, nearWorldRefuge ? 1 : 0) / 100 : 1.0;
        if (this.worldType.invertDanger && wIdx !== 3) {
          worldHazMul *= isBurn ? 0.75 : 1.35;
        }
        const deathChance = dangerDepth * dangerDepth * 0.042 * extremeBoost * dt * this.deathMult * worldDeathMult * worldHazMul * moraleMult * colonyMul * damMul * evoMul;
        if (rng() < deathChance) {
          this._killCritter(c, isBurn ? 'burn' : 'freeze');
          continue;
        }
      }

      this._animateCritter(c, dt, time, temp, safeMin, safeMax, camera, radiation);
    }

    this._updateDeathParticles(dt);
    this._updateRadiationHUD(time);
  }

  _updateRadiationHUD(time) {
    const el = document.getElementById('radiation-warning');
    if (!el) return;
    if (!this.worldType.isGasGiant || !this.vanAllen) { el.style.display = 'none'; return; }
    let radCount = 0, maxRad = 0;
    for (const c of this.critters) {
      if (!c.alive) continue;
      const r = this.vanAllen.getRadiationAt(c.lat);
      if (r > 0.15) { radCount++; if (r > maxRad) maxRad = r; }
    }
    el.style.display = 'block';
    const countEl = document.getElementById('rad-count');
    if (countEl) countEl.textContent = radCount;
    const barEl = document.getElementById('rad-bar');
    if (barEl) barEl.style.width = `${Math.max(12, Math.round(maxRad * 100))}%`;
    const pulse = 0.5 + Math.abs(Math.sin(time * 4.0)) * 0.5;
    if (radCount > 0) {
      el.style.borderColor = `rgba(${Math.round(180 + pulse * 75)},0,${Math.round(200 + pulse * 55)},${0.7 + pulse * 0.3})`;
      el.style.boxShadow   = `0 0 ${Math.round(8 + pulse * 18)}px rgba(200,0,255,${0.4 + pulse * 0.4})`;
      el.style.color       = `hsl(${285 + Math.round(pulse * 30)}, 100%, ${55 + Math.round(pulse * 20)}%)`;
    } else {
      el.style.borderColor = '#cc00ff44';
      el.style.boxShadow   = 'none';
      el.style.color       = '#cc00ff88';
    }
  }

  _updateMorale(dt, safeMin, safeMax) {
    const alive = this.critters.filter(c => c.alive);
    if (alive.length === 0) return;

    const STRESS_FALL_RATE   = 0.18;
    const NEIGHBOR_PULL_RATE = 0.42;
    const RECOVERY_RATE      = 0.12 * (genesisArchive.hasTrait('herd_cohesion') ? 1.45 : 1.0);
    const CONTAGION_RADIUS2  = 0.06;
    const newMorale = new Array(alive.length);

    for (let i = 0; i < alive.length; i++) {
      const c = alive[i];
      let minNeighborMorale = 1.0, neighborCount = 0;
      for (let j = 0; j < alive.length; j++) {
        if (j === i) continue;
        const o = alive[j];
        const dLon = wrapDeltaLon(c.lon, o.lon);
        const dLat = c.lat - o.lat;
        if (dLon * dLon + dLat * dLat < CONTAGION_RADIUS2) {
          neighborCount++;
          if (o.morale < minNeighborMorale) minNeighborMorale = o.morale;
        }
      }
      const temp = this._critterTemp(c);
      const inHeat = temp < safeMin || temp > safeMax;
      const rad = this.vanAllen ? this.vanAllen.getRadiationAt(c.lat) : 0;
      const inRad = rad > 0.15 && this.worldType.isGasGiant;
      const stressed = inHeat || inRad;
      const braveMul = 1.0 / Math.max(0.3, c.bravery);
      let delta = 0;

      if (stressed) {
        let inten = 1.0;
        if (inHeat) inten = 1.0 + (temp > safeMax ? (temp - safeMax) : (safeMin - temp)) * 3.0;
        if (inRad)  inten = Math.max(inten, 1.0 + rad * 4.0);
        delta -= STRESS_FALL_RATE * inten * braveMul * dt;
      }
      if (neighborCount > 0 && minNeighborMorale < c.morale) {
        delta -= NEIGHBOR_PULL_RATE * (c.morale - minNeighborMorale) * Math.min(1.0, neighborCount * 0.35) * braveMul * dt;
      }
      if (!stressed && minNeighborMorale >= 0.6) {
        delta += RECOVERY_RATE * (1.0 - c.morale) * (1.0 / braveMul) * dt;
      }
      newMorale[i] = Math.max(0, Math.min(1, c.morale + delta));
    }
    for (let i = 0; i < alive.length; i++) alive[i].morale = newMorale[i];
  }

  registerInfluencer(key, info)   { this._influencers.set(key, info); }
  unregisterInfluencer(key)       { this._influencers.delete(key); }
  clearInfluencers()              { this._influencers.clear(); }

  _computeStructureInfluence(c, dt) {
    if (this._influencers.size === 0) return { dLon: 0, dLat: 0 };
    const K = window.TIDAL_KERNEL;
    const magnetoMul = genesisArchive.hasTrait('magneto_homing') ? 1.65 : 1.0;
    const hydroBoost = genesisArchive.hasTrait('hydro_stream') ? 1.22 : 1.0;
    let pullLon = 0, pullLat = 0, alignDir = 0, alignAmt = 0, alignAxis = 'lon', alignConf = 1.0;

    const ATTRACT_R2 = 0.015 * magnetoMul;
    const SLIDE_R2   = 0.007;
    const COLONY_R2  = 0.025 * magnetoMul;

    let nearestColony = null, nearestD2 = Infinity;
    for (const inf of this._influencers.values()) {
      if (inf.type !== 'colony') continue;
      const dL = wrapDeltaLon(inf.lon, c.lon), dLa = inf.lat - c.lat;
      const d2 = dL * dL + dLa * dLa;
      if (d2 < nearestD2) { nearestD2 = d2; nearestColony = inf; }
    }

    const affinity = this._sessionAffinity();
    for (const inf of this._influencers.values()) {
      const dLon = wrapDeltaLon(inf.lon, c.lon);
      const dLat = inf.lat - c.lat;
      const d2 = dLon * dLon + dLat * dLat;
      const netTier = inf.networkTier || 0;

      // Zig WASM unified network pull (tier * affinity * morale-susceptibility)!
      const zigPull = K && K.network_pull_x1000
        ? K.network_pull_x1000(netTier, this._sessionPlacements, Math.round(c.morale * 1000)) / 1000
        : [1.0, 1.5, 2.2][Math.min(netTier, 2)] * affinity * (1.0 + (1.0 - c.morale) * 1.5);
      const tierMul = [1.0, 1.5, 2.2][Math.min(netTier, 2)];

      if (inf.type === 'channel' && d2 < ATTRACT_R2) {
        const prox = 1.0 - (d2 / ATTRACT_R2);
        const pullMag = 0.95 * prox * zigPull;
        pullLon += dLon * pullMag * dt;
        pullLat += dLat * pullMag * dt;
        if (prox > alignAmt) {
          alignAmt  = prox * tierMul * affinity * hydroBoost;
          alignDir  = inf.networkFlowDir !== undefined ? inf.networkFlowDir : c.wanderDir;
          alignAxis = inf.networkAxis || 'lon';
          alignConf = inf.networkConfidence || 1.0;
        }
      } else if (inf.type === 'gate' && d2 < ATTRACT_R2) {
        const prox = 1.0 - (d2 / ATTRACT_R2);
        const pullMag = 0.38 * prox * zigPull;
        pullLon += dLon * pullMag * dt;
        pullLat += dLat * pullMag * dt;
        const gateKey = inf._cellKey || `${inf.lon.toFixed(3)},${inf.lat.toFixed(3)}`;
        if (c._lastGateKey !== gateKey && prox > 0.38) {
          const kickMag = 0.18 * (1.0 + netTier * 1.4) * affinity * hydroBoost;
          const dir = inf.networkFlowDir !== undefined ? inf.networkFlowDir : c.wanderDir;
          if ((inf.networkAxis || 'lon') === 'lat') pullLat += dir * kickMag;
          else pullLon += dir * kickMag;
          c._lastGateKey = gateKey;
          c._gateBoostT = 0.35;
        }
        if (inf.networkFlowDir !== undefined && prox > alignAmt) {
          alignAmt = prox * tierMul * affinity * hydroBoost;
          alignDir = inf.networkFlowDir;
          alignAxis = inf.networkAxis || 'lon';
          alignConf = inf.networkConfidence || 1.0;
        }
      } else if (inf.type === 'dam' && d2 < SLIDE_R2) {
        const prox = 1.0 - (d2 / SLIDE_R2);
        pullLon += -Math.sign(dLon || 1) * 1.4 * prox * dt;
        pullLat += dLat * 0.05 * dt;
      } else if (inf.type === 'colony' && d2 < COLONY_R2) {
        const prox = 1.0 - (d2 / COLONY_R2);
        const susc = 1.0 + (1.0 - c.morale) * 1.5;
        pullLon += dLon * 0.28 * prox * susc * dt;
        pullLat += dLat * 0.28 * prox * susc * dt;
      } else if (inf.type === 'pump' && d2 < ATTRACT_R2) {
        const prox = 1.0 - (d2 / ATTRACT_R2);
        const pumpTier = [1.0, 1.6, 2.5][Math.min(netTier, 2)];
        const pushMag = 0.62 * prox * pumpTier * affinity * hydroBoost;
        if (nearestColony) {
          const dCL = wrapDeltaLon(nearestColony.lon, c.lon), dCLa = nearestColony.lat - c.lat;
          const dLen = Math.hypot(dCL, dCLa) || 1;
          pullLon += (dCL / dLen) * pushMag * dt * 3.0;
          pullLat += (dCLa / dLen) * pushMag * dt * 3.0;
          const pk = `pump:${inf.lon.toFixed(3)},${inf.lat.toFixed(3)}`;
          if (c._lastPumpKey !== pk && prox > 0.42) {
            const imp = 0.11 * (1.0 + netTier) * affinity;
            pullLon += (dCL / dLen) * imp;
            pullLat += (dCLa / dLen) * imp;
            c._lastPumpKey = pk;
          }
        } else if (inf.networkFlowDir !== undefined) {
          if ((inf.networkAxis || 'lon') === 'lat') pullLat += inf.networkFlowDir * pushMag * dt;
          else pullLon += inf.networkFlowDir * pushMag * dt;
        }
      }
    }

    if (c._gateBoostT && c._gateBoostT > 0) {
      c._gateBoostT -= dt;
      if (c._gateBoostT <= 0) c._lastGateKey = null;
    }

    if (alignAmt > 0) {
      const swimMag = c.speed * 1.25 * alignAmt * alignConf;
      if (alignAxis === 'lat') pullLat += alignDir * swimMag * dt;
      else pullLon += alignDir * swimMag * dt;
    }
    return { dLon: pullLon, dLat: pullLat };
  }

  _colonyShelterMul(c) {
    if (this._influencers.size === 0) return 1.0;
    const SHELTER_R2 = 0.028;
    const TIER_MULS = [0.60, 0.35, 0.15, 0.05];
    let best = 1.0;
    for (const inf of this._influencers.values()) {
      if (inf.type !== 'colony') continue;
      const dLon = wrapDeltaLon(inf.lon, c.lon), dLat = inf.lat - c.lat;
      const d2 = dLon * dLon + dLat * dLat;
      if (d2 < SHELTER_R2) {
        const baseMul = TIER_MULS[Math.min(inf.colonyTier || 0, 3)];
        const prox = 1.0 - (d2 / SHELTER_R2);
        const eff = baseMul + (1.0 - baseMul) * (1.0 - prox);
        if (eff < best) best = eff;
      }
    }
    return best;
  }

  _hasPassageNear(c) {
    if (this._influencers.size === 0) return false;
    const K = window.TIDAL_KERNEL;
    const pr = K ? K.passage_radius_x1000() / 1000 : 0.11;
    const pr2 = pr * pr * (genesisArchive.hasTrait('magneto_homing') ? 1.5 : 1.0);
    for (const inf of this._influencers.values()) {
      if (inf.type !== 'channel' && inf.type !== 'gate') continue;
      const dLon = wrapDeltaLon(inf.lon, c.lon), dLat = inf.lat - c.lat;
      if (dLon * dLon + dLat * dLat < pr2) return true;
    }
    return false;
  }

  _damShelterMul(c) {
    if (this._influencers.size === 0) return 1.0;
    const K = window.TIDAL_KERNEL;
    const baseMul = K ? K.dam_shelter_x100() / 100 : 0.65;
    const SHELTER_R2 = 0.012;
    let best = 1.0;
    for (const inf of this._influencers.values()) {
      if (inf.type !== 'dam') continue;
      const dLon = wrapDeltaLon(inf.lon, c.lon), dLat = inf.lat - c.lat;
      const d2 = dLon * dLon + dLat * dLat;
      if (d2 < SHELTER_R2) {
        const prox = 1.0 - (d2 / SHELTER_R2);
        const eff = baseMul + (1.0 - baseMul) * (1.0 - prox);
        if (eff < best) best = eff;
      }
    }
    return best;
  }

  // FIXED: iterates across ALL alive critters (not just 0..11) with proper ±π wrap!
  _computeCrowdForce(critter, selfIdx) {
    let fx = 0, fy = 0;
    for (let j = 0; j < this.critters.length; j++) {
      if (j === selfIdx) continue;
      const other = this.critters[j];
      if (!other.alive) continue;
      const dLon = wrapDeltaLon(critter.lon, other.lon);
      const dLat = critter.lat - other.lat;
      const dist2 = dLon * dLon + dLat * dLat;
      if (dist2 < 0.04 && dist2 > 0.0001) {
        const inv = 0.04 / (dist2 + 0.001);
        fx += dLon * inv * 0.015;
        fy += dLat * inv * 0.01;
      }
    }
    return { x: fx, y: fy };
  }

  _checkFoodEating(critter, strengthLevel) {
    if (critter.state === 'flee_burn' || critter.state === 'flee_freeze') return;
    const K = window.TIDAL_KERNEL;
    for (const food of this.foods) {
      if (food.eaten) continue;
      const dLon = wrapDeltaLon(critter.lon, food.lon);
      const dLat = critter.lat - food.lat;
      if (dLon * dLon + dLat * dLat < 0.07) {
        food.eaten = true;
        food.respawnTimer = 12 + rng() * 8;
        food.mesh.visible = false;

        // Vent Foragers evolution trait: vent blooms reward +25 credits & soothe morale!
        if (food.isVentRich && genesisArchive.hasTrait('vent_foragers')) {
          if (this._onBonusCredits) this._onBonusCredits(25);
          critter.morale = Math.min(1.0, critter.morale + 0.35);
          this._triggerMsg('✨ VENT BLOOM HARVEST! +25 💰 & calm swarm', '#00ffcc');
        }

        // WAT WASM canonical overpop babies table [0, 0, 1, 2, 4]!
        const babies = K && K.overpop_babies ? K.overpop_babies(strengthLevel) : [0, 0, 1, 2, 4][strengthLevel];
        for (let b = 0; b < babies; b++) {
          if (this.critters.length < 80) {
            const baby = this._spawnCritter(0, normLon(critter.lon + (rng() - 0.5) * 0.3), critter.lat + (rng() - 0.5) * 0.2);
            if (baby) baby.morale = Math.max(0.2, critter.morale * 0.85);
            this.peakCount = (this.peakCount || 0) + 1;
            this.overpopBonus += 1;
          }
        }
        if (babies > 0) this._triggerMsg(`🍽 RICH BLOOM! +${babies} critters — manage the surge!`, '#ffcc00');
        break;
      }
    }
  }

  _killCritter(critter, cause) {
    critter.alive = false;
    critter.deathTimer = 0.8;
    critter.deathCause = cause;
    this.lostCount++;
    this._spawnDeathBurst(critter.mesh.position.clone(), critter.color, cause);
    if (window._audioSystem) window._audioSystem.playDeath(cause);

    const WITNESS_RADIUS2 = 0.08;
    const WITNESS_SHOCK = 0.25 * (genesisArchive.hasTrait('herd_cohesion') ? 0.70 : 1.0);
    for (const other of this.critters) {
      if (!other.alive || other === critter) continue;
      const dLon = wrapDeltaLon(critter.lon, other.lon);
      const dLat = critter.lat - other.lat;
      const d2 = dLon * dLon + dLat * dLat;
      if (d2 < WITNESS_RADIUS2) {
        const prox = 1 - (d2 / WITNESS_RADIUS2);
        other.morale = Math.max(0, other.morale - WITNESS_SHOCK * prox / Math.max(0.3, other.bravery));
      }
    }

    const isGas = Boolean(this.worldType && this.worldType.isGasGiant);
    const msgs = isGas
      ? { burn: ['💥 Crushed by pressure!', '#ff4400'], freeze: ['🫧 Imploded — low pressure!', '#44aaff'], irradiated: ['☢ IRRADIATED!', '#cc00ff'] }
      : { burn: ['🔥 Scorched!', '#ff4400'], freeze: ['❄ Frozen solid!', '#44aaff'], irradiated: ['☢ IRRADIATED!', '#cc00ff'] };
    const [msg, col] = msgs[cause] || msgs.burn;
    this._triggerMsg(msg, col);
  }

  _animateCritter(critter, dt, time, temp, safeMin, safeMax, camera, radiation = 0) {
    if (!critter.mesh) return;
    const t = time + critter.phase;
    const tremor = (1 - critter.morale) * 0.10 * Math.sin(time * 28 + (critter._phaseOffset || 0));
    critter.mesh.position.setLength(SURFACE_R + Math.sin(t * 2.8) * 0.18 * critter.size + tremor);

    for (const fin of critter.tailMeshes) {
      const fi = fin.userData.finIndex;
      const pm = critter.state === 'flee_radiation' ? 2.2 : 1.0;
      fin.rotation.z = Math.PI / 2 + (fi - 1) * 0.35 + Math.sin(t * 4.5 * pm + fi * 1.2) * 0.6;
      fin.rotation.x = Math.sin(t * 3.0 * pm + fi * 0.8) * 0.25;
    }

    const inDanger = temp < safeMin || temp > safeMax;
    const inRad = radiation > 0.15 && this.worldType.isGasGiant;
    if (critter.glowMesh) {
      if (inRad) {
        const rp = Math.abs(Math.sin(time * 9.0 + critter.phase));
        critter.glowMesh.material.color.setHSL(0.78 + rp * 0.12, 1.0, 0.5 + rp * 0.25);
        critter.glowMesh.material.opacity = 0.35 + rp * 0.5;
        critter.glowMesh.scale.setScalar(1.4 + Math.sin(time * 14) * 0.5);
      } else if (inDanger) {
        critter.glowMesh.material.color.setHex(temp > safeMax ? 0xff2200 : 0x0044ff);
        critter.glowMesh.material.opacity = 0.25 + Math.abs(Math.sin(time * 7)) * 0.45;
        critter.glowMesh.scale.setScalar(1.3 + Math.sin(time * 10) * 0.4);
      } else if (critter.morale < 0.5) {
        const d = 1 - (critter.morale / 0.5);
        critter.glowMesh.material.color.copy(critter.color).lerp(new THREE.Color(0xff9933), d * 0.85);
        critter.glowMesh.material.opacity = 0.18 + d * 0.30 + Math.abs(Math.sin(time * (3 + d * 4))) * 0.12;
        critter.glowMesh.scale.setScalar(1.0 + d * 0.25 + Math.sin(t * (2 + d * 3)) * 0.15);
      } else {
        critter.glowMesh.material.color.copy(critter.color);
        critter.glowMesh.material.opacity = 0.14 + Math.sin(t * 1.8) * 0.10;
        critter.glowMesh.scale.setScalar(1.0 + Math.sin(t * 2.0) * 0.14);
      }
    }

    // Restored from v2.60: dynamic auraRing reaction to radiation / danger / calm!
    if (critter.auraRing) {
      if (inRad) {
        const rp = Math.abs(Math.sin(time * 7.0));
        critter.auraRing.material.color.setHSL(0.82 + rp * 0.1, 1.0, 0.6);
        critter.auraRing.material.opacity = 0.6 + rp * 0.35;
        critter.auraRing.scale.setScalar(1.3 + Math.sin(time * 11) * 0.3);
      } else if (inDanger) {
        critter.auraRing.material.opacity = 0.5 + Math.abs(Math.sin(time * 6)) * 0.4;
        critter.auraRing.scale.setScalar(1.2 + Math.sin(time * 8) * 0.25);
        critter.auraRing.material.color.setHex(temp > safeMax ? 0xff3300 : 0x0055ff);
      } else {
        critter.auraRing.material.opacity = 0.18 + Math.sin(t * 1.3) * 0.14;
        critter.auraRing.scale.setScalar(1.0 + Math.sin(t * 1.6) * 0.08);
        critter.auraRing.material.color.copy(critter.color);
      }
    }

    // Restored from v2.60: body emissive flicker & ghastly violet radiation pulse + billboard face!
    critter.mesh.children.forEach(ch => {
      if (ch.userData.billboard && camera) ch.lookAt(camera.position);
      if (ch.userData.isBody && ch.material && ch.material.emissiveIntensity !== undefined) {
        if (inRad) {
          const rp = Math.sin(time * 11.0 + critter.phase);
          ch.material.emissive.setHSL(0.8, 1.0, 0.4 + rp * 0.2);
          ch.material.emissiveIntensity = 2.8 + rp * 1.8;
        } else {
          ch.material.emissive.copy(critter.color);
          ch.material.emissiveIntensity = inDanger
            ? 2.2 + Math.sin(time * 12) * 1.4
            : 1.2 + Math.sin(t * 2.2) * 0.5;
        }
      }
    });

    // Restored from v2.60: swimming body wiggle & violent radiation spasms!
    if (critter.state === 'flee_radiation') {
      critter.mesh.rotateZ(Math.sin(t * 9.0) * 0.22);
      critter.mesh.rotateX(Math.sin(t * 7.0 + 1.0) * 0.14);
    } else if (critter.state === 'flee_burn' || critter.state === 'flee_freeze') {
      critter.mesh.rotateZ(Math.sin(t * 5.0) * 0.14);
    } else {
      critter.mesh.rotateZ(Math.sin(t * 1.8) * 0.06);
    }
  }

  _spawnDeathBurst(pos, color, cause) {
    if (cause === 'irradiated') {
      this._spawnRadiationBurst(pos);
      return;
    }
    const count = 24;
    const positions = new Float32Array(count * 3);
    const velocities = [];
    for (let i = 0; i < count; i++) {
      positions[i * 3] = pos.x; positions[i * 3 + 1] = pos.y; positions[i * 3 + 2] = pos.z;
      velocities.push(new THREE.Vector3((rng() - 0.5) * 6, (rng() - 0.5) * 6, (rng() - 0.5) * 6));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: cause === 'burn' ? 0xff4400 : 0x44aaff,
      size: 0.75, transparent: true, opacity: 1.0, blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    this.scene.add(pts);
    this._deathParticles.push({ pts, geo, mat, velocities, life: 1.2, maxLife: 1.2 });
  }

  // Restored from v2.60 (deterministic via rng()!): 3-layer multi-stage Van Allen radiation burst!
  _spawnRadiationBurst(pos) {
    // Layer 1: dense violet inner splatter (32 particles)
    const count1 = 32;
    const pos1 = new Float32Array(count1 * 3);
    const vel1 = [];
    for (let i = 0; i < count1; i++) {
      pos1[i * 3] = pos.x; pos1[i * 3 + 1] = pos.y; pos1[i * 3 + 2] = pos.z;
      const dir = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5);
      if (dir.lengthSq() < 1e-6) dir.set(1, 0, 0);
      vel1.push(dir.normalize().multiplyScalar(3.5 + rng() * 4.5));
    }
    const geo1 = new THREE.BufferGeometry();
    geo1.setAttribute('position', new THREE.BufferAttribute(pos1, 3));
    const mat1 = new THREE.PointsMaterial({ color: 0xcc00ff, size: 0.9, transparent: true, opacity: 1.0, blending: THREE.AdditiveBlending, depthWrite: false });
    const pts1 = new THREE.Points(geo1, mat1);
    this.scene.add(pts1);
    this._deathParticles.push({ pts: pts1, geo: geo1, mat: mat1, velocities: vel1, life: 1.4, maxLife: 1.4 });

    // Layer 2: expanding radioactive lime-green equatorial ring (20 particles)
    const count2 = 20;
    const pos2 = new Float32Array(count2 * 3);
    const vel2 = [];
    const normPos = pos.clone().normalize();
    const tangent = new THREE.Vector3(normPos.y, -normPos.x, 0);
    if (tangent.lengthSq() < 1e-4) tangent.set(0, 0, 1);
    tangent.normalize();
    const bitangent = normPos.clone().cross(tangent).normalize();
    for (let i = 0; i < count2; i++) {
      pos2[i * 3] = pos.x; pos2[i * 3 + 1] = pos.y; pos2[i * 3 + 2] = pos.z;
      const theta = (i / count2) * Math.PI * 2;
      const dir = tangent.clone().multiplyScalar(Math.cos(theta)).add(bitangent.clone().multiplyScalar(Math.sin(theta)));
      vel2.push(dir.multiplyScalar(5.0 + rng() * 3.0));
    }
    const geo2 = new THREE.BufferGeometry();
    geo2.setAttribute('position', new THREE.BufferAttribute(pos2, 3));
    const mat2 = new THREE.PointsMaterial({ color: 0x44ff44, size: 0.55, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
    const pts2 = new THREE.Points(geo2, mat2);
    this.scene.add(pts2);
    this._deathParticles.push({ pts: pts2, geo: geo2, mat: mat2, velocities: vel2, life: 1.8, maxLife: 1.8 });

    // Layer 3: high-velocity white-hot ionizing spark streakers (16 particles)
    const count3 = 16;
    const pos3 = new Float32Array(count3 * 3);
    const vel3 = [];
    for (let i = 0; i < count3; i++) {
      pos3[i * 3] = pos.x; pos3[i * 3 + 1] = pos.y; pos3[i * 3 + 2] = pos.z;
      const dir = new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5);
      if (dir.lengthSq() < 1e-6) dir.set(0, 1, 0);
      vel3.push(dir.normalize().multiplyScalar(8.0 + rng() * 6.0));
    }
    const geo3 = new THREE.BufferGeometry();
    geo3.setAttribute('position', new THREE.BufferAttribute(pos3, 3));
    const mat3 = new THREE.PointsMaterial({ color: 0xeeffcc, size: 0.35, transparent: true, opacity: 1.0, blending: THREE.AdditiveBlending, depthWrite: false });
    const pts3 = new THREE.Points(geo3, mat3);
    this.scene.add(pts3);
    this._deathParticles.push({ pts: pts3, geo: geo3, mat: mat3, velocities: vel3, life: 0.7, maxLife: 0.7 });
  }

  _updateDeathParticles(dt) {
    for (let i = this._deathParticles.length - 1; i >= 0; i--) {
      const p = this._deathParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.pts); p.geo.dispose(); p.mat.dispose();
        this._deathParticles.splice(i, 1);
        continue;
      }
      const arr = p.geo.attributes.position.array;
      p.mat.opacity = (p.life / p.maxLife) * 0.9;
      for (let j = 0; j < p.velocities.length; j++) {
        arr[j * 3] += p.velocities[j].x * dt;
        arr[j * 3 + 1] += p.velocities[j].y * dt;
        arr[j * 3 + 2] += p.velocities[j].z * dt;
        p.velocities[j].multiplyScalar(0.97);
      }
      p.geo.attributes.position.needsUpdate = true;
    }
  }

  divertCritters(worldPos, toolType, strength) {
    const divRadius = 3.5 + strength * 0.8;
    let count = 0;
    for (const c of this.critters) {
      if (!c.alive) continue;
      const cx = SURFACE_R * Math.cos(c.lat) * Math.cos(c.lon);
      const cy = SURFACE_R * Math.sin(c.lat);
      const cz = SURFACE_R * Math.cos(c.lat) * Math.sin(c.lon);
      if (Math.hypot(cx - worldPos.x, cy - worldPos.y, cz - worldPos.z) < divRadius) {
        const temp = this._critterTemp(c);
        const pushDir = temp > 0.5 ? (c.lon >= 0 ? +1 : -1) : (c.lon >= 0 ? -1 : +1);
        c.lon = normLon(c.lon + pushDir * 0.14);
        c.morale = Math.min(1.0, c.morale + 0.12);
        count++;
      }
    }
    return count;
  }

  _triggerMsg(msg, col) {
    const el = document.getElementById('msg-text');
    if (!el) return;
    el.textContent = msg;
    el.style.color = col;
    el.style.opacity = '1';
    clearTimeout(this._msgT);
    this._msgT = setTimeout(() => { if (el) el.style.opacity = '0'; }, 1800);
  }

  getCritters()     { return this.critters; }
  getFoods()        { return this.foods; }
  getAliveCount()   { return this.critters.filter(c => c.alive).length; }
  getLostCount()    { return this.lostCount; }
  getTotalCount()   { return this.peakCount || this.totalStartCount; }
  getStartCount()   { return this.totalStartCount; }
  getOverpopBonus() { return this.overpopBonus; }
}
