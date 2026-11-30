// ========================
// Moons — v4.00 Keplerian Orbits, Real Syzygy / Spring-Tide Detection + 8s Forecast,
// Zig P2 Legendre Bulge + D WASM Keplerian Pull!
// ========================
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { rng, randomiseMoon, randomMoonCount } from './sessionSeed.js';

const SUN_DIR = new THREE.Vector3(...CONFIG.SUN_DIRECTION).normalize();

export class MoonSystem {
  constructor(scene, liquidMesh, worldType = null) {
    this.scene = scene;
    this.liquidMesh = liquidMesh;
    this.worldType = worldType || {};
    this.moons = [];
    this.angles = [];

    this._moonTexture = new THREE.TextureLoader().load('assets/moon-texture.webp');
    this.activeMoonCount = randomMoonCount(rng);
    this.moonConfigs = [];
    for (let i = 0; i < this.activeMoonCount; i++) {
      this.moonConfigs.push(randomiseMoon(i, rng));
    }

    // Live Syzygy & 8-second Orbital Forecast state
    this.syzygyState = {
      active: false,
      alignedCount: 0,
      amp: 1.0,
      level: 0,            // 0=neap/normal, 1=rising, 2=spring syzygy, 3=grand syzygy
      forecastInSec: 0,    // >0 when syzygy approaching within 8s
      label: 'TIDAL CALM',
    };
    this._wasSyzygyActive = false;

    this._buildMoons();
    this._buildTidalBulge();
    this._buildUIDisplay();
  }

  _buildMoons() {
    for (let i = 0; i < this.activeMoonCount; i++) {
      const cfg = this.moonConfigs[i];
      this.angles.push(cfg.startAngle);

      const pivotGroup = new THREE.Group();
      pivotGroup.rotation.x = cfg.inclinationX;
      pivotGroup.rotation.y = cfg.inclinationY;
      pivotGroup.rotation.z = cfg.inclinationZ;
      this.scene.add(pivotGroup);

      const moonGroup = new THREE.Group();
      pivotGroup.add(moonGroup);

      const visualSize = Math.max(cfg.size, 0.8) * 2.0;
      const geo = new THREE.IcosahedronGeometry(visualSize, 2);
      const pos = geo.attributes.position;
      for (let v = 0; v < pos.count; v++) {
        const jitter = 1.0 + (rng() - 0.5) * 0.22;
        pos.setXYZ(v, pos.getX(v) * jitter, pos.getY(v) * jitter, pos.getZ(v) * jitter);
      }
      geo.computeVertexNormals();

      const color = new THREE.Color(cfg.color);
      const mat = new THREE.MeshStandardMaterial({
        color,
        map: this._moonTexture,
        roughness: 0.65 + rng() * 0.2,
        metalness: rng() * 0.35,
        emissive: color.clone().multiplyScalar(0.28),
        emissiveIntensity: 0.8,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = cfg.spinTiltX;
      mesh.rotation.z = cfg.spinTiltZ;
      moonGroup.add(mesh);

      // True Keplerian ellipse trail
      const a_orb = cfg.orbitRadius;
      const e_orb = cfg.eccentricity;
      const b_orb = a_orb * Math.sqrt(Math.max(0, 1 - e_orb * e_orb));
      const c_orb = a_orb * e_orb;
      const SEGMENTS = 128;
      const ellipsePoints = [];
      for (let s = 0; s <= SEGMENTS; s++) {
        const E = (s / SEGMENTS) * Math.PI * 2;
        ellipsePoints.push(new THREE.Vector3(a_orb * Math.cos(E) - c_orb, 0, b_orb * Math.sin(E)));
      }
      const trailGeo = new THREE.BufferGeometry().setFromPoints(ellipsePoints);
      const trailMat = new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.38, depthWrite: false });
      const trail = new THREE.Line(trailGeo, trailMat);
      pivotGroup.add(trail);

      const glowGeo = new THREE.SphereGeometry(visualSize * 2.2, 8, 6);
      const glowMat = new THREE.MeshBasicMaterial({
        color, transparent: true, opacity: 0.12,
        blending: THREE.AdditiveBlending, depthWrite: false,
      });
      moonGroup.add(new THREE.Mesh(glowGeo, glowMat));

      this.moons.push({
        pivotGroup, moonGroup, mesh, glowMat, mat, trail, cfg,
        isRetrograde: cfg.retrograde < 0,
        tumbleAngleX: 0, tumbleAngleZ: 0,
      });
    }
  }

