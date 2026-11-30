// ========================
// CritterSystem — autonomous luminescent creatures with AI movement,
// food sources, overpopulation from strength mechanic
// ========================
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { rng } from './sessionSeed.js';

const SUN_DIR = new THREE.Vector3(1, 0.2, 0).normalize();
const PLANET_R = CONFIG.PLANET_RADIUS;
const SAFE_BAND_MIN = CONFIG.SAFE_MIN;
const SAFE_BAND_MAX = CONFIG.SAFE_MAX;
const SURFACE_R = PLANET_R - CONFIG.ICE_CAP_THICKNESS + 0.55; // critters live just under ice

// Per-round palette — vivid complementary neons, changes each round
const ROUND_PALETTES = [
  [0x00ffcc, 0xff44aa, 0xffee00],   // teal + pink + yellow
  [0xff6600, 0x44ffff, 0xcc00ff],   // orange + cyan + violet
  [0x00ff44, 0xff0088, 0xffaa00],   // lime + magenta + amber
  [0xff2244, 0x00aaff, 0xaaff00],   // crimson + sky + chartreuse
  [0xffcc00, 0x0066ff, 0xff44cc],   // gold + cobalt + hot-pink
  [0x44ff88, 0xff3300, 0xaa88ff],   // seafoam + lava + lavender
];

// How fast critters flee danger (lon degrees per second)
const FLEE_SPEED    = 0.65;
const WANDER_SPEED  = 0.22;
const CROWD_RADIUS  = 1.8;   // world-space proximity for crowding

export class CritterSystem {
  constructor(scene, planet, worldType = null, launchConfig = null, vanAllen = null) {
    this.scene    = scene;
    this.planet   = planet;
    this.worldType = worldType || {};
    this.critters = [];
    this.foods    = [];
    this.group    = new THREE.Group();
    scene.add(this.group);

    this.roundPalette = ROUND_PALETTES[0];
    this.totalStartCount = 0;
    this.lostCount = 0;
    this.overpopBonus = 0;
    this.paused = false;

    // Difficulty multipliers from launch config
    this.deathMult  = launchConfig ? launchConfig.deathMult  : 1.0;
    this.safeShrink = launchConfig ? launchConfig.safeShrink : 0.0;

    // Van Allen belt reference for radiation checks
    this.vanAllen = vanAllen;

    // World-type flee speed modifier
    this.fleeSpeedMult = worldType ? (worldType.fleeSpeedMultiplier || 1.0) : 1.0;

    // Use world palette hints if available
    if (worldType && worldType.paletteHint) {
      this._worldPalettes = worldType.paletteHint;
    } else {
      this._worldPalettes = null;
    }

    // Shared critter texture — per-world override via worldType.critterSprite
    this._loader  = new THREE.TextureLoader();
    const critterSpritePath = (worldType && worldType.critterSprite) || 'assets/critter-sprite.webp';
    this._critterTex = this._loader.load(critterSpritePath);
    this._critterSpritePath = critterSpritePath;

    // Particle burst pool for critter deaths
    this._deathParticles = [];

    // ── Player-placed influencer registry ──────────────────────────────────
    // VoxelGrid calls registerInfluencer / unregisterInfluencer on every
    // setVoxel(). Critter AI consults this each frame to attract toward
    // channels and slide along dams. Keyed by `${gx}_${gy}_${gz}`.
    this._influencers = new Map();

    // ── Session engineering affinity ───────────────────────────────────────
    // As the player places more flow-network pieces across a session,
    // critters become more responsive to networks. Counts cumulative
    // placements (not current count — removals don't decrease it). The
    // narrative: "the more the player commits to engineering, the more
    // the critters trust it." Capped to prevent runaway dominance.
    this._sessionPlacements = 0;
  }

  // Called by VoxelGrid each time a channel/gate/pump is placed.
  notePlacement() {
    this._sessionPlacements++;
  }

  // Returns the affinity multiplier ∈ [1.0, 1.6]. Saturates so the
  // mid-late game stays balanced, not trivial.
  _sessionAffinity() {
    return 1.0 + Math.min(0.6, this._sessionPlacements * 0.04);
  }

  // ── Round lifecycle ──────────────────────────────────────────────────────
  startRound(roundNum, startCount) {
    // Clear previous
    this._clearAll();

    // Pick palette — use world hint palettes if available, else round palettes
    const palettes = this._worldPalettes
      ? this._worldPalettes
      : ROUND_PALETTES;
    this.roundPalette = palettes[(roundNum - 1) % palettes.length];
    this.totalStartCount = startCount;
    this.peakCount = startCount;   // grows each time a baby is born
    this.lostCount = 0;
    this.overpopBonus = 0;
    this.paused = false;
    // Note: don't clearInfluencers() here — the VoxelGrid is persistent
    // across rounds, so any structures the player placed remain valid.

    // Spawn critters evenly around safe equatorial band
    for (let i = 0; i < startCount; i++) {
      this._spawnCritter(i / startCount);
    }

    // Spawn food sources (4-7 per round, scattered)
    const foodCount = 4 + Math.floor(rng() * 4);
    for (let i = 0; i < foodCount; i++) {
      this._spawnFood();
    }
  }

  _clearAll() {
    // Remove all critter + food meshes
    while (this.group.children.length) {
      const c = this.group.children[0];
      this.group.remove(c);
    }
    this.critters = [];
    this.foods = [];
    this._deathParticles = [];
  }

  // ── Spawn helpers ────────────────────────────────────────────────────────
  _spawnCritter(phaseFraction, lon = null, lat = null) {
    // Random position in the safe band
    if (lon === null) lon = (phaseFraction + (rng() - 0.5) * 0.3) * Math.PI * 2;
    if (lat === null) lat = (rng() - 0.5) * 0.5; // equatorial band

    const colorIdx = Math.floor(rng() * this.roundPalette.length);
    const baseColor = new THREE.Color(this.roundPalette[colorIdx]);
    // Vary slightly per critter
    const hsl = {};
    baseColor.getHSL(hsl);
    const critterColor = new THREE.Color().setHSL(
      hsl.h + (rng() - 0.5) * 0.12,
      Math.min(1, hsl.s + 0.1),
      Math.min(0.95, hsl.l + (rng() - 0.5) * 0.12)
    );

    const critter = {
      lon, lat,
      color: critterColor,
      speed: WANDER_SPEED * (0.75 + rng() * 0.5),
      phase: rng() * Math.PI * 2,   // wander phase offset
      wanderDir: (rng() < 0.5 ? 1 : -1),
      state: 'wander',              // 'wander' | 'flee_burn' | 'flee_freeze' | 'eat' | 'frozen_panic'
      eatTimer: 0,
      size: 1.0 + rng() * 0.55,    // much larger — visible from far away
      mesh: null,
      glowMesh: null,
      tailMeshes: [],
      alive: true,
      deathTimer: -1,

      // ── Morale-driven panic system ────────────────────────────────────
      // morale ∈ [0, 1]: 1 = calm-and-smart (near-perfect flee), 0 = full
      // panic (long delays, often wrong-way, often frozen). It decays under
      // personal stress, decays sharply from witnessing neighbor deaths,
      // and is dragged down by panicked neighbors (the contagion ripple).
      // Recovery happens slowly when safe and surrounded by calm neighbors.
      //
      // bravery is a per-critter constant (0.6–1.2) — the personality. A
      // brave critter resists morale loss and recovers faster. A timid one
      // panics quickly. This is the "thin layer of personality" baseline:
      // even when calm, brave critters react slightly differently than timid.
      morale:        1.0,
      bravery:       0.6 + rng() * 0.6,
      reactionDelay: 0,             // dynamic — re-derived each tick from morale
      dangerTimer:   0,             // counts up while in danger
      wrongWay:      false,         // if true, flee direction is inverted
      panicDuration: 0,             // seconds remaining of a panic commitment
      freezePanic:   false,         // if true, refuse to move while stressed
      _phaseOffset:  rng() * Math.PI * 2, // for tremor animation
    };
    this._spawnPanicProfile(critter);

    critter.mesh = this._buildCritterMesh(critter);
    this.group.add(critter.mesh);
    this._updateCritterPosition(critter);
    this.critters.push(critter);
    return critter;
  }

