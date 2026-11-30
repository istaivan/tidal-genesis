// ========================
// Tide System — v4.00 True Sun-Aligned Danger Rings, 4D .ndc Resonance Coupling,
// Fluid Sim Activation, Syzygy Forecast HUD, C99 WASM Backlash & Zero Bare Math.random()!
// ========================
import * as THREE from 'three';
import { CONFIG, VOXEL } from './config.js';
import { rng } from './sessionSeed.js';
import { polyasset } from './polyasset/loader.js';
import { genesisArchive } from './genesisSystems.js';

const SUN_VEC = new THREE.Vector3(...CONFIG.SUN_DIRECTION).normalize();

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
    this.lastResonance = 1.0;

    this._buildDangerRings();
    this._buildFluidParticles();
    this._buildTideWave();
  }

  _buildDangerRings() {
    const R = CONFIG.PLANET_RADIUS + 0.55;
    // Align all 3 rings strictly perpendicular to SUN_VEC so burn sits on +SUN cap,
    // freeze sits on -SUN cap, and safe terminator sits on the true twilight great circle!
    const qSun = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), SUN_VEC);

    this.burnRing = new THREE.Mesh(
      new THREE.TorusGeometry(R * 0.72, 0.24, 8, 80),
      new THREE.MeshBasicMaterial({ color: 0xff4400, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.burnRing.quaternion.copy(qSun);
    this.burnRing.position.copy(SUN_VEC.clone().multiplyScalar(R * 0.68));
    this.scene.add(this.burnRing);

    this.freezeRing = new THREE.Mesh(
      new THREE.TorusGeometry(R * 0.72, 0.24, 8, 80),
      new THREE.MeshBasicMaterial({ color: 0x0055ff, transparent: true, opacity: 0.28, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.freezeRing.quaternion.copy(qSun);
    this.freezeRing.position.copy(SUN_VEC.clone().multiplyScalar(-R * 0.68));
    this.scene.add(this.freezeRing);

    // Terminator Safe Band ring right along the dusk/dawn great circle!
    this.safeRing = new THREE.Mesh(
      new THREE.TorusGeometry(R * 1.01, 0.14, 8, 96),
      new THREE.MeshBasicMaterial({ color: 0x00ff99, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.safeRing.quaternion.copy(qSun);
    this.scene.add(this.safeRing);
  }

  _buildFluidParticles() {
    const count = 300;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const theta = rng() * Math.PI * 2 - Math.PI;
      const phi = (rng() - 0.5) * Math.PI;
      const r = CONFIG.PLANET_RADIUS - CONFIG.ICE_CAP_THICKNESS + rng() * 0.5;
      positions[i * 3]     = r * Math.cos(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi);
      positions[i * 3 + 2] = r * Math.cos(phi) * Math.sin(theta);
      colors[i * 3] = rng() > 0.5 ? 0.0 : 0.75;
      colors[i * 3 + 1] = rng() * 0.55;
      colors[i * 3 + 2] = 1.0;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.3, vertexColors: true, transparent: true, opacity: 0.6,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.fluidParticles = new THREE.Points(geo, mat);
    this.scene.add(this.fluidParticles);
    this.fluidPositions = positions;
    this.fluidParticleCount = count;
  }

  _buildTideWave() {
    this.tideWave = new THREE.Mesh(
      new THREE.TorusGeometry(CONFIG.PLANET_RADIUS + 0.8, 0.26, 8, 120),
      new THREE.MeshBasicMaterial({ color: 0x0088ff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.tideWave.rotation.x = Math.PI / 2;
    this.scene.add(this.tideWave);

    this.tideWave2 = new THREE.Mesh(
      new THREE.TorusGeometry(CONFIG.PLANET_RADIUS + 1.1, 0.18, 8, 120),
      new THREE.MeshBasicMaterial({ color: 0xff00aa, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    this.tideWave2.rotation.z = Math.PI / 3;
    this.scene.add(this.tideWave2);
  }

  setStrength(level) {
    this.strengthLevel = Math.max(0, Math.min(CONFIG.STRENGTH_LEVELS - 1, level));
    const pct = (this.strengthLevel / (CONFIG.STRENGTH_LEVELS - 1)) * 100;
    const fill = document.getElementById('strength-fill');
    if (fill) fill.style.height = `${pct}%`;
  }

  setTool(tool) { this.activeTool = tool; }

  update(dt, time, diffShrink = 0) {
    this.survivalTime += dt;

    // 4D polyasset .ndc tidal-resonance lookup!
    const catIdx = this.planet.worldType?.category === 'gas' ? 2 : this.planet.worldType?.category === 'rocky' ? 1 : 0;
    const syz = this.moonSystem.getSyzygyState();
    const res = polyasset.sampleResonance(catIdx, this.planet.solarIndex || 0, this.currentTide, syz.level);
    this.lastResonance = res;

    const moonTide = this.moonSystem.getTideForce();
    const targetTide = CONFIG.TIDE_BASE + (moonTide - 0.5) * CONFIG.TIDE_AMPLITUDE * 2 * Math.min(1.45, syz.amp);
    this.tideVelocity += (targetTide - this.currentTide) * (0.52 * Math.min(1.5, res * 0.75)) * dt;
    this.tideVelocity *= 0.98;
    this.currentTide = Math.max(0.05, Math.min(0.95, this.currentTide + this.tideVelocity));

    // Active fluid-sim tick (closes dead CONFIG.FLUID_UPDATE_RATE orphan!)
    this.fluidTimer += dt;
    if (this.fluidTimer >= CONFIG.FLUID_UPDATE_RATE) {
      this.fluidTimer = 0;
      if (this.voxelGrid && this.voxelGrid.stepFluid) {
        this.voxelGrid.stepFluid(this.currentTide, res);
      }
    }

    const bounds = this.planet.getSafeBounds(this.currentTide, diffShrink);
    this._updateDangerRings(time, bounds, syz);
    this._animateFluidParticles(dt, time);
    this._animateTideWave(dt, time, syz);
    this._checkColonySafety(dt, bounds);
    this._updateHUD(bounds, syz);

    if (this.warningActive) {
      this.warningTimer -= dt;
      const wf = document.getElementById('warning-flash');
      if (wf) wf.style.opacity = String(0.28 + Math.sin(time * 8) * 0.25);
      if (this.warningTimer <= 0) {
        this.warningActive = false;
        if (wf) wf.style.opacity = '0';
      }
    }
  }

  _updateDangerRings(time, bounds, syz) {
    const R = CONFIG.PLANET_RADIUS + 0.55;
    // Place burn/freeze caps at their TRUE sun-dot latitude cosines!
    const burnCos   = Math.max(0.12, Math.min(0.92, (bounds.safeMax - 0.5) * 2.0));
    const freezeCos = Math.max(0.12, Math.min(0.92, (0.5 - bounds.safeMin) * 2.0));
    const burnRad   = Math.sqrt(Math.max(0.05, 1 - burnCos * burnCos));
    const freezeRad = Math.sqrt(Math.max(0.05, 1 - freezeCos * freezeCos));

    this.burnRing.position.copy(SUN_VEC.clone().multiplyScalar(R * burnCos));
    this.burnRing.scale.setScalar(burnRad / 0.72);
    this.burnRing.material.opacity = Math.min(0.75, 0.22 + this.currentTide * 0.26 + (this.planet.flareSurge || 0) * 0.35);

    this.freezeRing.position.copy(SUN_VEC.clone().multiplyScalar(-R * freezeCos));
    this.freezeRing.scale.setScalar(freezeRad / 0.72);
    this.freezeRing.material.opacity = Math.min(0.7, 0.22 + (1 - this.currentTide) * 0.26);

    const midCos = ((bounds.safeMin + bounds.safeMax) * 0.5 - 0.5) * 2.0;
    this.safeRing.position.copy(SUN_VEC.clone().multiplyScalar(R * midCos));
    this.safeRing.material.opacity = 0.16 + Math.sin(time * 1.6) * 0.06 + (syz.active ? 0.12 : 0);
    this.safeRing.material.color.setHex(syz.active ? 0xffcc44 : 0x00ff99);
  }

  _animateFluidParticles(dt, time) {
    const positions = this.fluidPositions;
    // Align ambient ocean/atmosphere fluid drift with REAL gravitational tidal pull vector!
    const tDir = this.moonSystem && this.moonSystem.getTidalDirection
      ? this.moonSystem.getTidalDirection()
      : null;
    const pullLon = tDir ? Math.atan2(tDir.z, tDir.x) : 0;
    const pullLat = tDir ? Math.asin(Math.max(-1, Math.min(1, tDir.y))) : 0;

    for (let i = 0; i < this.fluidParticleCount; i++) {
      const ix = i * 3;
      const x = positions[ix], y = positions[ix + 1], z = positions[ix + 2];
      const r = Math.hypot(x, y, z) || 1;
      const lon = Math.atan2(z, x);
      const lat = Math.asin(Math.max(-1, Math.min(1, y / r)));
      const flowSpeed = (this.currentTide - 0.5) * 0.32 + 0.05 + Math.sin(pullLon - lon) * 0.14;
      const newLon = lon + dt * flowSpeed;
      const newLat = Math.max(-1.45, Math.min(1.45, lat + (Math.sin(time * 0.3 + i * 0.1) * 0.02 + (pullLat - lat) * 0.04) * dt));
      const newR = CONFIG.PLANET_RADIUS - CONFIG.ICE_CAP_THICKNESS + Math.sin(time * 2 + i) * 0.3;
      positions[ix]     = newR * Math.cos(newLat) * Math.cos(newLon);
      positions[ix + 1] = newR * Math.sin(newLat);
      positions[ix + 2] = newR * Math.cos(newLat) * Math.sin(newLon);
    }
    this.fluidParticles.geometry.attributes.position.needsUpdate = true;
    this.fluidParticles.material.opacity = 0.4 + this.currentTide * 0.3;
  }

  _animateTideWave(dt, time, syz) {
    this.tideWave.rotation.y += dt * this.currentTide * 0.4 * syz.amp;
    this.tideWave.rotation.x = Math.PI / 2 + Math.sin(time * 0.3) * 0.3;
    this.tideWave.material.opacity = Math.min(0.6, 0.15 + this.currentTide * 0.25 + (syz.active ? 0.15 : 0));
    this.tideWave.scale.setScalar(1.0 + Math.sin(time * 0.8) * 0.04);

    this.tideWave2.rotation.y -= dt * (1 - this.currentTide) * 0.3;
    this.tideWave2.rotation.z = Math.PI / 3 + Math.cos(time * 0.4) * 0.2;
    this.tideWave2.material.opacity = 0.1 + (1 - this.currentTide) * 0.2;
  }

  _checkColonySafety(dt, bounds) {
    const colonies = this.voxelGrid.getColonyWorldPositions();
    let newDanger = false;
    for (const col of colonies) {
      const temp = this.planet.getEffectiveTemp(col.lon, col.lat);
      const inDanger = temp < bounds.safeMin || temp > bounds.safeMax;
      if (inDanger) {
        if (!this.dangerColonies.has(col.key)) {
          this.dangerColonies.add(col.key);
          newDanger = true;
        }
        const mesh = this.voxelGrid.meshes.get(col.key);
        if (mesh) {
          mesh.material.emissive.setHex(temp > bounds.safeMax ? 0xff2200 : 0x0022ff);
          mesh.material.emissiveIntensity = 1.0 + Math.sin(Date.now() * 0.01) * 0.5;
        }
      } else {
        this.dangerColonies.delete(col.key);
        const mesh = this.voxelGrid.meshes.get(col.key);
        if (mesh) {
          mesh.material.emissive.setHex(0x004433);
          mesh.material.emissiveIntensity = 0.6;
        }
        this.score += CONFIG.COLONY_SAFE_SCORE * dt;
      }
    }
    if (newDanger) this._triggerWarning('⚠ COLONY IN DANGER ZONE!');
  }

  _triggerWarning(msg) {
    this.warningActive = true;
    this.warningTimer = 2.0;
    const el = document.getElementById('msg-text');
    if (el) {
      el.textContent = msg;
      el.style.color = '#ff6644';
      el.style.opacity = '1';
      setTimeout(() => { if (el) el.style.opacity = '0'; }, 2400);
    }
  }

  _updateHUD(bounds, syz) {
    const pct = Math.round(this.currentTide * 100);
    const fill = document.getElementById('tide-bar-fill');
    if (fill) fill.style.width = `${pct}%`;

    // Safe marker reflects TRUE real-time safe bounds (world + difficulty + tide!)
    const safeMarker = document.getElementById('tide-bar-safe-marker');
    if (safeMarker) {
      safeMarker.style.left  = `${Math.round(bounds.safeMin * 100)}%`;
      safeMarker.style.width = `${Math.max(4, Math.round((bounds.safeMax - bounds.safeMin) * 100))}%`;
    }

    const tideForce = document.getElementById('tide-force');
    if (tideForce) tideForce.textContent = `${this.currentTide.toFixed(2)}×${syz.amp.toFixed(1)}`;

    const colCount = document.getElementById('colony-count');
    if (colCount) colCount.textContent = this.voxelGrid.countColonies();

    const syzPill = document.getElementById('syzygy-forecast');
    if (syzPill) {
      let text = syz.label;
      if (this.planet.solarType?.name === 'Neutron Pulsar' && this.planet.pulsarCountdown > 0 && this.planet.pulsarCountdown < 6) {
        text = `☢ GAMMA SWEEP IN ${Math.ceil(this.planet.pulsarCountdown)}s`;
      } else if (this.planet.flareSurge > 0.65) {
        text = `☀ SOLAR FLARE SURGE (+${Math.round(this.planet.flareSurge * 100)}%)`;
      }
      syzPill.textContent = text;
      syzPill.style.borderColor = syz.level >= 2 || this.planet.flareSurge > 0.65 ? '#ffaa33' : syz.level === 1 ? '#aa77ff' : 'rgba(0,220,255,0.3)';
      syzPill.style.color       = syz.level >= 2 || this.planet.flareSurge > 0.65 ? '#ffcc44' : syz.level === 1 ? '#cc99ff' : '#88ddff';
    }
  }

  applyTool(gx, gy, gz, tool, strength) {
    const K = window.TIDAL_KERNEL;
    const flowRate    = CONFIG.STRENGTH_FLOW_RATES[strength];
    const instability = CONFIG.STRENGTH_INSTABILITY[strength];
    const backlash    = K && K.backlash_x100 ? K.backlash_x100(strength) / 100 : CONFIG.STRENGTH_BACKLASH[strength];

    let voxelType = null;
    switch (tool) {
      case 'channel': voxelType = VOXEL.CHANNEL; break;
      case 'dam':     voxelType = VOXEL.DAM; break;
      case 'pump':    voxelType = VOXEL.PUMP; break;
      case 'gate':    voxelType = VOXEL.GATE; break;
      case 'colony':  voxelType = VOXEL.COLONY; break;
      case 'remove':  voxelType = VOXEL.EMPTY; break;
    }
    if (voxelType === null) return false;

    if (strength >= 3 && tool !== 'remove') {
      this.tideVelocity += (rng() - 0.5) * instability * 0.5;
      this._triggerWarning(`⚡ HIGH POWER — TIDE UNSTABLE! (×${strength + 1})`);
    }

    if (tool !== 'remove' && rng() < backlash) {
      const dx = Math.floor(rng() * 3) - 1;
      const dz = Math.floor(rng() * 3) - 1;
      const nx = ((gx + dx) + CONFIG.GRID_SIZE) % CONFIG.GRID_SIZE;
      const nz = Math.max(0, Math.min(CONFIG.GRID_SIZE - 1, gz + dz));
      const adjType = this.voxelGrid.getVoxel(nx, gy, nz);
      if (adjType > 0 && adjType !== VOXEL.COLONY) {
        this.voxelGrid.flashBreak(nx, gy, nz);
        genesisArchive.roundBacklashCount++;
        genesisArchive.logEvent('backlash', `str=${strength + 1} @ ${nx},${nz}`);
        this._triggerWarning('💥 BACKLASH! Adjacent voxel fractured!');
      }
    }

    if (voxelType === VOXEL.COLONY && this.voxelGrid.countColonies() >= CONFIG.COLONY_MAX) {
      this._triggerWarning(`⛔ Colony limit reached (${CONFIG.COLONY_MAX})`);
      return false;
    }

    this.voxelGrid.setVoxel(gx, gy, gz, voxelType);
    if (tool === 'pump') {
      this.tideVelocity += (strength >= 2 ? 1 : -1) * flowRate * 0.3;
    }
    return true;
  }

  getTideLevel()    { return this.currentTide; }
  getTideVelocity() { return this.tideVelocity; }
  getScore()        { return Math.floor(this.score); }
  getDangerCount()  { return this.dangerColonies.size; }
  getResonance()    { return this.lastResonance; }
}