  _buildTidalBulge() {
    if (!this.liquidMesh) return;
    const geo = this.liquidMesh.geometry;
    const orig = geo.attributes.position.array;
    this._origPositions   = new Float32Array(orig.length);
    this._origPositions.set(orig);
    this._deformGeo       = geo;
    this._deformPositions = geo.attributes.position;

    const r = CONFIG.PLANET_RADIUS - CONFIG.ICE_CAP_THICKNESS + 0.2;
    const bulgeGeo = new THREE.TorusGeometry(r, 0.22, 6, 72);
    const bulgeMat = new THREE.MeshBasicMaterial({
      color: 0x00ddff, transparent: true, opacity: 0.30,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.bulgeRing = new THREE.Mesh(bulgeGeo, bulgeMat);
    this.bulgeRing.rotation.x = Math.PI / 2;
    this.scene.add(this.bulgeRing);

    const troughGeo = new THREE.TorusGeometry(r, 0.12, 6, 72);
    const troughMat = new THREE.MeshBasicMaterial({
      color: 0x0022aa, transparent: true, opacity: 0.18,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.troughRing = new THREE.Mesh(troughGeo, troughMat);
    this.troughRing.rotation.x = Math.PI / 2;
    this.scene.add(this.troughRing);

    this._smoothTidalDir = new THREE.Vector3(1, 0, 0);
  }

  _updateBulgeRing(tidalVecWorld, dt) {
    if (!this.bulgeRing) return;
    const tidalMag = tidalVecWorld.length();
    if (tidalMag > 0.001) {
      this._smoothTidalDir.lerp(tidalVecWorld.clone().normalize(), Math.min(1, dt * 1.5)).normalize();
    }
    const td = this._smoothTidalDir;
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), td);
    this.bulgeRing.quaternion.copy(q);
    this.bulgeRing.material.opacity = Math.min(0.75, 0.22 + tidalMag * 0.30 + (this.syzygyState.active ? 0.18 : 0));
    this.bulgeRing.material.color.setHex(this.syzygyState.active ? 0xffaa44 : 0x00ddff);

    const q2 = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
    this.troughRing.quaternion.copy(q2);
    this.troughRing.material.opacity = 0.12 + tidalMag * 0.14;
  }

  _buildUIDisplay() {
    const container = document.getElementById('moon-display');
    if (!container) return;
    container.innerHTML = '';
    for (let i = 0; i < this.activeMoonCount; i++) {
      const cfg = this.moonConfigs[i];
      const div = document.createElement('div');
      div.className = 'moon-info';
      div.id = `moon-info-${i}`;
      const dot = document.createElement('div');
      dot.className = 'moon-dot';
      dot.style.background = cfg.color;
      div.appendChild(dot);
      const txt = document.createElement('span');
      txt.id = `moon-txt-${i}`;
      txt.textContent = `M${i + 1} ${cfg.retrograde < 0 ? '↺' : '↻'} —`;
      div.appendChild(txt);
      container.appendChild(div);
    }
  }

  // Predict moon world direction at a future angle offset without mutating scene transforms
  _moonWorldDirAtAngle(moon, angle) {
    const cfg = moon.cfg;
    const a_orb = cfg.orbitRadius;
    const e_orb = cfg.eccentricity;
    const b_orb = a_orb * Math.sqrt(Math.max(0, 1 - e_orb * e_orb));
    const c_orb = a_orb * e_orb;
    const local = new THREE.Vector3(a_orb * Math.cos(angle) - c_orb, 0, b_orb * Math.sin(angle));
    local.applyEuler(moon.pivotGroup.rotation);
    return local.normalize();
  }

  _countAlignedAtDelta(dtAhead) {
    let aligned = 0;
    for (let i = 0; i < this.moons.length; i++) {
      const m = this.moons[i];
      const dir = this._moonWorldDirAtAngle(m, this.angles[i] + m.cfg.speed * dtAhead);
      if (Math.abs(dir.dot(SUN_DIR)) > 0.875) aligned++;
    }
    return aligned;
  }

  update(dt, time) {
    const K = window.TIDAL_KERNEL;
    const tidalVecWorld = new THREE.Vector3();
    let alignedNow = 0;

    for (let i = 0; i < this.moons.length; i++) {
      const moon = this.moons[i];
      const cfg  = moon.cfg;
      this.angles[i] += cfg.speed * dt;
      const a = this.angles[i];
      const a_orb = cfg.orbitRadius;
      const e_orb = cfg.eccentricity;
      const b_orb = a_orb * Math.sqrt(Math.max(0, 1 - e_orb * e_orb));
      const c_orb = a_orb * e_orb;

      const mx = a_orb * Math.cos(a) - c_orb;
      const mz = b_orb * Math.sin(a);
      moon.moonGroup.position.set(mx, 0, mz);

      moon.mesh.rotation.y += cfg.spinSpeed * dt;
      if (cfg.isTumbling) {
        moon.tumbleAngleX += cfg.tumbleX * dt;
        moon.tumbleAngleZ += cfg.tumbleZ * dt;
        moon.mesh.rotation.x = cfg.spinTiltX + Math.sin(moon.tumbleAngleX) * 0.8;
        moon.mesh.rotation.z = cfg.spinTiltZ + Math.cos(moon.tumbleAngleZ) * 0.8;
      }

      const worldPos = new THREE.Vector3();
      moon.moonGroup.getWorldPosition(worldPos);
      const dist = worldPos.length();
      if (dist > 0.1) {
        const dir = worldPos.clone().normalize();
        if (Math.abs(dir.dot(SUN_DIR)) > 0.875) alignedNow++;
        // D WASM inverse-square moon tidal pull!
        const strength = K && K.moon_tidal_pull_x1000
          ? K.moon_tidal_pull_x1000(Math.round(cfg.mass * 1000), Math.round(dist * 1000)) / 1000
          : (cfg.mass / (dist * dist) * 85.0);
        tidalVecWorld.addScaledVector(dir, strength);
      }

      const contrib = this._moonTideScalar(i).toFixed(2);
      const el = document.getElementById(`moon-txt-${i}`);
      if (el) {
        const retLabel = cfg.retrograde < 0 ? '↺' : '↻';
        const inc = Math.round(Math.abs(cfg.inclinationX) * 180 / Math.PI);
        el.textContent = `M${i + 1} ${retLabel} ${inc}° | ${contrib}`;
      }
      moon.glowMat.opacity = 0.08 + Math.abs(parseFloat(contrib)) * 0.18;
      if (moon.trail) moon.trail.material.opacity = 0.28 + (1.0 - e_orb * Math.abs(Math.cos(a))) * 0.18;
    }

    // ── Syzygy & 8-Second Lookahead Forecast (C99 WASM syzygy_amp_x100) ────
    const minNeeded = this.activeMoonCount >= 2 ? 2 : 1;
    const isSyzygy = alignedNow >= minNeeded;
    const amp = K && K.syzygy_amp_x100
      ? K.syzygy_amp_x100(alignedNow, this.activeMoonCount) / 100
      : (isSyzygy ? 1.35 : 1.0);

    let forecastInSec = 0;
    if (!isSyzygy && this.activeMoonCount >= 2) {
      for (let s = 2; s <= 8; s += 2) {
        if (this._countAlignedAtDelta(s) >= minNeeded) {
          forecastInSec = s;
          break;
        }
      }
    }

    const level = isSyzygy ? (alignedNow >= 3 ? 3 : 2) : (forecastInSec > 0 ? 1 : 0);
    const label = level === 3 ? '⚡ GRAND SYZYGY SURGE'
      : level === 2 ? '🌊 SPRING-TIDE SYZYGY'
      : level === 1 ? `🔭 SYZYGY IN ~${forecastInSec}s`
      : '◎ NEAP / STEADY TIDE';

    this.syzygyState = { active: isSyzygy, alignedCount: alignedNow, amp, level, forecastInSec, label };

    if (isSyzygy && !this._wasSyzygyActive) {
      if (window._audioSystem && window._audioSystem.playOrnament) {
        window._audioSystem.playOrnament('syzygy_warn');
      }
    }
    this._wasSyzygyActive = isSyzygy;

    tidalVecWorld.multiplyScalar(amp);
    this._updateBulgeRing(tidalVecWorld, dt);
    const tidalVecLocal = this._worldToLocalTidal(tidalVecWorld);
    this._applyTidalBulge(tidalVecLocal, dt);
  }

  _worldToLocalTidal(worldVec) {
    if (!this.liquidMesh) return worldVec.clone();
    const invMat = new THREE.Matrix4();
    this.liquidMesh.parent.updateWorldMatrix(true, false);
    invMat.copy(this.liquidMesh.parent.matrixWorld).invert();
    return worldVec.clone().transformDirection(invMat);
  }

  _applyTidalBulge(tidalVecLocal, dt) {
    if (!this._origPositions || !this._deformGeo) return;
    const orig   = this._origPositions;
    const posArr = this._deformPositions.array;
    const n      = posArr.length / 3;
    const K      = window.TIDAL_KERNEL;

    const tidalMag = Math.min(tidalVecLocal.length(), 2.4);
    const tidalDir = tidalMag > 0.001 ? tidalVecLocal.clone().normalize() : new THREE.Vector3(1, 0, 0);
    const maxBulge = CONFIG.PLANET_RADIUS * 0.12 * tidalMag;
    const lerpSpeed = Math.min(dt * 0.9, 1.0);

    for (let i = 0; i < n; i++) {
      const ix = i * 3, iy = ix + 1, iz = ix + 2;
      const ox = orig[ix], oy = orig[iy], oz = orig[iz];
      const vlen = Math.sqrt(ox * ox + oy * oy + oz * oz) || 1;
      const vx = ox / vlen, vy = oy / vlen, vz = oz / vlen;
      const dot = vx * tidalDir.x + vy * tidalDir.y + vz * tidalDir.z;
      const P2 = (i % 16 === 0 && K && K.legendre_p2_x1000)
        ? K.legendre_p2_x1000(Math.round(dot * 1000)) / 1000
        : (3.0 * dot * dot - 1.0) * 0.5;
      const disp = maxBulge * P2;
      posArr[ix] += (ox + vx * disp - posArr[ix]) * lerpSpeed;
      posArr[iy] += (oy + vy * disp - posArr[iy]) * lerpSpeed;
      posArr[iz] += (oz + vz * disp - posArr[iz]) * lerpSpeed;
    }

    this._deformPositions.needsUpdate = true;
    this._deformGeo.computeVertexNormals();
  }

  _moonTideScalar(i) {
    const a = this.angles[i];
    const cfg = this.moonConfigs[i];
    return Math.sin(a * 2.0) * cfg.mass;
  }

  getTideForce() {
    let total = 0, maxPossible = 0;
    for (let i = 0; i < this.moons.length; i++) {
      total += this._moonTideScalar(i);
      maxPossible += this.moonConfigs[i].mass;
    }
    if (maxPossible === 0) return 0.5;
    const raw = (total / maxPossible) * this.syzygyState.amp;
    return Math.max(0.05, Math.min(0.95, raw * 0.5 + 0.5));
  }

  getSyzygyState() { return this.syzygyState; }
  getActiveMoonCount() { return this.activeMoonCount; }

  // Restored from v2.60 & wired into FluidParticles + Live .dxf Astrolabe!
  getTidalDirection() {
    const v = new THREE.Vector3();
    for (let i = 0; i < this.moons.length; i++) {
      const moon = this.moons[i];
      const wp = new THREE.Vector3();
      moon.moonGroup.getWorldPosition(wp);
      const dist = wp.length();
      if (dist > 0.1) v.addScaledVector(wp.normalize(), moon.cfg.mass / (dist * dist));
    }
    return v.lengthSq() > 1e-8 ? v.normalize() : (this._smoothTidalDir ? this._smoothTidalDir.clone() : new THREE.Vector3(1, 0, 0));
  }

  getMoonPositions() {
    return this.moons.map(m => {
      const wp = new THREE.Vector3();
      m.moonGroup.getWorldPosition(wp);
      return { pos: wp, color: m.cfg.color, mass: m.cfg.mass, angle: this.angles[m.cfg.index] || 0 };
    });
  }
}