  // ── Per-critter personality baseline (calibrated by difficulty) ────────────
  // The "calm-zone" personality. When morale is high, these are the behaviors.
  // When morale falls, the dynamic computation in _deriveBehaviorFromMorale()
  // scales these up toward the panic-zone values.
  //
  // difficulty factor (from safeShrink):
  //   EASY    → 0.70
  //   NORMAL  → 0.85
  //   HARD    → 1.00
  //   BRUTAL  → 1.15
  _spawnPanicProfile(c) {
    const shrink = (this.safeShrink !== undefined) ? this.safeShrink : 0.04;
    const factor = 0.70 + Math.max(0, shrink) * 3.75;

    // Stored as "panic-zone maxes" — multiplied into morale-based scaling.
    // At morale = 1.0: behavior is at ~5-10% of these values (almost smart).
    // At morale = 0.0: behavior is at 100% of these values (full panic).
    c._maxReactionDelay = (0.35 + rng() * 1.10) * factor;   // 0.35–1.45s × factor
    c._maxWrongWay      = 0.10 + rng() * 0.25 * factor;     // 10–35% × factor
    c._maxFreezeChance  = 0.05 + rng() * 0.13 * factor;     // 5–18% × factor
    c._panicCommitMin   = 1.5 + rng() * 0.6;                // 1.5–2.1s
    c._panicCommitMax   = 2.5 + rng() * 1.0;                // 2.5–3.5s
  }

  // Compute the dynamic reaction-delay / wrongWay-chance / freeze-chance from
  // current morale. High morale → tiny values. Low morale → full panic values.
  // The curve is non-linear: morale > 0.7 keeps behavior near-perfect; the
  // dropoff accelerates as morale falls below 0.5. This is what creates the
  // "almost smart until things really go bad, then cascade" feel.
  _deriveBehaviorFromMorale(c) {
    // Map morale [0,1] → panic intensity [0,1] using a curve that's flat
    // near morale=1 (calm regime) and steepens as morale falls (cascade).
    // panicT = (1 - morale)^1.5 gives a soft shoulder at high morale.
    const panicT = Math.pow(1 - c.morale, 1.5);
    // Baseline floor — even at morale=1 there's a sliver of imperfection
    // so brave critters don't look mechanical. Timid critters (low bravery)
    // have a higher floor.
    const floor = 0.06 * (1.5 - Math.min(1.4, c.bravery));
    const t = Math.max(floor, panicT);
    return {
      reactionDelay: t * (c._maxReactionDelay || 1.0),
      wrongWay:      t * (c._maxWrongWay || 0.2),
      freeze:        t * (c._maxFreezeChance || 0.1),
    };
  }

  // Roll a fresh panic commitment using CURRENT morale-derived chances.
  _rollPanicCommitment(c) {
    const b = this._deriveBehaviorFromMorale(c);
    if (rng() < b.freeze) {
      c.freezePanic = true;
      c.wrongWay    = false;
    } else if (rng() < b.wrongWay) {
      c.freezePanic = false;
      c.wrongWay    = true;
    } else {
      c.freezePanic = false;
      c.wrongWay    = false;
    }
    c.panicDuration = c._panicCommitMin
      + rng() * Math.max(0.01, c._panicCommitMax - c._panicCommitMin);
  }

