// ========================
// Van Allen Belts — v4.00 Rust WASM Radiation Field + Syzygy Storm Coupling
// ========================
import * as THREE from 'three';
import { CONFIG } from './config.js';

const INNER_VERT = `
  varying vec2  vUv;
  varying vec3  vWorldPos;
  varying vec3  vNormal;
  void main() {
    vUv       = uv;
    vWorldPos = (modelMatrix * vec4(position, 1.0)).xyz;
    vNormal   = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const BELT_FRAG = `
  uniform float time;
  uniform float intensity;
  uniform vec3  colorA;
  uniform vec3  colorB;
  uniform float beltWidth;
  uniform float slopeScale;
  uniform float isInner;
  varying vec2  vUv;
  varying vec3  vWorldPos;
  varying vec3  vNormal;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

  float slopeField(vec2 uv, float t) {
    vec2 cell  = floor(uv * slopeScale);
    vec2 local = fract(uv * slopeScale) - 0.5;
    float phase = hash(cell) * 6.2832 + t * 1.8;
    float angle = phase * 0.25 + sin(cell.y * 0.8 + t * 0.6) * 0.9;
    vec2  dir   = vec2(cos(angle), sin(angle));
    vec2  perp  = vec2(-dir.y, dir.x);
    float along = dot(local, dir);
    float across = dot(local, perp);
    float body  = smoothstep(0.04, 0.01, abs(across)) * smoothstep(0.35, 0.28, abs(along));
    vec2  tip   = dir * 0.28;
    float head  = smoothstep(0.08, 0.02, length(local - tip));
    return clamp(body + head, 0.0, 1.0);
  }

  void main() {
    float edgeFade = pow(1.0 - abs(vUv.y * 2.0 - 1.0), 1.4);
    vec2 animUV = vec2(vUv.x + time * (isInner > 0.5 ? 0.018 : -0.011), vUv.y + sin(vUv.x * 6.28 + time * 0.4) * 0.04);
    float field  = slopeField(animUV, time);
    vec2 animUV2 = vec2(vUv.x * 1.7 - time * 0.009, vUv.y * 1.4 + time * 0.022);
    float totalField = clamp(field + slopeField(animUV2, time * 1.3) * 0.5, 0.0, 1.0);
    float sweep  = sin(vUv.x * 12.566 - time * 2.4 + hash(vec2(floor(vUv.x * 8.0), 0.0)) * 6.28) * 0.5 + 0.5;
    float sweep2 = sin(vUv.x * 18.85 + time * 1.8) * 0.5 + 0.5;
    float energy = pow(sweep * sweep2, 2.0);
    vec3 col = mix(colorB, colorA, energy * 0.7 + totalField * 0.5);
    float streak = pow(max(0.0, sin(vUv.x * 94.25 + time * 5.0)), 12.0);
    col += colorA * streak * 0.8;
    float alpha = (totalField * 0.65 + energy * 0.25 + streak * 0.15) * edgeFade * intensity;
    float rim = 1.0 - abs(dot(vNormal, normalize(vWorldPos)));
    alpha += rim * 0.12 * intensity;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.88));
  }
