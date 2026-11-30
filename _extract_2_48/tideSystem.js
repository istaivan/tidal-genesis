// ========================
// Tide System — danger zones, fluid sim, colony safety
// ========================
import * as THREE from 'three';
import { CONFIG, VOXEL } from './config.js';

export class TideSystem {
  constructor(scene, planet, voxelGrid, moonSystem) {
    this.scene = scene;
    this.planet = planet;
    this.voxelGrid = voxelGrid;
    this.moonSystem = moonSystem;

    this.currentTide = CONFIG.TIDE_BASE;
    this.tideVelocity = 0;
    this.score = 0;
    this.survivalTime = 0;
    this.warningActive = false;
    this.warningTimer = 0;
    this.dangerColonies = new Set();

    this.fluidTimer = 0;
    this.strengthLevel = CONFIG.STRENGTH_DEFAULT;
    this.activeTool = 'channel';

    // Visual danger zone rings
    this._buildDangerRings();

    // Fluid particle system
    this._buildFluidParticles();

    // Tide wave visual
    this._buildTideWave();
  }

  _buildDangerRings() {
    const r = CONFIG.PLANET_RADIUS + 0.5;

    // Burn zone ring (sun side) — orange ring
    const burnGeo = new THREE.TorusGeometry(r * 0.65, 0.4, 8, 80);
    const burnMat = new THREE.MeshBasicMaterial({
      color: 0xff4400,
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.burnRing = new THREE.Mesh(burnGeo, burnMat);
    this.burnRing.rotation.x = Math.PI / 2;
    this.scene.add(this.burnRing);

    // Freeze zone ring (shadow side) — blue ring
    const freezeGeo = new THREE.TorusGeometry(r * 0.65, 0.4, 8, 80);
    const freezeMat = new THREE.MeshBasicMaterial({
      color: 0x0044ff,
      transparent: true,
      opacity: 0.3,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.freezeRing = new THREE.Mesh(freezeGeo, freezeMat);
    this.freezeRing.rotation.x = Math.PI / 2;
    this.freezeRing.rotation.z = Math.PI; // opposite side
    this.scene.add(this.freezeRing);

    // Safe zone indicator — green band
    const safeGeo = new THREE.TorusGeometry(r * 0.75, 0.15, 8, 80);
    const safeMat = new THREE.MeshBasicMaterial({
      color: 0x00ff88,
      transparent: true,
      opacity: 0.15,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.safeRing = new THREE.Mesh(safeGeo, safeMat);
    this.scene.add(this.safeRing);

    // Tide level sphere (invisible outer boundary)
    const tideGeo = new THREE.SphereGeometry(CONFIG.PLANET_RADIUS + 2, 32, 24);
    const tideMat = new THREE.MeshBasicMaterial({
      color: 0x0066aa,
      transparent: true,
      opacity: 0.0,
      wireframe: true,
    });
    this.tideSphere = new THREE.Mesh(tideGeo, tideMat);
    this.scene.add(this.tideSphere);
  }

  _buildFluidParticles() {
    const count = 300;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      // Random positions on planet surface
      const theta = Math.random() * Math.PI * 2;
      const phi = (Math.random() - 0.5) * Math.PI;
      const r = CONFIG.PLANET_RADIUS - CONFIG.ICE_CAP_THICKNESS + Math.random() * 0.5;
      positions[i * 3] = r * Math.cos(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi);
      positions[i * 3 + 2] = r * Math.cos(phi) * Math.sin(theta);

      // Teal-magenta range
      colors[i * 3] = Math.random() > 0.5 ? 0.0 : 0.8;
      colors[i * 3 + 1] = Math.random() * 0.5;
      colors[i * 3 + 2] = 1.0;

      sizes[i] = 1.5 + Math.random() * 2.5;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setAttribute('size', new THREE.BufferAttribute(sizes, 1));

    const mat = new THREE.PointsMaterial({
      size: 0.3,
      vertexColors: true,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    this.fluidParticles = new THREE.Points(geo, mat);
    this.scene.add(this.fluidParticles);
    this.fluidPositions = positions;
    this.fluidParticleCount = count;
  }

  _buildTideWave() {
    // Animated tide wave that sweeps around planet
    const geo = new THREE.TorusGeometry(CONFIG.PLANET_RADIUS + 0.8, 0.3, 8, 120);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x0088ff,
      transparent: true,
      opacity: 0.25,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.tideWave = new THREE.Mesh(geo, mat);
    this.tideWave.rotation.x = Math.PI / 2;
    this.scene.add(this.tideWave);

    // Second tide ring for interference pattern
    const geo2 = new THREE.TorusGeometry(CONFIG.PLANET_RADIUS + 1.1, 0.2, 8, 120);
    const mat2 = new THREE.MeshBasicMaterial({
      color: 0xff00aa,
      transparent: true,
      opacity: 0.18,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.tideWave2 = new THREE.Mesh(geo2, mat2);
    this.tideWave2.rotation.z = Math.PI / 3;
    this.scene.add(this.tideWave2);
  }

  setStrength(level) {
    this.strengthLevel = Math.max(0, Math.min(CONFIG.STRENGTH_LEVELS - 1, level));
    this._updateStrengthUI();
  }

  setTool(tool) {
    this.activeTool = tool;
  }

  _updateStrengthUI() {
    const pct = (this.strengthLevel / (CONFIG.STRENGTH_LEVELS - 1)) * 100;
    const fill = document.getElementById('strength-fill');
    if (fill) fill.style.height = `${pct}%`;
  }

  update(dt, time) {
    this.survivalTime += dt;

    // Compute tide from moons
    const moonTide = this.moonSystem.getTideForce();
    const targetTide = CONFIG.TIDE_BASE + (moonTide - 0.5) * CONFIG.TIDE_AMPLITUDE * 2;

    // Smooth tide changes
    this.tideVelocity += (targetTide - this.currentTide) * 0.5 * dt;
    this.tideVelocity *= 0.98;
    this.currentTide = Math.max(0.05, Math.min(0.95, this.currentTide + this.tideVelocity));

    // Update visual danger rings
    this._updateDangerRings(time);

    // Animate fluid particles
    this._animateFluidParticles(dt, time);

    // Tide wave animation
    this._animateTideWave(dt, time);

    // Check colony safety
    this._checkColonySafety(dt);

    // Update HUD
    this._updateHUD(time);

    // Warning flash
    if (this.warningActive) {
      this.warningTimer -= dt;
      const wf = document.getElementById('warning-flash');
      if (wf) wf.style.opacity = 0.3 + Math.sin(time * 8) * 0.3;
      if (this.warningTimer <= 0) {
        this.warningActive = false;
        if (wf) wf.style.opacity = 0;
      }
    }
  }

  _updateDangerRings(time) {
    const r = CONFIG.PLANET_RADIUS + 0.5;
    const tideOsc = Math.sin(time * 0.4) * 0.1;

    // Burn ring pulses with tide
    this.burnRing.material.opacity = 0.2 + this.currentTide * 0.3 + tideOsc * 0.1;
    this.burnRing.scale.setScalar(1.0 + this.currentTide * 0.08);
    this.burnRing.rotation.y += 0.002;

    // Freeze ring
    this.freezeRing.material.opacity = 0.2 + (1 - this.currentTide) * 0.3;
    this.freezeRing.scale.setScalar(1.0 + (1 - this.currentTide) * 0.06);
    this.freezeRing.rotation.y -= 0.003;

    // Safe ring pulses gently
    this.safeRing.material.opacity = 0.1 + Math.sin(time * 1.5) * 0.07;
    this.safeRing.rotation.y += 0.001;
    this.safeRing.rotation.x = time * 0.05;
  }

  _animateFluidParticles(dt, time) {
    const positions = this.fluidPositions;
    for (let i = 0; i < this.fluidParticleCount; i++) {
      const ix = i * 3;
      // Gentle tide-driven flow
      const x = positions[ix];
      const y = positions[ix + 1];
      const z = positions[ix + 2];
      const r = Math.sqrt(x * x + y * y + z * z);
      const lon = Math.atan2(z, x);
      const lat = Math.asin(Math.max(-1, Math.min(1, y / (r || 1))));

      // Flow in tide direction
      const flowSpeed = (this.currentTide - 0.5) * 0.3 + 0.05;
      const newLon = lon + dt * flowSpeed;
      const newLat = lat + Math.sin(time * 0.3 + i * 0.1) * dt * 0.02;
      const newR = CONFIG.PLANET_RADIUS - CONFIG.ICE_CAP_THICKNESS + Math.sin(time * 2 + i) * 0.3;

      positions[ix] = newR * Math.cos(newLat) * Math.cos(newLon);
      positions[ix + 1] = newR * Math.sin(newLat);
      positions[ix + 2] = newR * Math.cos(newLat) * Math.sin(newLon);
    }
    this.fluidParticles.geometry.attributes.position.needsUpdate = true;
    this.fluidParticles.material.opacity = 0.4 + this.currentTide * 0.3;
  }

  _animateTideWave(dt, time) {
    this.tideWave.rotation.y += dt * this.currentTide * 0.4;
    this.tideWave.rotation.x = Math.PI / 2 + Math.sin(time * 0.3) * 0.3;
    this.tideWave.material.opacity = 0.15 + this.currentTide * 0.25;
    this.tideWave.scale.setScalar(1.0 + Math.sin(time * 0.8) * 0.04);

    this.tideWave2.rotation.y -= dt * (1 - this.currentTide) * 0.3;
    this.tideWave2.rotation.z = Math.PI / 3 + Math.cos(time * 0.4) * 0.2;
    this.tideWave2.material.opacity = 0.1 + (1 - this.currentTide) * 0.2;
  }

  _checkColonySafety(dt) {
    const colonies = this.voxelGrid.getColonyWorldPositions();
    let allSafe = true;
    let newDanger = false;

    for (const col of colonies) {
      const dir = col.pos.clone().normalize();
      // Temperature based on world direction (sun = +X axis)
      const sunDir = new THREE.Vector3(1, 0.2, 0).normalize();
      const dot = dir.dot(sunDir);
      const temp = dot * 0.5 + 0.5; // 0=freeze, 1=burn

      // Tide modulates safe zone
      const safeMin = CONFIG.SAFE_MIN - (this.currentTide - 0.5) * 0.2;
      const safeMax = CONFIG.SAFE_MAX + (this.currentTide - 0.5) * 0.15;

      const inDanger = temp < safeMin || temp > safeMax;
      if (inDanger) {
        allSafe = false;
        if (!this.dangerColonies.has(col.key)) {
          this.dangerColonies.add(col.key);
          newDanger = true;
        }
        // Highlight danger colony mesh
        const mesh = this.voxelGrid.meshes.get(col.key);
        if (mesh) {
          const heat = temp > safeMax;
          mesh.material.emissive.setHex(heat ? 0xff2200 : 0x0022ff);
          mesh.material.emissiveIntensity = 1.0 + Math.sin(Date.now() * 0.01) * 0.5;
        }
      } else {
        this.dangerColonies.delete(col.key);
        const mesh = this.voxelGrid.meshes.get(col.key);
        if (mesh) {
          mesh.material.emissive.setHex(0x004433);
          mesh.material.emissiveIntensity = 0.6;
        }
        // Score for survival
        this.score += CONFIG.COLONY_SAFE_SCORE * dt;
      }
    }

    if (newDanger) {
      this._triggerWarning('⚠ COLONY IN DANGER ZONE!');
    }
  }

  _triggerWarning(msg) {
    this.warningActive = true;
    this.warningTimer = 2.0;
    const el = document.getElementById('msg-text');
    if (el) {
      el.textContent = msg;
      el.style.opacity = '1';
      setTimeout(() => { el.style.opacity = '0'; }, 2500);
    }
  }

  _updateHUD(time) {
    // Tide bar
    const pct = Math.round(this.currentTide * 100);
    const fill = document.getElementById('tide-bar-fill');
    if (fill) fill.style.width = `${pct}%`;

    // Safe marker
    const safeMarker = document.getElementById('tide-bar-safe-marker');
    if (safeMarker) {
      safeMarker.style.left = `${CONFIG.SAFE_MIN * 100}%`;
      safeMarker.style.width = `${(CONFIG.SAFE_MAX - CONFIG.SAFE_MIN) * 100}%`;
    }

    // Tide force
    const tideForce = document.getElementById('tide-force');
    if (tideForce) tideForce.textContent = this.currentTide.toFixed(2);

    // Colony count
    const colCount = document.getElementById('colony-count');
    if (colCount) colCount.textContent = this.voxelGrid.countColonies();

    // Score
    const scoreEl = document.getElementById('score-val');
    if (scoreEl) scoreEl.textContent = Math.floor(this.score);
  }

  // Apply tool with strength at grid position
  applyTool(gx, gy, gz, tool, strength) {
    const flowRate = CONFIG.STRENGTH_FLOW_RATES[strength];
    const instability = CONFIG.STRENGTH_INSTABILITY[strength];
    const backlash = CONFIG.STRENGTH_BACKLASH[strength];

    let voxelType = null;
    switch (tool) {
      case 'channel': voxelType = 2; break; // VOXEL.CHANNEL
      case 'dam': voxelType = 3; break;     // VOXEL.DAM
      case 'pump': voxelType = 4; break;    // VOXEL.PUMP
      case 'gate': voxelType = 5; break;    // VOXEL.GATE
      case 'colony': voxelType = 6; break;  // VOXEL.COLONY
      case 'remove': voxelType = 0; break;  // VOXEL.EMPTY
    }

    if (voxelType === null) return false;

    // Strength-inverse-to-ease: higher strength disturbs tide more
    if (strength >= 3) {
      this.tideVelocity += (Math.random() - 0.5) * instability * 0.5;
      this._triggerWarning(`⚡ HIGH POWER — TIDE UNSTABLE! (×${strength + 1})`);
    }

    // Backlash: chance to break adjacent voxels
    if (Math.random() < backlash) {
      const dx = Math.floor(Math.random() * 3) - 1;
      const dz = Math.floor(Math.random() * 3) - 1;
      const nx = gx + dx;
      const nz = gz + dz;
      if (nx >= 0 && nx < 30 && nz >= 0 && nz < 30) {
        const adjType = this.voxelGrid.getVoxel(nx, gy, nz);
        if (adjType > 0 && adjType !== 6) { // don't auto-remove colonies
          this.voxelGrid.setVoxel(nx, gy, nz, 0);
          this._triggerWarning('💥 BACKLASH! Adjacent voxel destroyed!');
        }
      }
    }

    // Colony limit
    if (voxelType === 6 && this.voxelGrid.countColonies() >= CONFIG.COLONY_MAX) {
      this._triggerWarning(`⛔ Colony limit reached (${CONFIG.COLONY_MAX})`);
      return false;
    }

    this.voxelGrid.setVoxel(gx, gy, gz, voxelType);

    // Pump: actively push tide in a direction
    if (tool === 'pump') {
      this.tideVelocity += (strength >= 2 ? 1 : -1) * flowRate * 0.3;
    }

    return true;
  }

  getTideLevel() { return this.currentTide; }
  getScore() { return Math.floor(this.score); }
  getDangerCount() { return this.dangerColonies.size; }
}
