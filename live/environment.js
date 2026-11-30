// ========================
// Environment — stars, nebula, sun, lighting (v4.00 — 100% Deterministic via rng())
// ========================
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { rng } from './sessionSeed.js';

export class Environment {
  constructor(scene, solarType) {
    this.scene = scene;
    this.solarType = solarType || null;
    this._buildStarfield();
    this._buildNebula();
    this._buildSun();
    this._buildLights();
    this._buildAsteroidBelt();
  }

  _buildStarfield() {
    const count = 3000;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const starColors = [
      [1.0, 0.9, 0.8],
      [0.8, 0.8, 1.0],
      [1.0, 0.7, 0.5],
      [0.6, 0.9, 1.0],
    ];

    for (let i = 0; i < count; i++) {
      const theta = rng() * Math.PI * 2;
      const phi = Math.acos(2 * rng() - 1);
      const r = 180 + rng() * 60;
      positions[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.cos(phi);
      positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
      const c = starColors[Math.floor(rng() * starColors.length)];
      colors[i * 3] = c[0]; colors[i * 3 + 1] = c[1]; colors[i * 3 + 2] = c[2];
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.42, vertexColors: true, transparent: true, opacity: 0.9,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.stars = new THREE.Points(geo, mat);
    this.scene.add(this.stars);
  }

  _buildNebula() {
    const nebulaData = [
      { color: 0x220044, pos: [80, 30, -60], scale: [60, 40, 60] },
      { color: 0x001133, pos: [-90, -20, 50], scale: [70, 50, 70] },
      { color: 0x330011, pos: [40, -60, 80], scale: [50, 35, 50] },
    ];
    for (const nd of nebulaData) {
      const geo = new THREE.SphereGeometry(1, 8, 6);
      const mat = new THREE.MeshBasicMaterial({
        color: nd.color, transparent: true, opacity: 0.08,
        depthWrite: false, side: THREE.BackSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...nd.pos);
      mesh.scale.set(...nd.scale);
      this.scene.add(mesh);
    }
  }

  _buildSun() {
    const st = this.solarType;
    const sunColor  = st ? st.glowColor : 0xffee88;
    const glowColor = st ? st.glowColor : 0xff8800;
    const sunSize   = st ? this._solarSize(st) : 4;

    const sunGeo = new THREE.SphereGeometry(sunSize, 20, 16);
    const sunMat = new THREE.MeshBasicMaterial({ color: sunColor });
    const sunDir = new THREE.Vector3(...CONFIG.SUN_DIRECTION).normalize();
    const sun = new THREE.Mesh(sunGeo, sunMat);
    sun.position.copy(sunDir.clone().multiplyScalar(120));
    this.scene.add(sun);
    this.sun = sun;

    const coronaSize = sunSize * (st && st.name.includes('Giant') ? 5.0 : 3.0);
    const glowMat = new THREE.MeshBasicMaterial({
      color: glowColor, transparent: true, opacity: 0.13,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    const glow = new THREE.Mesh(new THREE.SphereGeometry(coronaSize, 16, 12), glowMat);
    glow.position.copy(sun.position);
    this.scene.add(glow);
    this.sunGlow = glow;
    this.sunGlowMat = glowMat;

    const corona2 = new THREE.Mesh(
      new THREE.SphereGeometry(coronaSize * 1.6, 12, 10),
      new THREE.MeshBasicMaterial({ color: glowColor, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    corona2.position.copy(sun.position);
    this.scene.add(corona2);
    this.corona2 = corona2;
    this.corona2Mat = corona2.material;

    const rayCount = st && st.name === 'Neutron Pulsar' ? 2 : 6;
    this.sunRays = [];
    for (let i = 0; i < rayCount; i++) {
      const rayLen = sunSize * (2 + rng() * 4);
      const rayGeo = new THREE.ConeGeometry(0.25, rayLen, 4);
      const rayMat = new THREE.MeshBasicMaterial({
        color: sunColor, transparent: true, opacity: 0.07,
        blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const ray = new THREE.Mesh(rayGeo, rayMat);
      ray.position.copy(sun.position);
      ray.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
      this.scene.add(ray);
      this.sunRays.push({ mesh: ray, mat: rayMat });
    }
  }

  _solarSize(st) {
    const sizeMap = {
      'Yellow Dwarf': 4.0, 'Red Giant': 11.0, 'Blue Hypergiant': 14.0,
      'Red Dwarf': 2.5, 'White Dwarf': 1.8, 'Neutron Pulsar': 1.2,
    };
    return sizeMap[st.name] || 4.0;
  }

  _buildLights() {
    const st = this.solarType;
    const lightColor  = st ? st.lightColor : 0xffeeaa;
    const lightIntens = st ? Math.min(st.burnIntensity * 2.5, 6.0) : 3.0;
    this.ambientLight = new THREE.AmbientLight(0x080822, 1.5);
    this.scene.add(this.ambientLight);
    const sunDir = new THREE.Vector3(...CONFIG.SUN_DIRECTION).normalize();
    this.dirLight = new THREE.DirectionalLight(lightColor, lightIntens);
    this.dirLight.position.copy(sunDir.clone().multiplyScalar(50));
    this.scene.add(this.dirLight);
    const fillLight = new THREE.DirectionalLight(0x224488, 0.45);
    fillLight.position.set(-50, 0, 0);
    this.scene.add(fillLight);
    this.bioLight = new THREE.PointLight(0xaa00ff, 2.0, 40);
    this.scene.add(this.bioLight);
  }

  _buildAsteroidBelt() {
    const count = 110;
    const mat = new THREE.MeshStandardMaterial({ color: 0x554433, roughness: 0.9, metalness: 0.3 });
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const r = 50 + rng() * 20;
      const y = (rng() - 0.5) * 12;
      const size = 0.1 + rng() * 0.4;
      const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(size, 0), mat);
      mesh.position.set(r * Math.cos(angle), y, r * Math.sin(angle));
      mesh.rotation.set(rng() * Math.PI, rng() * Math.PI, rng() * Math.PI);
      this.scene.add(mesh);
    }
  }

  update(dt, time) {
    this.bioLight.intensity = 1.5 + Math.sin(time * 1.2) * 0.5;
    this.bioLight.color.setHSL(0.75 + Math.sin(time * 0.3) * 0.1, 1.0, 0.5);

    const st = this.solarType;
    if (st && this.sunGlowMat) {
      if (st.name === 'Neutron Pulsar') {
        const cycle = time % 14.0;
        const pulse = cycle > 11.6 ? Math.sin(((cycle - 11.6) / 2.4) * Math.PI) : 0;
        this.sunGlowMat.opacity = 0.06 + pulse * 0.52;
        if (this.corona2Mat) this.corona2Mat.opacity = pulse * 0.32;
        this.sunRays.forEach((r, i) => {
          r.mat.opacity = 0.05 + pulse * 0.42;
          r.mesh.rotation.x += dt * (i % 2 === 0 ? 2.0 : -3.0);
        });
      } else if (st.name === 'Red Giant') {
        this.sunGlowMat.opacity = 0.10 + Math.sin(time * 0.22) * 0.06;
        this.sun.scale.setScalar(1.0 + Math.sin(time * 0.22) * 0.04);
        this.sunRays.forEach(r => { r.mesh.rotation.z += dt * 0.08; });
      } else if (st.name === 'Blue Hypergiant') {
        this.sunGlowMat.opacity = 0.14 + Math.sin(time * 0.25) * 0.05;
        this.sunRays.forEach((r, i) => { r.mesh.scale.setScalar(1.0 + Math.sin(time * 0.5 + i) * 0.15); });
      } else if (st.name === 'White Dwarf') {
        const flicker = Math.sin(time * 7.3) * Math.sin(time * 13.7);
        this.sunGlowMat.opacity = Math.max(0.02, 0.08 + flicker * 0.08);
        this.dirLight.intensity = 3.5 + flicker * 1.5;
      } else {
        this.sunGlowMat.opacity = 0.10 + Math.sin(time * 0.5) * 0.04;
      }
    }
    this.stars.rotation.y += dt * 0.002;
    this.stars.rotation.x += dt * 0.0005;
  }
}