`;

export class VanAllenBelts {
  constructor(scene, worldType) {
    this.scene     = scene;
    this.worldType = worldType || {};
    this.meshes    = [];
    this.time      = 0;
    this.stormBoost = 1.0;

    if (!worldType || !worldType.isGasGiant) return;
    this._build();
  }

  _build() {
    const variant = this.worldType.gasVariant || 'jovian';
    const configs = this._getBeltConfigs(variant);
    configs.forEach((cfg, idx) => {
      const geo = new THREE.TorusGeometry(cfg.radius, cfg.tubeR, 40, 200);
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          time:       { value: 0 },
          intensity:  { value: cfg.intensity },
          colorA:     { value: new THREE.Color(cfg.colorA) },
          colorB:     { value: new THREE.Color(cfg.colorB) },
          beltWidth:  { value: 0.5 },
          slopeScale: { value: cfg.slopeScale },
          isInner:    { value: idx === 0 ? 1.0 : 0.0 },
        },
        vertexShader: INNER_VERT,
        fragmentShader: BELT_FRAG,
        transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.rotation.x = Math.PI / 2 + cfg.tilt;
      mesh.rotation.z = cfg.tiltZ || 0;
      this.scene.add(mesh);
      this.meshes.push({ mesh, mat, cfg });
    });
    this._buildHaze();
  }

  _getBeltConfigs(variant) {
    const R = CONFIG.PLANET_RADIUS;
    const palettes = {
      jovian:    { inner: { colorA: 0xff1133, colorB: 0xcc0066 }, outer: { colorA: 0xaa00ff, colorB: 0x660099 } },
      neptunian: { inner: { colorA: 0x8800ff, colorB: 0x4400cc }, outer: { colorA: 0x4422ff, colorB: 0x220088 } },
      plasma:    { inner: { colorA: 0xff44ff, colorB: 0xaa00ff }, outer: { colorA: 0xff0088, colorB: 0x8800cc } },
    };
    const p = palettes[variant] || palettes.jovian;
    return [
      { radius: R * 1.55, tubeR: R * 0.18, intensity: 0.90, colorA: p.inner.colorA, colorB: p.inner.colorB, slopeScale: 22.0, tilt: 0.08, tiltZ: 0.05 },
      { radius: R * 2.35, tubeR: R * 0.28, intensity: 0.60, colorA: p.outer.colorA, colorB: p.outer.colorB, slopeScale: 16.0, tilt: -0.12, tiltZ: -0.07 },
    ];
  }

  _buildHaze() {
    const R = CONFIG.PLANET_RADIUS;
    const variant = this.worldType.gasVariant || 'jovian';
    const hazeColors = { jovian: 0x880033, neptunian: 0x330088, plasma: 0x660044 };
    const discGeo = new THREE.RingGeometry(R * 1.2, R * 2.8, 112, 6);
    const discMat = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, color: { value: new THREE.Color(hazeColors[variant] || 0x880033) } },
      vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `
        uniform float time; uniform vec3 color; varying vec2 vUv;
        void main() {
          float fade = sin(vUv.x * 3.14159);
          float az = sin(vUv.y * 31.416 + time * 0.8) * 0.5 + 0.5;
          gl_FragColor = vec4(color, fade * (0.06 + az * 0.04));
        }
      `,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    });
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.rotation.x = Math.PI / 2;
    this.scene.add(disc);
    this.meshes.push({ mesh: disc, mat: discMat, isHaze: true });
  }

  update(dt, time, syzygyAmp = 1.0, flareSurge = 0) {
    if (!this.meshes.length) return;
    this.time = time;
    this.stormBoost = Math.max(1.0, syzygyAmp + flareSurge * 0.35);
    for (const entry of this.meshes) {
      if (entry.mat.uniforms?.time) entry.mat.uniforms.time.value = time;
      if (entry.mat.uniforms?.intensity && entry.cfg) {
        entry.mat.uniforms.intensity.value = Math.min(1.25, entry.cfg.intensity * this.stormBoost);
      }
      if (!entry.isHaze && entry.cfg) {
        entry.mesh.rotation.y += dt * (entry.cfg.radius > CONFIG.PLANET_RADIUS * 2 ? 0.008 : 0.014) * this.stormBoost;
      }
    }
  }

  getRadiationAt(lat) {
    if (!this.worldType.isGasGiant) return 0;
    const K = window.TIDAL_KERNEL;
    const absMrad = Math.round(Math.abs(lat) * 1000);
    const boostX100 = Math.round((this.stormBoost || 1.0) * 100);
    if (K && K.van_allen_rad_x1000) {
      return K.van_allen_rad_x1000(absMrad, boostX100) / 1000;
    }
    const absLat = Math.abs(lat);
    const threshold = Math.PI * 0.28;
    if (absLat < threshold) return 0;
    const depth = (absLat - threshold) / (Math.PI * 0.5 - threshold);
    return Math.min(1.0, Math.pow(Math.min(depth, 1.0), 1.5) * (this.stormBoost || 1.0));
  }

  dispose() {
    for (const entry of this.meshes) {
      this.scene.remove(entry.mesh);
      entry.mesh.geometry.dispose();
      entry.mat.dispose();
    }
    this.meshes = [];
  }
}
