// ========================
// Moons — radical orbits, tidal bulge deformer
// ========================
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { rng, randomiseMoon, randomMoonCount } from './sessionSeed.js';

export class MoonSystem {
  constructor(scene, liquidMesh, worldType = null) {
    this.scene = scene;
    this.liquidMesh = liquidMesh; // we'll deform this
    this.worldType = worldType || {};
    this.moons = [];
    this.angles = [];

    // Shared moon texture (lazy single instance)
    this._moonTexture = new THREE.TextureLoader().load('assets/moon-texture.webp');

    // Randomise moon count and configs each session
    this.activeMoonCount = randomMoonCount(rng);
    this.moonConfigs = [];
    for (let i = 0; i < this.activeMoonCount; i++) {
      this.moonConfigs.push(randomiseMoon(i, rng));
    }

    this._buildMoons();
    this._buildTidalBulge();
    this._buildUIDisplay();
  }

  _buildMoons() {
    for (let i = 0; i < this.activeMoonCount; i++) {
      const cfg = this.moonConfigs[i];
      this.angles.push(cfg.startAngle);

      // ── Orbit pivot group (carries inclination) ──────────
      const pivotGroup = new THREE.Group();
      // Apply radical ecliptic inclinations — these can be nearly polar
      pivotGroup.rotation.x = cfg.inclinationX;
      pivotGroup.rotation.y = cfg.inclinationY;
      pivotGroup.rotation.z = cfg.inclinationZ;
      this.scene.add(pivotGroup);

      // ── Moon body group (orbits within pivot plane) ──────
      const moonGroup = new THREE.Group();
      pivotGroup.add(moonGroup);

      // Moon mesh with cratered look — boosted size for visibility
      const visualSize = Math.max(cfg.size, 0.8) * 2.0; // minimum visible size, doubled
      const geo = new THREE.IcosahedronGeometry(visualSize, 2);
      // Slightly distort vertices for non-spherical moons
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

      // Apply moon's own axial tilt
      mesh.rotation.x = cfg.spinTiltX;
      mesh.rotation.z = cfg.spinTiltZ;
      moonGroup.add(mesh);

      // ── Orbit trail — true Keplerian ellipse ─────────────
      // Semi-major axis = orbitRadius, eccentricity = e
      // Semi-minor axis b = a * sqrt(1 - e²)
      // Centre of ellipse is offset from focus (planet at origin) by c = a*e along +X
      // Moon position at eccentric anomaly E: x = a*cosE - c,  z = b*sinE
      // We build the ellipse as a line loop in the pivot's XZ plane.
      {
        const a_orb = cfg.orbitRadius;
        const e_orb = cfg.eccentricity;
        const b_orb = a_orb * Math.sqrt(Math.max(0, 1 - e_orb * e_orb));
        const c_orb = a_orb * e_orb; // focus offset

        const SEGMENTS = 128;
        const ellipsePoints = [];
        for (let s = 0; s <= SEGMENTS; s++) {
          const E = (s / SEGMENTS) * Math.PI * 2;
          // XZ plane (Y=0 in pivot local space)
          ellipsePoints.push(new THREE.Vector3(
            a_orb * Math.cos(E) - c_orb,   // X: offset so focus is at origin
            0,
            b_orb * Math.sin(E)             // Z
          ));
        }
        const trailGeo = new THREE.BufferGeometry().setFromPoints(ellipsePoints);
        const trailMat = new THREE.LineBasicMaterial({
          color,
          transparent: true,
          opacity: 0.38,
          depthWrite: false,
        });
        const trail = new THREE.Line(trailGeo, trailMat);
        pivotGroup.add(trail);
        // Store trail reference (replacing torus mesh ref)
        this.moons.push && (cfg._trail = trail); // temp store, pushed below
      }

      // ── Glow halo ────────────────────────────────────────
      const glowGeo = new THREE.SphereGeometry(visualSize * 2.2, 8, 6);
      const glowMat = new THREE.MeshBasicMaterial({
        color,
        transparent: true,
        opacity: 0.12,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const glowMesh = new THREE.Mesh(glowGeo, glowMat);
      moonGroup.add(glowMesh);

      // ── Retrograde label ─────────────────────────────────
      const isRetrograde = cfg.retrograde < 0;
      const trail = cfg._trail; // retrieved from block above
      delete cfg._trail;

      this.moons.push({
        pivotGroup,
        moonGroup,
        mesh,
        glowMat,
        mat,
        trail,
        cfg,
        isRetrograde,
        tumbleAngleX: 0,
        tumbleAngleZ: 0,
      });
    }
  }

  // ── Tidal Bulge Deformer ─────────────────────────────────────────────────
  _buildTidalBulge() {
    if (!this.liquidMesh) return;

    const geo  = this.liquidMesh.geometry;
    const orig = geo.attributes.position.array;
    this._origPositions   = new Float32Array(orig.length);
    this._origPositions.set(orig);
    this._deformGeo       = geo;
    this._deformPositions = geo.attributes.position;

    // ── Bulge indicator ring — visible sweep marker on ocean ──
    // Two antipodal arcs showing where the tidal bulge peaks are
    const r = CONFIG.PLANET_RADIUS - CONFIG.ICE_CAP_THICKNESS + 0.2;

    const bulgeGeo = new THREE.TorusGeometry(r, 0.22, 6, 72);
    const bulgeMat = new THREE.MeshBasicMaterial({
      color: 0x00ddff,
      transparent: true,
      opacity: 0.30,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.bulgeRing = new THREE.Mesh(bulgeGeo, bulgeMat);
    this.bulgeRing.rotation.x = Math.PI / 2;
    this.scene.add(this.bulgeRing);

    // Perpendicular trough ring (darker, depression markers)
    const troughGeo = new THREE.TorusGeometry(r, 0.12, 6, 72);
    const troughMat = new THREE.MeshBasicMaterial({
      color: 0x0022aa,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.troughRing = new THREE.Mesh(troughGeo, troughMat);
    this.troughRing.rotation.x = Math.PI / 2;
    this.scene.add(this.troughRing);

    // Track smoothed tidal direction for ring positioning
    this._smoothTidalDir = new THREE.Vector3(1, 0, 0);
  }

  // Update bulge ring to track tidal direction
  _updateBulgeRing(tidalVecWorld, dt) {
    if (!this.bulgeRing) return;

    const tidalMag = tidalVecWorld.length();
    if (tidalMag > 0.001) {
      // Smooth the direction so the ring glides gracefully
      this._smoothTidalDir.lerp(tidalVecWorld.clone().normalize(), dt * 1.5).normalize();
    }

    // The bulge ring plane must be PERPENDICULAR to the tidal axis
    // (the ring passes through the two peak bulge points on the equator of the tidal axis)
    const td = this._smoothTidalDir;

    // Quaternion to rotate the ring so its axis aligns with the tidal direction
    const defaultAxis = new THREE.Vector3(0, 1, 0); // torus hole-axis default
    const q = new THREE.Quaternion().setFromUnitVectors(defaultAxis, td);
    this.bulgeRing.quaternion.copy(q);
    this.bulgeRing.material.opacity = 0.22 + tidalMag * 0.30;

    // Trough ring: perpendicular to bulge ring, aligned with tidal axis
    const q2 = q.clone().multiply(
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2)
    );
    this.troughRing.quaternion.copy(q2);
    this.troughRing.material.opacity = 0.12 + tidalMag * 0.14;
  }

  // ── UI ───────────────────────────────────────────────────────────────────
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
      const retLabel = cfg.retrograde < 0 ? ' ↺' : ' ↻';
      txt.textContent = `M${i + 1}${retLabel} —`;
      div.appendChild(txt);
      container.appendChild(div);
    }
  }

  // ── Update ───────────────────────────────────────────────────────────────
  update(dt, time) {
    // Net tidal pull vector accumulated in WORLD space
    const tidalVecWorld = new THREE.Vector3();

    for (let i = 0; i < this.moons.length; i++) {
      const moon = this.moons[i];
      const cfg  = moon.cfg;
      this.angles[i] += cfg.speed * dt;
      const a = this.angles[i];
      const a_orb = cfg.orbitRadius;
      const e_orb = cfg.eccentricity;
      const b_orb = a_orb * Math.sqrt(Math.max(0, 1 - e_orb * e_orb));
      const c_orb = a_orb * e_orb; // focus offset (planet is at focus, not centre)

      // Keplerian ellipse: angle `a` treated as eccentric anomaly E
      // x = a*cos(E) - c  (focus at origin),  z = b*sin(E)
      const mx = a_orb * Math.cos(a) - c_orb;
      const mz = b_orb * Math.sin(a);

      // Position in pivot-group's local xz plane — exactly on the ellipse trail
      moon.moonGroup.position.set(mx, 0, mz);

      // Moon's own axial spin
      moon.mesh.rotation.y += cfg.spinSpeed * dt;
      if (cfg.isTumbling) {
        moon.tumbleAngleX += cfg.tumbleX * dt;
        moon.tumbleAngleZ += cfg.tumbleZ * dt;
        moon.mesh.rotation.x = cfg.spinTiltX + Math.sin(moon.tumbleAngleX) * 0.8;
        moon.mesh.rotation.z = cfg.spinTiltZ + Math.cos(moon.tumbleAngleZ) * 0.8;
      }

      // World position of moon body
      const worldPos = new THREE.Vector3();
      moon.moonGroup.getWorldPosition(worldPos);

      // Accumulate tidal pull: direction toward moon, weight = mass / dist²
      const dist = worldPos.length();
      if (dist > 0.1) {
        const strength = cfg.mass / (dist * dist) * 85.0;
        tidalVecWorld.addScaledVector(worldPos.clone().normalize(), strength);
      }

      // HUD
      const contrib = this._moonTideScalar(i).toFixed(2);
      const el = document.getElementById(`moon-txt-${i}`);
      if (el) {
        const retLabel = cfg.retrograde < 0 ? '↺' : '↻';
        const inc = Math.round(Math.abs(cfg.inclinationX) * 180 / Math.PI);
        el.textContent = `M${i + 1} ${retLabel} ${inc}° | ${contrib}`;
      }

      moon.glowMat.opacity = 0.08 + Math.abs(parseFloat(contrib)) * 0.18;
      // Trail opacity — line material, stays consistently visible
      if (moon.trail) moon.trail.material.opacity = 0.28 + (1.0 - e_orb * Math.abs(Math.cos(a))) * 0.18;
    }

    // Update the visible bulge ring in world space (it's not a child of planet group)
    this._updateBulgeRing(tidalVecWorld, dt);

    // Convert tidal vector from world space → planet-local space
    // so the deformation aligns with the planet mesh (which has axial tilt applied)
    const tidalVecLocal = this._worldToLocalTidal(tidalVecWorld);

    this._applyTidalBulge(tidalVecLocal, dt);
  }

  // Convert a world-space direction into the liquid mesh's local space
  _worldToLocalTidal(worldVec) {
    if (!this.liquidMesh) return worldVec.clone();
    // Get the inverse world matrix of the planet group (parent of liquidMesh)
    const invMat = new THREE.Matrix4();
    this.liquidMesh.parent.updateWorldMatrix(true, false);
    invMat.copy(this.liquidMesh.parent.matrixWorld).invert();
    return worldVec.clone().transformDirection(invMat);
  }

  _applyTidalBulge(tidalVecLocal, dt) {
    if (!this._origPositions || !this._deformGeo) return;

    const orig     = this._origPositions;
    const posArr   = this._deformPositions.array;
    const n        = posArr.length / 3;

    const tidalMag = Math.min(tidalVecLocal.length(), 2.2);
    const tidalDir = tidalMag > 0.001
      ? tidalVecLocal.clone().normalize()
      : new THREE.Vector3(1, 0, 0);

    // Strongly exaggerated prolate bulge: ~12% of planet radius at peak.
    // Real moons cause sub-meter ocean tides on Earth — invisible at planet
    // scale. The jam's theme is TIDES so we make the physically-correct P₂
    // deformation visible from any angle.
    const maxBulge = CONFIG.PLANET_RADIUS * 0.12 * tidalMag;

    // Slow lerp so players can watch the bulge glide around the planet
    const lerpSpeed = Math.min(dt * 0.9, 1.0);

    for (let i = 0; i < n; i++) {
      const ix = i * 3, iy = ix + 1, iz = ix + 2;
      const ox = orig[ix], oy = orig[iy], oz = orig[iz];

      // Vertex direction (unit)
      const vlen = Math.sqrt(ox * ox + oy * oy + oz * oz) || 1;
      const vx = ox / vlen, vy = oy / vlen, vz = oz / vlen;

      // Tidal alignment: dot² → two-bulge prolate spheroid
      // dot=+1 or -1 → maximum bulge outward; dot=0 → slight inward depression
      const dot = vx * tidalDir.x + vy * tidalDir.y + vz * tidalDir.z;
      // (3cos²θ - 1)/2  — real Legendre P₂ for tidal deformation
      const P2 = (3.0 * dot * dot - 1.0) * 0.5;
      const disp = maxBulge * P2;

      const tx = ox + vx * disp;
      const ty = oy + vy * disp;
      const tz = oz + vz * disp;

      posArr[ix] += (tx - posArr[ix]) * lerpSpeed;
      posArr[iy] += (ty - posArr[iy]) * lerpSpeed;
      posArr[iz] += (tz - posArr[iz]) * lerpSpeed;
    }

    this._deformPositions.needsUpdate = true;
    this._deformGeo.computeVertexNormals();
  }

  // Scalar tidal contribution for a single moon (for HUD display)
  _moonTideScalar(i) {
    const a = this.angles[i];
    const cfg = this.moonConfigs[i];
    // Phase relative to sun direction gives freeze/burn relevance
    return Math.sin(a * 2.0) * cfg.mass;
  }

  // Returns aggregate tide force [0..1]
  getTideForce() {
    let total = 0;
    let maxPossible = 0;
    for (let i = 0; i < this.moons.length; i++) {
      total += this._moonTideScalar(i);
      maxPossible += this.moonConfigs[i].mass;
    }
    if (maxPossible === 0) return 0.5;
    return (total / maxPossible) * 0.5 + 0.5;
  }

  // Net tidal pull direction (world space) — for external use
  getTidalDirection() {
    const v = new THREE.Vector3();
    for (let i = 0; i < this.moons.length; i++) {
      const moon = this.moons[i];
      const wp = new THREE.Vector3();
      moon.moonGroup.getWorldPosition(wp);
      const dist = wp.length();
      if (dist > 0.1) v.addScaledVector(wp.normalize(), moon.cfg.mass / (dist * dist));
    }
    return v;
  }

  getMoonPositions() {
    return this.moons.map(m => {
      const wp = new THREE.Vector3();
      m.moonGroup.getWorldPosition(wp);
      return wp;
    });
  }

  getActiveMoonCount() { return this.activeMoonCount; }
}