  _buildCritterMesh(critter) {
    const root = new THREE.Group();
    const s = critter.size;

    // ── Main body: elongated creature torso ───────────────
    const bodyGeo = new THREE.CapsuleGeometry
      ? new THREE.CapsuleGeometry(s * 0.38, s * 0.55, 4, 10)
      : new THREE.SphereGeometry(s * 0.52, 10, 8);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: critter.color,
      emissive: critter.color,
      emissiveIntensity: 1.6,
      roughness: 0.25,
      metalness: 0.15,
      transparent: true,
      opacity: 0.96,
    });
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.userData.isBody = true;
    body.rotation.z = Math.PI / 2; // lie along the surface tangent
    root.add(body);

    // ── Head bump ─────────────────────────────────────────
    const headGeo = new THREE.SphereGeometry(s * 0.32, 8, 7);
    const headMat = new THREE.MeshStandardMaterial({
      color: critter.color,
      emissive: critter.color,
      emissiveIntensity: 2.2,
      roughness: 0.15,
      metalness: 0.2,
    });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.set(s * 0.55, s * 0.1, 0);
    head.userData.isBody = true;
    root.add(head);

    // ── Eyes: two tiny bright dots ─────────────────────────
    const eyeGeo = new THREE.SphereGeometry(s * 0.085, 5, 4);
    const eyeMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const eye1 = new THREE.Mesh(eyeGeo, eyeMat);
    eye1.position.set(s * 0.72, s * 0.21, s * 0.18);
    const eye2 = new THREE.Mesh(eyeGeo, eyeMat.clone());
    eye2.position.set(s * 0.72, s * 0.21, -s * 0.18);
    root.add(eye1, eye2);
    critter.eyeMeshes = [eye1, eye2];

    // Pupil dots
    const pupilGeo = new THREE.SphereGeometry(s * 0.045, 4, 3);
    const pupilMat = new THREE.MeshBasicMaterial({ color: 0x000000 });
    const p1 = new THREE.Mesh(pupilGeo, pupilMat);
    p1.position.set(s * 0.78, s * 0.21, s * 0.18);
    const p2 = new THREE.Mesh(pupilGeo, pupilMat.clone());
    p2.position.set(s * 0.78, s * 0.21, -s * 0.18);
    root.add(p1, p2);

    // ── Outer glow shell ──────────────────────────────────
    const glowGeo = new THREE.SphereGeometry(s * 1.05, 8, 6);
    const glowMat = new THREE.MeshBasicMaterial({
      color: critter.color,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const glow = new THREE.Mesh(glowGeo, glowMat);
    root.add(glow);
    critter.glowMesh = glow;

    // ── Billboard sprite overlaid ──────────────────────────
    const spriteMat = new THREE.MeshBasicMaterial({
      map: this._critterTex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      opacity: 0.70,
      blending: THREE.NormalBlending,
    });
    const spriteGeo = new THREE.PlaneGeometry(s * 1.9, s * 2.4);
    const sprite = new THREE.Mesh(spriteGeo, spriteMat);
    sprite.position.y = s * 0.15;
    sprite.userData.billboard = true;
    spriteMat.color = critter.color.clone().lerp(new THREE.Color(0xffffff), 0.45);
    root.add(sprite);

    // ── Tail fins: 3 sweeping paddles ─────────────────────
    for (let t = 0; t < 3; t++) {
      const finGeo = new THREE.ConeGeometry(s * 0.16, s * 0.55, 4);
      const finMat = new THREE.MeshBasicMaterial({
        color: critter.color,
        transparent: true,
        opacity: 0.65,
        blending: THREE.AdditiveBlending,
      });
      const fin = new THREE.Mesh(finGeo, finMat);
      fin.position.set(
        -s * 0.6,
        (t - 1) * s * 0.28,
        (t - 1) * s * 0.15
      );
      fin.rotation.z = Math.PI / 2 + (t - 1) * 0.35;
      fin.userData.finIndex = t;
      root.add(fin);
      critter.tailMeshes.push(fin);
    }

    // ── Aura ring: glowing halo on the surface ─────────────
    const ringGeo = new THREE.TorusGeometry(s * 0.9, s * 0.1, 5, 20);
    const ringMat = new THREE.MeshBasicMaterial({
      color: critter.color,
      transparent: true,
      opacity: 0.30,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = -s * 0.2;
    root.add(ring);
    critter.auraRing = ring;

    return root;
  }

  _spawnFood() {
    // Random lon in safe band, avoid extreme poles
    const lon = rng() * Math.PI * 2;
    const lat = (rng() - 0.5) * 0.7;

    const type = rng() < 0.5 ? 'bloom' : 'crystal';

    const food = {
      lon, lat, type,
      eaten: false,
      respawnTimer: 0,
      pulsePhase: rng() * Math.PI * 2,
      mesh: null,
      aura: null,
    };

    food.mesh = this._buildFoodMesh(food);
    this.group.add(food.mesh);
    this._updateFoodPosition(food);
    this.foods.push(food);
  }

  _buildFoodMesh(food) {
    const root = new THREE.Group();
    const col = food.type === 'bloom'
      ? new THREE.Color().setHSL(rng() * 0.15 + 0.28, 1.0, 0.65)   // warm gold-green
      : new THREE.Color().setHSL(rng() * 0.15 + 0.55, 1.0, 0.72);  // cool cyan-blue

    if (food.type === 'bloom') {
      // Bioluminescent bloom: cluster of rounded petals
      for (let p = 0; p < 6; p++) {
        const petalGeo = new THREE.SphereGeometry(0.22 + rng() * 0.14, 7, 5);
        const petalMat = new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 1.8,
          roughness: 0.2,
          transparent: true,
          opacity: 0.88,
        });
        const petal = new THREE.Mesh(petalGeo, petalMat);
        const a = (p / 6) * Math.PI * 2;
        petal.position.set(Math.cos(a) * 0.35, 0.1 + rng() * 0.15, Math.sin(a) * 0.35);
        root.add(petal);
      }
      // Center orb
      const orbGeo = new THREE.SphereGeometry(0.28, 10, 8);
      const orbMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: col,
        emissiveIntensity: 3.0,
        roughness: 0.0,
      });
      root.add(new THREE.Mesh(orbGeo, orbMat));

    } else {
      // Crystal formation: shard cluster
      for (let s = 0; s < 5; s++) {
        const h = 0.3 + rng() * 0.5;
        const shardGeo = new THREE.ConeGeometry(0.09 + rng() * 0.07, h, 5);
        const shardMat = new THREE.MeshStandardMaterial({
          color: col,
          emissive: col,
          emissiveIntensity: 2.2,
          roughness: 0.05,
          metalness: 0.8,
          transparent: true,
          opacity: 0.82,
        });
        const shard = new THREE.Mesh(shardGeo, shardMat);
        const a = (s / 5) * Math.PI * 2 + rng() * 0.4;
        shard.position.set(Math.cos(a) * 0.22, h * 0.4, Math.sin(a) * 0.22);
        shard.rotation.z = (rng() - 0.5) * 0.6;
        shard.rotation.x = (rng() - 0.5) * 0.4;
        root.add(shard);
      }
    }

    // Shared aura halo
    const auraGeo = new THREE.SphereGeometry(0.8, 8, 6);
    const auraMat = new THREE.MeshBasicMaterial({
      color: col,
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const aura = new THREE.Mesh(auraGeo, auraMat);
    root.add(aura);
    food.aura = aura;
    food.color = col;

    // Sprite billboard overlay using the food-source asset (additive so it glows over the proc mesh)
    if (!CritterSystem._foodSpriteTex) {
      CritterSystem._foodSpriteTex = new THREE.TextureLoader().load('assets/food-source-sprite.webp');
    }
    const spriteMat = new THREE.SpriteMaterial({
      map: CritterSystem._foodSpriteTex,
      color: col,
      transparent: true,
      opacity: 0.55,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const fSprite = new THREE.Sprite(spriteMat);
    fSprite.scale.set(1.3, 1.3, 1);
    fSprite.position.y = 0.1;
    root.add(fSprite);
    food.sprite = fSprite;

    return root;
  }

  // ── Position helpers ──────────────────────────────────────────────────────
  _updateCritterPosition(critter) {
    if (!critter.mesh) return;
    const x = SURFACE_R * Math.cos(critter.lat) * Math.cos(critter.lon);
    const y = SURFACE_R * Math.sin(critter.lat);
    const z = SURFACE_R * Math.cos(critter.lat) * Math.sin(critter.lon);
    critter.mesh.position.set(x, y, z);
    // Orient outward from planet
    critter.mesh.lookAt(0, 0, 0);
    critter.mesh.rotateX(Math.PI / 2);
  }

  _updateFoodPosition(food) {
    if (!food.mesh) return;
    const r = SURFACE_R - 0.3;
    const x = r * Math.cos(food.lat) * Math.cos(food.lon);
    const y = r * Math.sin(food.lat);
    const z = r * Math.cos(food.lat) * Math.sin(food.lon);
    food.mesh.position.set(x, y, z);
    food.mesh.lookAt(0, 0, 0);
    food.mesh.rotateX(Math.PI / 2);
  }

  // ── Temperature check ─────────────────────────────────────────────────────
  _critterTemp(critter) {
    const x = Math.cos(critter.lat) * Math.cos(critter.lon);
    const y = Math.sin(critter.lat);
    const z = Math.cos(critter.lat) * Math.sin(critter.lon);
    const dot = x * SUN_DIR.x + y * SUN_DIR.y + z * SUN_DIR.z;
    return dot * 0.5 + 0.5;
  }

  // ── Main update ───────────────────────────────────────────────────────────
  update(dt, time, camera, tideLevel, strengthLevel) {
    if (this.paused) return;

    // Difficulty & world type shrink the safe band — harder = narrower safe zone
    const safeMin = SAFE_BAND_MIN - (tideLevel - 0.5) * 0.22 + this.safeShrink;
    const safeMax = SAFE_BAND_MAX + (tideLevel - 0.5) * 0.18 - this.safeShrink;

    // Animate food
    for (const food of this.foods) {
      if (food.eaten) {
        food.respawnTimer -= dt;
        if (food.respawnTimer <= 0) {
          food.eaten = false;
          food.mesh.visible = true;
        }
        continue;
      }
      food.pulsePhase += dt * 1.8;
      if (food.aura) {
        food.aura.material.opacity = 0.08 + Math.sin(food.pulsePhase) * 0.1;
        food.aura.scale.setScalar(1.0 + Math.sin(food.pulsePhase * 1.3) * 0.15);
      }
      // Slowly rotate food cluster
      if (food.mesh) food.mesh.rotation.y += dt * 0.4;
    }

    // ── Morale dynamics pass (TOTAL-WAR-STYLE CONTAGION) ───────────────
    // Run BEFORE per-critter behavior so reaction delay etc. use fresh morale.
    // Cheap because alive critter count is capped at 80 (BASE_CRITTERS hard cap)
    // and we cull aggressively by spatial distance.
    this._updateMorale(dt, safeMin, safeMax);

    // Update critters
    for (let i = this.critters.length - 1; i >= 0; i--) {
      const c = this.critters[i];
      if (!c.alive) {
        c.deathTimer -= dt;
        if (c.deathTimer <= 0) {
          this.group.remove(c.mesh);
          this.critters.splice(i, 1);
        } else {
          // Shrink and fade on death
          const s = Math.max(0, c.deathTimer / 0.8);
          c.mesh.scale.setScalar(s);
        }
        continue;
      }

      const temp = this._critterTemp(c);
      const inDanger = temp < safeMin || temp > safeMax;

      // ── Radiation check (gas giants only) ───────────────
      const radiation = this.vanAllen ? this.vanAllen.getRadiationAt(c.lat) : 0;
      const inRadiation = radiation > 0.15;

      // ── PANIC TIMING ───────────────────────────────────
      // Critters DON'T immediately recognize danger. They tick up a
      // dangerTimer; only after their personal reactionDelay does the
      // flee state actually activate. While they're "ignoring" the
      // danger, they keep wandering — straight into worse trouble.
      const wantsFlee = (inDanger || (inRadiation && this.worldType.isGasGiant));
      if (wantsFlee) {
        c.dangerTimer = (c.dangerTimer || 0) + dt;
      } else {
        c.dangerTimer = 0;
        // Recovered to safe — drop any panic commitment so they wander again
        if (c.panicDuration > 0) {
          c.panicDuration = 0;
          c.wrongWay      = false;
          c.freezePanic   = false;
        }
      }

      // ── State machine ──────────────────────────────────
      // Reaction delay is now DERIVED FROM MORALE each frame, not fixed
      // at spawn. High morale = near-zero delay. Low morale = full delay.
      // This is how a calm colony reacts smartly and a panicking one stalls.
      const behavior = this._deriveBehaviorFromMorale(c);
      c.reactionDelay = behavior.reactionDelay;
      const reactionReady = c.dangerTimer >= c.reactionDelay;
      if (inRadiation && this.worldType.isGasGiant && reactionReady) {
        // Radiation transitions: re-roll panic when first entering this state
        if (c.state !== 'flee_radiation') this._rollPanicCommitment(c);
        c.state = 'flee_radiation';
      } else if (temp > safeMax + 0.08 && reactionReady) {
        if (c.state !== 'flee_burn') this._rollPanicCommitment(c);
        c.state = 'flee_burn';
      } else if (temp < safeMin - 0.08 && reactionReady) {
        if (c.state !== 'flee_freeze') this._rollPanicCommitment(c);
        c.state = 'flee_freeze';
      } else if (!wantsFlee && c.state !== 'eat') {
        c.state = 'wander';
      }
      // Else: critter is "in danger but hasn't reacted yet" — state stays
      // at whatever it was (wander or eat), so it keeps doing dumb things.

      // ── PANIC COMMITMENT TICKDOWN ──────────────────────
      // While a panic commitment is active, the critter is locked into
      // wrongWay or freezePanic. When it expires, re-roll: this gives
      // a chance to escape bad behavior — or persist in it longer.
      if (c.panicDuration > 0) {
        c.panicDuration -= dt;
        if (c.panicDuration <= 0 && wantsFlee) {
          this._rollPanicCommitment(c);
        }
      }

      // ── Movement ────────────────────────────────────────
      let dLon = 0, dLat = 0;
      const fleeSpeed = c.speed * (FLEE_SPEED / WANDER_SPEED) * this.fleeSpeedMult;

      // freezePanic overrides everything except natural wander — they just
      // stand there shivering. Tiny jitter so they aren't dead-still visually.
      const isFrozen = c.freezePanic && wantsFlee;
      // wrongWay inverts the longitudinal flee direction (the lethal one).
      // Latitudinal escape isn't inverted — equator-flight stays correct so
      // the critter still attempts SOME escape. Pure wrong-way longitude is
      // already enough to kill ~half of them.
      const dirMul = c.wrongWay ? -1 : 1;

      if (isFrozen) {
        // Tiny shiver, no real movement
        dLon += Math.sin(time * 12 + c.phase) * 0.0008;
        dLat += Math.cos(time * 14 + c.phase) * 0.0008;
      } else if (c.state === 'flee_radiation') {
        // Even with wrongWay, lat-flee toward equator stays correct so they
        // attempt some escape from the radiation. wrongWay only affects the
        // longitudinal panic drift, which is just noise anyway.
        dLat -= Math.sign(c.lat) * fleeSpeed * dt * (1.5 + radiation * 3.0);
        dLon += dirMul * c.wanderDir * fleeSpeed * 0.4 * dt;
      } else if (c.state === 'flee_burn') {
        dLon -= dirMul * fleeSpeed * dt * (1.0 + (temp - safeMax) * 4.0);
        dLat += (c.lat < 0 ? -1 : 1) * fleeSpeed * 0.3 * dt;
      } else if (c.state === 'flee_freeze') {
        dLon += dirMul * fleeSpeed * dt * (1.0 + (safeMin - temp) * 4.0);
        dLat -= (c.lat < 0 ? -1 : 1) * fleeSpeed * 0.3 * dt;
      } else {
        // Wander: slow sinusoidal drift + some randomness
        dLon += c.wanderDir * c.speed * dt * (0.6 + Math.sin(time * 0.4 + c.phase) * 0.4);
        dLat += Math.sin(time * 0.7 + c.phase * 1.3) * c.speed * dt * 0.25;
        if (rng() < 0.003) c.wanderDir *= -1;
      }

      // Crowding: gently push critters apart from each other.
      // Reduced when frozen-panicked — they don't even shove their neighbors.
      const crowd = this._computeCrowdForce(c, i);
      const crowdMul = isFrozen ? 0.1 : 1.0;
      dLon += crowd.x * dt * 0.3 * crowdMul;
      dLat += crowd.y * dt * 0.2 * crowdMul;

      // ── Player-placed structure influence ──
      // Frozen-panic critters STILL respond to influencer pulls, just much
      // weaker (they're frozen but the structures' enticement leaks through).
      // This is what lets channel placement save panicked critters that would
      // otherwise die in place — but at reduced rate, so structure placement
      // doesn't fully cancel the panic mechanic.
      const struct = this._computeStructureInfluence(c, dt);
      const structMul = isFrozen ? 0.35 : 1.0;
      dLon += struct.dLon * structMul;
      dLat += struct.dLat * structMul;

      c.lon = (c.lon + dLon + Math.PI * 2) % (Math.PI * 2);
      c.lat = Math.max(-Math.PI * 0.45, Math.min(Math.PI * 0.45, c.lat + dLat));

      this._updateCritterPosition(c);

      // ── Food eating ──────────────────────────────────────
      this._checkFoodEating(c, strengthLevel, time);

      // ── Radiation death check ────────────────────────────
      if (inRadiation && this.worldType.isGasGiant) {
        const worldDeathMult = this.worldType.deathRateMultiplier || 1.0;
        // Panic-lethality: low morale critters die much faster. A fully
        // composed critter takes the baseline rate; a fully panicked one
        // takes ~4× the rate. Frozen-panickers get an additional +50%
        // because they're literally standing still in the danger zone.
        const moraleMult = 1.0 + (1.0 - c.morale) * 3.0;
        const freezeMult = c.freezePanic ? 1.5 : 1.0;
        // Colony protection — critters inside a colony's shelter field get
        // a deathRate reduction scaling with tier. Tier 0 = 40% reduction,
        // tier 1 = 65%, tier 2 = 85%. Even tier 0 colonies are a haven.
        const colonyMul = this._colonyShelterMul(c);
        const radDeathChance = radiation * radiation * 0.055 * dt
          * this.deathMult * worldDeathMult * moraleMult * freezeMult * colonyMul;
        if (rng() < radDeathChance) {
          this._killCritter(c, 'irradiated');
          continue;
        }
      }

      // ── Burn/freeze death check ───────────────────────────
      if (inDanger) {
        const dangerDepth = temp > safeMax
          ? (temp - safeMax) / 0.25
          : (safeMin - temp) / 0.25;
        const worldDeathMult = this.worldType.deathRateMultiplier || 1.0;
        const moraleMult = 1.0 + (1.0 - c.morale) * 3.0;
        const freezeMult = c.freezePanic ? 1.5 : 1.0;
        const colonyMul  = this._colonyShelterMul(c);
        const deathChance = dangerDepth * dangerDepth * 0.042 * dt
          * this.deathMult * worldDeathMult * moraleMult * freezeMult * colonyMul;
        if (rng() < deathChance) {
          this._killCritter(c, temp > safeMax ? 'burn' : 'freeze');
          continue;
        }
      }

      // ── Visual update ────────────────────────────────────
      this._animateCritter(c, dt, time, temp, safeMin, safeMax, camera, radiation);
    }

    // Animate death particles
    this._updateDeathParticles(dt);

    // ── Radiation belt HUD ────────────────────────────────
    this._updateRadiationHUD(time);
  }

  _updateRadiationHUD(time) {
    const el = document.getElementById('radiation-warning');
    if (!el) return;

    if (!this.worldType.isGasGiant || !this.vanAllen) {
      el.style.display = 'none';
      return;
    }

    // Count critters currently in radiation zone
    let radCount = 0;
    let maxRad = 0;
    for (const c of this.critters) {
      if (!c.alive) continue;
      const r = this.vanAllen.getRadiationAt(c.lat);
      if (r > 0.15) { radCount++; maxRad = Math.max(maxRad, r); }
    }

    el.style.display = 'block';

    const countEl = document.getElementById('rad-count');
    if (countEl) countEl.textContent = radCount;

    // Pulse the border when critters are in danger
    const pulse = 0.5 + Math.abs(Math.sin(time * 4.0)) * 0.5;
    if (radCount > 0) {
      el.style.borderColor = `rgba(${Math.round(180 + pulse * 75)},0,${Math.round(200 + pulse * 55)},${0.7 + pulse * 0.3})`;
      el.style.boxShadow   = `0 0 ${Math.round(8 + pulse * 18)}px rgba(200,0,255,${0.4 + pulse * 0.4})`;
      el.style.color = `hsl(${285 + Math.round(pulse * 30)}, 100%, ${55 + Math.round(pulse * 20)}%)`;
    } else {
      el.style.borderColor = '#cc00ff44';
      el.style.boxShadow   = 'none';
      el.style.color = '#cc00ff88';
    }
  }

  // ── Morale dynamics ────────────────────────────────────────────────────────
  // Per-frame update of every alive critter's morale [0,1]. Three forces:
  //   1) PERSONAL STRESS — morale falls while in temperature/radiation danger
  //   2) NEIGHBOR CONTAGION — morale is pulled toward the lowest morale of
  //      nearby critters (panic ripples spatially across the colony)
  //   3) RECOVERY — when safe AND no panicked neighbors nearby, morale rises
  //
  // The asymmetry between fall rate and recovery rate is what creates the
  // Total-War-peasant feel: a cohesive crowd resists panic well, but once
  // a few critters break, the contagion accelerates faster than recovery
  // can save them. Skillful play that keeps everyone in the safe zone
  // results in colony-wide calm; neglect produces visible expanding panic
  // ripples.
  //
  // O(N²) but N ≤ 80 (BASE_CRITTERS hard cap) so worst case ~6400 ops/frame
  // which is well under the per-frame budget for a buildless game at 60fps.
  _updateMorale(dt, safeMin, safeMax) {
    const alive = this.critters.filter(c => c.alive);
    if (alive.length === 0) return;

    // Tunable rate constants (in units of per-second). Picked so a critter
    // alone in danger falls from 1.0 → ~0.3 over 4 seconds (allowing a
    // bit of forgiveness before they fully panic), while recovery from
    // 0.3 → 1.0 in calm conditions takes ~7 seconds (the asymmetry).
    const STRESS_FALL_RATE   = 0.18;   // morale lost per second under direct danger
    const NEIGHBOR_PULL_RATE = 0.42;   // morale dragged toward lowest neighbor per second
    const RECOVERY_RATE      = 0.12;   // morale gained per second when fully safe
    const CONTAGION_RADIUS2  = 0.06;   // (lat-radians)² for neighbor detection — ~14°

    // Pass 1: compute "panic pressure" from neighbors for each critter, then
    // apply all morale changes. We accumulate to a separate buffer so the
    // contagion is computed against this frame's start-of-frame morale (so
    // order of iteration doesn't bias the result).
    const newMorale = new Array(alive.length);

    for (let i = 0; i < alive.length; i++) {
      const c = alive[i];

      // Find nearby alive critters and pick the lowest neighbor morale.
      // (Lowest, not average — a single very panicked critter is contagious
      // to all neighbors, like a screaming peasant scattering the line.)
      let minNeighborMorale = 1.0;
      let neighborCount = 0;
      for (let j = 0; j < alive.length; j++) {
        if (j === i) continue;
        const o = alive[j];
        const dLon = c.lon - o.lon;
        const dLat = c.lat - o.lat;
        const d2 = dLon * dLon + dLat * dLat;
        if (d2 < CONTAGION_RADIUS2) {
          neighborCount++;
          if (o.morale < minNeighborMorale) minNeighborMorale = o.morale;
        }
      }

      // Personal stress: is THIS critter currently in danger?
      const temp = this._critterTemp(c);
      const inHeatDanger = temp < safeMin || temp > safeMax;
      const radiation = this.vanAllen ? this.vanAllen.getRadiationAt(c.lat) : 0;
      const inRad = radiation > 0.15 && this.worldType.isGasGiant;
      const personallyStressed = inHeatDanger || inRad;

      // Bravery modulates everything: brave critters resist stress, time, etc.
      const braveMul = 1.0 / Math.max(0.3, c.bravery);   // 0.83 (brave) – 1.67 (timid)

      let delta = 0;

      // Personal stress drives morale DOWN
      if (personallyStressed) {
        // Deeper danger = faster fall
        let stressIntensity = 1.0;
        if (inHeatDanger) {
          const depth = temp > safeMax ? (temp - safeMax) : (safeMin - temp);
          stressIntensity = 1.0 + depth * 3.0;   // 1.0 → 1.75 at edge, more deeper
        }
        if (inRad) stressIntensity = Math.max(stressIntensity, 1.0 + radiation * 4.0);
        delta -= STRESS_FALL_RATE * stressIntensity * braveMul * dt;
      }

      // Neighbor contagion pulls morale toward lowest nearby morale (only if
      // that neighbor is more panicked than us — calm neighbors don't drag
      // us down, but they DO contribute to recovery via pass 3).
      if (neighborCount > 0 && minNeighborMorale < c.morale) {
        const gap = c.morale - minNeighborMorale;
        // Pull strength scales with how many panicked neighbors are around —
        // a single panicker has limited effect, a crowd of panickers is strong.
        // Capped at 1.0 of pull-strength so a panicked neighbor among many
        // calm ones doesn't dominate.
        const crowdMul = Math.min(1.0, neighborCount * 0.35);
        delta -= NEIGHBOR_PULL_RATE * gap * crowdMul * braveMul * dt;
      }

      // Recovery: only when NOT personally stressed AND surrounded by calm
      // (no neighbors with morale below 0.6). This is the part that makes
      // skilled play stable — once everyone's safe and calm, the whole
      // colony resettles together.
      if (!personallyStressed && minNeighborMorale >= 0.6) {
        const room = 1.0 - c.morale;
        delta += RECOVERY_RATE * room * (1.0 / braveMul) * dt;
      }

      newMorale[i] = Math.max(0, Math.min(1, c.morale + delta));
    }

    // Pass 2: commit all morale changes simultaneously
    for (let i = 0; i < alive.length; i++) {
      alive[i].morale = newMorale[i];
    }
  }


  // ── Player-placed structures: registration + per-frame influence ──────────
  // VoxelGrid calls these on every setVoxel(). The critter AI in update()
  // calls _computeStructureInfluence() once per critter and adds the result
  // to dLon/dLat. The combined effect:
  //
  //   CHANNELS → strong attraction within radius, then alignment of motion
  //              along the channel's longitudinal axis. Critters "snap into"
  //              channels and travel along them.
  //   DAMS     → lateral repulsion only (perpendicular to dam axis). Critters
  //              cannot cross a dam, but slide along its length toward
  //              wherever they were already heading.
  //   GATES    → like channels but weaker (the "soft" persuader).
  //   PUMPS    → strong directional push along the pump's axis.
  //   COLONIES → mild attraction (the safe homestead).
  //
  // Panicked critters (low morale) get a STRONGER pull toward channels and
  // gates — they're disoriented and the path of least resistance carries
  // them along. This is the "designers knew how to entice them" lever.
  registerInfluencer(key, info) {
    // info = { lon, lat, type, strength }
    this._influencers.set(key, info);
  }
  unregisterInfluencer(key) {
    this._influencers.delete(key);
  }
  clearInfluencers() {
    this._influencers.clear();
  }

  // Returns dLon, dLat contributions for this frame. dt-scaled.
  _computeStructureInfluence(c, dt) {
    if (this._influencers.size === 0) return { dLon: 0, dLat: 0 };
    let pullLon = 0, pullLat = 0;
    let alignDir = 0;   // signed alignment from nearest channel/gate
    let alignAmt = 0;
    let alignAxis = 'lon';  // 'lon' or 'lat' — network's principal axis
    let alignConf = 1.0;    // network's flow confidence (1.5 if colony-seeking)

    // Panic critters are more susceptible — lower morale = stronger pull.
    // 1.0 at morale=1, up to 2.5 at morale=0.
    const susceptibility = 1.0 + (1.0 - c.morale) * 1.5;

    // Session engineering affinity — the more pieces the player has placed
    // cumulatively, the more strongly critters respond to networks.
    const affinity = this._sessionAffinity();

    // Radii in lon/lat-space. Circumference is 2π so 0.11 lon ≈ 6° ≈
    // ~1.5 voxel widths at the equator. Tuned by trial.
    const ATTRACT_R2 = 0.012;        // (0.11)² — channels/gates pull radius
    const SLIDE_R2   = 0.006;        // (0.077)² — dam repulsion radius
    const COLONY_R2  = 0.020;        // colonies have a wider attraction

    // ── Pre-compute nearest colony for this critter (used by PUMP branch
    // to bounce critters straight toward safety). One pass over the
    // influencer Map's colony entries — cheap, ~5 colonies typical. ──
    let nearestColony = null;
    let nearestD2 = Infinity;
    for (const inf of this._influencers.values()) {
      if (inf.type !== 'colony') continue;
      let dL = inf.lon - c.lon;
      if (dL >  Math.PI) dL -= Math.PI * 2;
      if (dL < -Math.PI) dL += Math.PI * 2;
      const dLa = inf.lat - c.lat;
      const d2 = dL * dL + dLa * dLa;
      if (d2 < nearestD2) { nearestD2 = d2; nearestColony = inf; }
    }

    for (const inf of this._influencers.values()) {
      // Shortest signed lon difference (handle wrap-around at 2π)
      let dLon = inf.lon - c.lon;
      if (dLon >  Math.PI) dLon -= Math.PI * 2;
      if (dLon < -Math.PI) dLon += Math.PI * 2;
      const dLat = inf.lat - c.lat;
      const d2 = dLon * dLon + dLat * dLat;

      // Per-network tier multipliers. Tier 0 baseline, tier 1 IMPROVED
      // (1.5×), tier 2 PREMIUM (2.2×). Channels with higher tier are
      // genuinely irresistible to critters — they slurp right in.
      const netTier = inf.networkTier || 0;
      const tierMul = [1.0, 1.5, 2.2][Math.min(netTier, 2)];

      // ── CHANNEL: strong attraction + along-axis flow ────────────────
      // The attraction itself scales with network tier — a premium channel
      // pulls 2.2× as hard. The downstream swim speed (applied after the
      // loop) also scales with the same multiplier, so upgraded channels
      // actively shoot critters along their length toward the network's
      // colony-seeking flow direction.
      if (inf.type === 'channel' && d2 < ATTRACT_R2) {
        const proximity = 1.0 - (d2 / ATTRACT_R2);
        const pullMag = 0.9 * proximity * susceptibility * tierMul * affinity;
        pullLon += dLon * pullMag * dt;
        pullLat += dLat * pullMag * dt;
        if (proximity > alignAmt) {
          alignAmt = proximity * tierMul * affinity;   // tier + session affinity boost swim
          if (inf.networkFlowDir !== undefined) {
            alignDir = inf.networkFlowDir;
            alignAxis = inf.networkAxis || 'lon';
            alignConf = inf.networkConfidence || 1.0;
          } else {
            alignDir = c.wanderDir;
            alignAxis = 'lon';
            alignConf = 1.0;
          }
        }
      }

      // ── GATE: one-shot velocity KICK in flow direction. ──
      // Gates are velocity boosters — when a critter ENTERS gate radius
      // they get a hard impulse along the network's flow axis, then no
      // further effect until they leave and re-enter another gate. This
      // makes gates the "go go GO" mechanic — combined with a
      // channel-to-colony funnel, critters get accelerated downstream by
      // each gate they pass through, arriving at the colony fast.
      //
      // We track `c._lastGateKey` so staying in a gate doesn't re-kick
      // every frame. Re-entering a different gate (or re-entering after
      // leaving the first) DOES kick again.
      else if (inf.type === 'gate' && d2 < ATTRACT_R2) {
        const proximity = 1.0 - (d2 / ATTRACT_R2);
        // Gentle pull-in so critters who graze the gate's radius get
        // drawn fully into it (otherwise tangential approaches miss the kick)
        const pullMag = 0.35 * proximity * susceptibility * tierMul * affinity;
        pullLon += dLon * pullMag * dt;
        pullLat += dLat * pullMag * dt;
        // Find the influencer cell key for debounce
        const gateKey = inf._cellKey || `${inf.lon.toFixed(3)},${inf.lat.toFixed(3)}`;
        if (c._lastGateKey !== gateKey && proximity > 0.4) {
          // Apply one-shot kick: directional impulse along network axis
          // scaled by tier AND session affinity. Magnitude is intentionally
          // large — one tile's worth of motion in a single frame.
          const kickBase = 0.18;
          const kickMag  = kickBase * (1.0 + netTier * 1.4) * affinity;
          const dir = (inf.networkFlowDir !== undefined) ? inf.networkFlowDir : c.wanderDir;
          if ((inf.networkAxis || 'lon') === 'lat') {
            pullLat += dir * kickMag;
          } else {
            pullLon += dir * kickMag;
          }
          c._lastGateKey = gateKey;
          c._gateBoostT  = 0.35;
        }
        if (inf.networkFlowDir !== undefined && proximity > alignAmt) {
          alignAmt = proximity * tierMul * affinity;
          alignDir = inf.networkFlowDir;
          alignAxis = inf.networkAxis || 'lon';
          alignConf = inf.networkConfidence || 1.0;
        }
      }

      // ── DAM: lateral push only. ──
      else if (inf.type === 'dam' && d2 < SLIDE_R2) {
        const proximity = 1.0 - (d2 / SLIDE_R2);
        const pushMag = 1.4 * proximity;
        pullLon += -Math.sign(dLon) * pushMag * dt;
        pullLat += dLat * 0.05 * dt;
      }

      // ── COLONY: mild safe-zone attraction. ──
      else if (inf.type === 'colony' && d2 < COLONY_R2) {
        const proximity = 1.0 - (d2 / COLONY_R2);
        const pullMag = 0.25 * proximity * susceptibility;
        pullLon += dLon * pullMag * dt;
        pullLat += dLat * pullMag * dt;
      }

      // ── PUMP: BOUNCE critter toward NEAREST COLONY, not just along
      // the network's flow axis. This is the "pump as colony-bouncer"
      // mechanic — when a critter hits a pump, the pump scans for the
      // closest colony anywhere on the planet and shoves them toward it.
      // Strength scales with network tier (1.0 / 1.6 / 2.5). At tier 2
      // the bounce is strong enough to throw critters several cells
      // through the air toward safety. ──
      else if (inf.type === 'pump' && d2 < ATTRACT_R2) {
        const proximity = 1.0 - (d2 / ATTRACT_R2);
        const pumpTier = [1.0, 1.6, 2.5][Math.min(netTier, 2)];
        const pushMag = 0.6 * proximity * pumpTier * affinity;
        // Use the colony target we pre-computed for this critter this
        // frame. If no colony exists, fall back to network flow direction.
        if (nearestColony !== null) {
          let dColLon = nearestColony.lon - c.lon;
          if (dColLon >  Math.PI) dColLon -= Math.PI * 2;
          if (dColLon < -Math.PI) dColLon += Math.PI * 2;
          const dColLat = nearestColony.lat - c.lat;
          const dLen = Math.sqrt(dColLon * dColLon + dColLat * dColLat) || 1;
          // Normalize and scale: this is the "bounce" direction
          pullLon += (dColLon / dLen) * pushMag * dt * 3.0;
          pullLat += (dColLat / dLen) * pushMag * dt * 3.0;
          // Also one-shot impulse if newly entering pump radius
          const pumpKey = `pump:${inf.lon.toFixed(3)},${inf.lat.toFixed(3)}`;
          if (c._lastPumpKey !== pumpKey && proximity > 0.45) {
            const bounceImpulse = 0.10 * (1.0 + netTier * 1.0) * affinity;
            pullLon += (dColLon / dLen) * bounceImpulse;
            pullLat += (dColLat / dLen) * bounceImpulse;
            c._lastPumpKey = pumpKey;
          }
        } else if (inf.networkFlowDir !== undefined) {
          // No colonies — just propel along network like before
          if ((inf.networkAxis || 'lon') === 'lat') {
            pullLat += inf.networkFlowDir * pushMag * dt;
          } else {
            pullLon += inf.networkFlowDir * pushMag * dt;
          }
        } else {
          pullLon += c.wanderDir * pushMag * dt;
        }
      }
    }

    // Decay gate-boost timer (critter leaves the gate's influence after
    // ~0.35s and becomes eligible to be kicked by a different gate).
    if (c._gateBoostT && c._gateBoostT > 0) {
      c._gateBoostT -= dt;
      if (c._gateBoostT <= 0) {
        c._lastGateKey = null;   // re-eligible
      }
    }

    if (alignAmt > 0) {
      // "Swim downstream" — boost along-network-axis motion in flow direction.
      // Premium-tier channels swim much faster; networks in colony-seek mode
      // (confidence 1.5) swim 50% faster still — critters bee-line to safety.
      const swimMag = c.speed * 1.2 * alignAmt * alignConf;
      if (alignAxis === 'lat') {
        pullLat += alignDir * swimMag * dt;
      } else {
        pullLon += alignDir * swimMag * dt;
      }
    }

    return { dLon: pullLon, dLat: pullLat };
  }

  // Returns a multiplier ∈ [0.15, 1.0] reducing death chance for critters
  // inside any colony's shelter field. Tier 0 = 0.6 (40% protection),
  // tier 1 = 0.35 (65% protection), tier 2 = 0.15 (85% protection).
  // Best colony wins (we take the lowest multiplier among all in range).
  _colonyShelterMul(c) {
    if (this._influencers.size === 0) return 1.0;
    const SHELTER_R2 = 0.024;   // (~9°)² — slightly larger than COLONY attract
    // Tier 0: 40% protection · Tier 1: 65% · Tier 2: 85% · Tier 3 (BASTIONED): 95%
    const TIER_MULS = [0.60, 0.35, 0.15, 0.05];
    let best = 1.0;
    for (const inf of this._influencers.values()) {
      if (inf.type !== 'colony') continue;
      let dLon = inf.lon - c.lon;
      if (dLon >  Math.PI) dLon -= Math.PI * 2;
      if (dLon < -Math.PI) dLon += Math.PI * 2;
      const dLat = inf.lat - c.lat;
      const d2 = dLon * dLon + dLat * dLat;
      if (d2 < SHELTER_R2) {
        const tier = inf.colonyTier || 0;
        const baseMul = TIER_MULS[Math.min(tier, TIER_MULS.length - 1)];
        // Proximity blend: at the edge of the field the protection drops
        // smoothly toward 1.0 (no protection); at the center it's full.
        const proximity = 1.0 - (d2 / SHELTER_R2);
        const effMul = baseMul + (1.0 - baseMul) * (1.0 - proximity);
        if (effMul < best) best = effMul;
      }
    }
    return best;
  }


  _computeCrowdForce(critter, selfIdx) {
    let fx = 0, fy = 0;
    // Only check nearby neighbours (coarse cull by index proximity)
    const checkRange = Math.min(12, this.critters.length);
    for (let j = 0; j < checkRange; j++) {
      const other = this.critters[j];
      if (j === selfIdx || !other.alive) continue;
      const dLon = critter.lon - other.lon;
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

  _checkFoodEating(critter, strengthLevel, time) {
    if (critter.state === 'flee_burn' || critter.state === 'flee_freeze') return;

    for (const food of this.foods) {
      if (food.eaten) continue;
      const dLon = critter.lon - food.lon;
      const dLat = critter.lat - food.lat;
      if (dLon * dLon + dLat * dLat < 0.07) {
        // Eat!
        food.eaten = true;
        food.respawnTimer = 12 + rng() * 8;
        food.mesh.visible = false;

        // ── STRENGTH INVERSE TO EASE: overpopulation ──────────
        // Higher strength = richer food = MORE baby critters spawned
        const babies = [0, 0, 1, 2, 4][strengthLevel]; // 0,0,1,2,4 babies
        for (let b = 0; b < babies; b++) {
          if (this.critters.length < 80) { // hard cap — big hordes!
            const babyLon = critter.lon + (rng() - 0.5) * 0.3;
            const babyLat = critter.lat + (rng() - 0.5) * 0.2;
            const baby = this._spawnCritter(0, babyLon, babyLat);
            // Babies inherit parent's morale (slightly worse — born confused).
            // This prevents a wave of fresh max-morale babies from suddenly
            // healing a panicking colony via contagion-by-calmness.
            if (baby) baby.morale = Math.max(0.2, critter.morale * 0.85);
            // EVERY baby counts toward peakCount — the survival denominator
            // is "everyone who ever existed", so an exploding colony has
            // to actually keep its new members alive to score well.
            this.peakCount = (this.peakCount || 0) + 1;
            this.overpopBonus += babies;
          }
        }
        if (babies > 0) {
          this._triggerMsg(`🍽 RICH FOOD! +${babies} critters — harder to manage!`, '#ffcc00');
        }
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

    // Play death sfx
    if (window._audioSystem) window._audioSystem.playDeath(cause);

    // ── Witness effect ──
    // Critters near the death site take a sharp morale hit. This is what
    // turns a single bad death into a cascading panic — the witnesses then
    // become panickers themselves, spreading the contagion outward.
    // Effect falls off with distance and is modulated by bravery.
    const WITNESS_RADIUS2 = 0.08;     // (~16° lat) — slightly larger than contagion radius
    const WITNESS_SHOCK   = 0.25;     // magnitude of immediate morale drop at point-blank
    for (const other of this.critters) {
      if (!other.alive || other === critter) continue;
      const dLon = critter.lon - other.lon;
      const dLat = critter.lat - other.lat;
      const d2 = dLon * dLon + dLat * dLat;
      if (d2 < WITNESS_RADIUS2) {
        const proximity = 1 - (d2 / WITNESS_RADIUS2);  // 1 at point blank, 0 at edge
        const braveResist = 1.0 / Math.max(0.3, other.bravery);
        const shock = WITNESS_SHOCK * proximity * braveResist;
        other.morale = Math.max(0, other.morale - shock);
      }
    }

    const isGas = !!(this.worldType && this.worldType.isGasGiant);
    const msgs = isGas ? {
      burn:        ['💥 Crushed by pressure!', '#ff4400'],
      freeze:      ['🫧 Imploded — low pressure!', '#44aaff'],
      irradiated:  ['☢ IRRADIATED!',          '#cc00ff'],
    } : {
      burn:        ['🔥 Scorched!',       '#ff4400'],
      freeze:      ['❄ Frozen solid!',    '#44aaff'],
      irradiated:  ['☢ IRRADIATED!',     '#cc00ff'],
    };
    const [msg, col] = msgs[cause] || msgs.burn;
    this._triggerMsg(msg, col);
  }

  _animateCritter(critter, dt, time, temp, safeMin, safeMax, camera, radiation = 0) {
    if (!critter.mesh) return;
    const t = time + critter.phase;

    // Bobbing motion along surface normal — more pronounced
    // Low-morale critters get an additional jittery tremor on top of the bob,
    // so panicking critters visibly shake. This makes morale ripples readable
    // on screen even when state hasn't yet escalated to flee_*.
    const tremor = (1 - critter.morale) * 0.10
                 * Math.sin(time * 28 + (critter._phaseOffset || 0));
    const bob = Math.sin(t * 2.8) * 0.18 * critter.size + tremor;
    critter.mesh.position.setLength(SURFACE_R + bob);

    // Tail fin waggle — energetic swimming motion
    for (const fin of critter.tailMeshes) {
      const fi = fin.userData.finIndex;
      const panicMult = critter.state === 'flee_radiation' ? 2.2 : 1.0;
      fin.rotation.z = Math.PI / 2 + (fi - 1) * 0.35 + Math.sin(t * 4.5 * panicMult + fi * 1.2) * 0.6;
      fin.rotation.x = Math.sin(t * 3.0 * panicMult + fi * 0.8) * 0.25;
    }

    const inDanger = temp < safeMin || temp > safeMax;
    const inRadiation = radiation > 0.15;

    // ── Glow: radiation overrides all other states ──────
    if (critter.glowMesh) {
      if (inRadiation) {
        // Sickly oscillation between radioactive green and deep violet
        const radPulse = Math.abs(Math.sin(time * 9.0 + critter.phase));
        const radCol = new THREE.Color().setHSL(
          0.78 + radPulse * 0.12,  // violet → green-violet
          1.0,
          0.5 + radPulse * 0.25
        );
        critter.glowMesh.material.color.copy(radCol);
        critter.glowMesh.material.opacity = 0.35 + radPulse * 0.5;
        critter.glowMesh.scale.setScalar(1.4 + Math.sin(time * 14) * 0.5);
      } else if (inDanger) {
        const dangerCol = temp > safeMax ? 0xff2200 : 0x0044ff;
        critter.glowMesh.material.color.setHex(dangerCol);
        critter.glowMesh.material.opacity = 0.25 + Math.abs(Math.sin(time * 7)) * 0.45;
        critter.glowMesh.scale.setScalar(1.3 + Math.sin(time * 10) * 0.4);
      } else if (critter.morale < 0.5) {
        // Not in physical danger but morale is low — show distress glow
        // (the visual "panic ripple" signal). Tinted between the critter's
        // own color (calm) and amber-orange (alarmed). The lower the morale,
        // the more amber it goes and the more it pulses.
        const distress = 1 - (critter.morale / 0.5);   // 0 at morale=0.5, 1 at morale=0
        const baseCol = critter.color;
        const alarm = new THREE.Color(0xff9933);
        critter.glowMesh.material.color.copy(baseCol).lerp(alarm, distress * 0.85);
        critter.glowMesh.material.opacity = 0.18 + distress * 0.30
                                          + Math.abs(Math.sin(time * (3 + distress * 4))) * 0.12;
        critter.glowMesh.scale.setScalar(1.0 + distress * 0.25 + Math.sin(t * (2 + distress * 3)) * 0.15);
      } else {
        critter.glowMesh.material.color.copy(critter.color);
        critter.glowMesh.material.opacity = 0.14 + Math.sin(t * 1.8) * 0.10;
        critter.glowMesh.scale.setScalar(1.0 + Math.sin(t * 2.0) * 0.14);
      }
    }

    // ── Aura ring ───────────────────────────────────────
    if (critter.auraRing) {
      if (inRadiation) {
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

    // ── Billboard sprite always faces camera ─────────────
    if (camera) {
      critter.mesh.children.forEach(child => {
        if (child.userData.billboard) child.lookAt(camera.position);
      });
    }

    // ── Body emissive ────────────────────────────────────
    critter.mesh.children.forEach(child => {
      if (child.userData.isBody && child.material && child.material.emissiveIntensity !== undefined) {
        if (inRadiation) {
          // Body flickers between critter color and ghastly violet
          const rp = Math.sin(time * 11.0 + critter.phase);
          child.material.emissive.setHSL(0.8, 1.0, 0.4 + rp * 0.2);
          child.material.emissiveIntensity = 2.8 + rp * 1.8;
        } else {
          child.material.emissive.copy(critter.color);
          child.material.emissiveIntensity = inDanger
            ? 2.2 + Math.sin(time * 12) * 1.4
            : 1.2 + Math.sin(t * 2.2) * 0.5;
        }
      }
    });

    // ── Body wiggle — radiation causes violent spasms ────
    if (critter.state === 'flee_radiation') {
      critter.mesh.rotation.z = Math.sin(t * 9.0) * 0.35;
      critter.mesh.rotation.x = Math.sin(t * 7.0 + 1.0) * 0.2;
    } else if (critter.state === 'flee_burn' || critter.state === 'flee_freeze') {
      critter.mesh.rotation.z = Math.sin(t * 5) * 0.18;
      critter.mesh.rotation.x = 0;
    } else {
      critter.mesh.rotation.z = Math.sin(t * 1.8) * 0.08;
      critter.mesh.rotation.x = 0;
    }
  }

  // ── Death burst particles ─────────────────────────────────────────────────
  _spawnDeathBurst(pos, color, cause) {
    if (cause === 'irradiated') {
      this._spawnRadiationBurst(pos);
      return;
    }

    const count = 24;
    const positions = new Float32Array(count * 3);
    const velocities = [];
    for (let i = 0; i < count; i++) {
      positions[i * 3]     = pos.x;
      positions[i * 3 + 1] = pos.y;
      positions[i * 3 + 2] = pos.z;
      velocities.push(new THREE.Vector3(
        (Math.random() - 0.5) * 5,
        (Math.random() - 0.5) * 5,
        (Math.random() - 0.5) * 5
      ));
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: cause === 'burn' ? 0xff4400 : 0x44aaff,
      size: 0.7,
      transparent: true,
      opacity: 1.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    this.scene.add(pts);
    this._deathParticles.push({ pts, geo, mat, velocities, life: 1.2, maxLife: 1.2 });
  }

  _spawnRadiationBurst(pos) {
    // Layer 1: dense core — green-purple inner splatter
    const count1 = 32;
    const pos1 = new Float32Array(count1 * 3);
    const vel1 = [];
    for (let i = 0; i < count1; i++) {
      pos1[i * 3] = pos.x; pos1[i * 3 + 1] = pos.y; pos1[i * 3 + 2] = pos.z;
      // Burst outward from planet surface
      const dir = new THREE.Vector3(
        (Math.random() - 0.5), (Math.random() - 0.5), (Math.random() - 0.5)
      ).normalize();
      vel1.push(dir.multiplyScalar(3.5 + Math.random() * 4.5));
    }
    const geo1 = new THREE.BufferGeometry();
    geo1.setAttribute('position', new THREE.BufferAttribute(pos1, 3));
    const mat1 = new THREE.PointsMaterial({
      color: 0xcc00ff, size: 0.9,
      transparent: true, opacity: 1.0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const pts1 = new THREE.Points(geo1, mat1);
    this.scene.add(pts1);
    this._deathParticles.push({ pts: pts1, geo: geo1, mat: mat1, velocities: vel1, life: 1.4, maxLife: 1.4 });

    // Layer 2: secondary ring — radioactive lime green
    const count2 = 20;
    const pos2 = new Float32Array(count2 * 3);
    const vel2 = [];
    for (let i = 0; i < count2; i++) {
      pos2[i * 3] = pos.x; pos2[i * 3 + 1] = pos.y; pos2[i * 3 + 2] = pos.z;
      const theta = (i / count2) * Math.PI * 2;
      // Equatorial ring expanding outward
      const tangent = new THREE.Vector3(pos.y, -pos.x, 0).normalize();
      const bitangent = pos.clone().normalize().cross(tangent);
      const dir = tangent.clone().multiplyScalar(Math.cos(theta))
                          .add(bitangent.clone().multiplyScalar(Math.sin(theta)));
      vel2.push(dir.multiplyScalar(5.0 + Math.random() * 3.0));
    }
    const geo2 = new THREE.BufferGeometry();
    geo2.setAttribute('position', new THREE.BufferAttribute(pos2, 3));
    const mat2 = new THREE.PointsMaterial({
      color: 0x44ff44, size: 0.55,
      transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const pts2 = new THREE.Points(geo2, mat2);
    this.scene.add(pts2);
    this._deathParticles.push({ pts: pts2, geo: geo2, mat: mat2, velocities: vel2, life: 1.8, maxLife: 1.8 });

    // Layer 3: tiny white hot streakers — radiation sparks
    const count3 = 16;
    const pos3 = new Float32Array(count3 * 3);
    const vel3 = [];
    for (let i = 0; i < count3; i++) {
      pos3[i * 3] = pos.x; pos3[i * 3 + 1] = pos.y; pos3[i * 3 + 2] = pos.z;
      const dir = new THREE.Vector3(
        (Math.random() - 0.5), (Math.random() - 0.5), (Math.random() - 0.5)
      ).normalize();
      vel3.push(dir.multiplyScalar(8.0 + Math.random() * 6.0)); // fast streakers
    }
    const geo3 = new THREE.BufferGeometry();
    geo3.setAttribute('position', new THREE.BufferAttribute(pos3, 3));
    const mat3 = new THREE.PointsMaterial({
      color: 0xeeffcc, size: 0.35,
      transparent: true, opacity: 1.0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const pts3 = new THREE.Points(geo3, mat3);
    this.scene.add(pts3);
    this._deathParticles.push({ pts: pts3, geo: geo3, mat: mat3, velocities: vel3, life: 0.7, maxLife: 0.7 });
  }

  _updateDeathParticles(dt) {
    for (let i = this._deathParticles.length - 1; i >= 0; i--) {
      const p = this._deathParticles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.scene.remove(p.pts);
        p.geo.dispose();
        p.mat.dispose();
        this._deathParticles.splice(i, 1);
        continue;
      }
      const posArr = p.geo.attributes.position.array;
      const t = p.life / p.maxLife;
      p.mat.opacity = t * 0.9;
      for (let j = 0; j < p.velocities.length; j++) {
        posArr[j * 3]     += p.velocities[j].x * dt;
        posArr[j * 3 + 1] += p.velocities[j].y * dt;
        posArr[j * 3 + 2] += p.velocities[j].z * dt;
        p.velocities[j].multiplyScalar(0.97); // drag
      }
      p.geo.attributes.position.needsUpdate = true;
    }
  }

  // ── Divert tool: player-placed channel/gate nudges critters ──────────────
  // Called by RoundManager when player places voxels near critters
  divertCritters(worldPos, toolType, strength) {
    const divRadius = 3.5 + strength * 0.8;
    let count = 0;
    for (const c of this.critters) {
      if (!c.alive) continue;
      const cx = SURFACE_R * Math.cos(c.lat) * Math.cos(c.lon);
      const cy = SURFACE_R * Math.sin(c.lat);
      const cz = SURFACE_R * Math.cos(c.lat) * Math.sin(c.lon);
      const dx = cx - worldPos.x, dy = cy - worldPos.y, dz = cz - worldPos.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist < divRadius) {
        // Push critter toward safe zone
        const temp = this._critterTemp(c);
        const pushDir = temp > 0.5 ? -1 : 1; // push away from danger
        const pushStrength = (1.0 - dist / divRadius) * (0.3 + strength * 0.15);
        c.lon = (c.lon + pushDir * pushStrength + Math.PI * 2) % (Math.PI * 2);
        c.state = 'wander'; // reset flee state so they don't fight the push
        count++;
      }
    }
    return count;
  }

  // ── Message helper ────────────────────────────────────────────────────────
  _triggerMsg(msg, color = '#ff4488') {
    const el = document.getElementById('msg-text');
    if (el) {
      el.textContent = msg;
      el.style.color = color;
      el.style.opacity = '1';
      clearTimeout(this._msgTimer);
      this._msgTimer = setTimeout(() => { if (el) el.style.opacity = '0'; }, 2200);
    }
  }

  // ── Getters ───────────────────────────────────────────────────────────────
  getAliveCount()     { return this.critters.filter(c => c.alive).length; }
  // The "denominator" for survival is the peak population — every critter
  // that ever existed this round, originals + babies. If the colony exploded
  // from 22 to 50 via food and only 30 survive, that's 30/50 = 60%, NOT
  // 30/22 = "135%" which was the pre-fix bug producing fake wins.
  getTotalCount()     { return this.peakCount ?? this.totalStartCount; }
  getStartCount()     { return this.totalStartCount; }
  getLostCount()      { return this.lostCount; }
  getCritters()       { return this.critters; }
  getFoods()          { return this.foods; }
  getOverpopBonus()   { return this.overpopBonus; }
}
