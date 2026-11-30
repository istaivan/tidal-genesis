// ========================
// Van Allen Belts — dynamic high-energy radiation zones for gas giants
// Two toroidal shells with GLSL slope-field dot visuals
// Red / purple / violet energetic radiation aesthetic
// ========================
import * as THREE from 'three';
import { CONFIG } from './config.js';

// Inner belt: intense, narrower — hot reds and magentas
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
  uniform vec3  colorA;      // hot inner color
  uniform vec3  colorB;      // cooler outer color
  uniform float beltWidth;   // normalized 0-1 half-width of active zone
  uniform float slopeScale;  // slope field density
  uniform float isInner;     // 1=inner belt, 0=outer belt

  varying vec2  vUv;
  varying vec3  vWorldPos;
  varying vec3  vNormal;

  // Hash for randomness
  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  // Slope field: returns intensity of a field arrow at uv position
  // Arrows point along the magnetic field direction (circumferential)
  float slopeField(vec2 uv, float t) {
    // Grid cell
    vec2 cell  = floor(uv * slopeScale);
    vec2 local = fract(uv * slopeScale) - 0.5;

    // Each cell has a phase offset so arrows vary
    float phase   = hash(cell) * 6.2832 + t * 1.8;
    // Arrow direction: mostly circumferential (along U), with wave
    float angle   = phase * 0.25 + sin(cell.y * 0.8 + t * 0.6) * 0.9;
    vec2  dir     = vec2(cos(angle), sin(angle));

    // Distance from center of arrow body (a short line segment)
    // project local onto dir, perpendicular distance = dot with perp
    vec2  perp    = vec2(-dir.y, dir.x);
    float along   = dot(local, dir);
    float across  = dot(local, perp);

    // Arrow body: thin capsule
    float body    = smoothstep(0.04, 0.01, abs(across))
                  * smoothstep(0.35, 0.28, abs(along));

    // Arrowhead: small dot at tip
    vec2  tip     = dir * 0.28;
    float head    = smoothstep(0.08, 0.02, length(local - tip));

    return clamp(body + head, 0.0, 1.0);
  }

  void main() {
    // vUv.y = 0.5 at equator of torus cross-section
    // We want the belt to fade at edges of the torus
    float edgeFade = 1.0 - abs(vUv.y * 2.0 - 1.0);
    edgeFade = pow(edgeFade, 1.4);

    // Animated slope-field intensity
    vec2 animUV = vec2(
      vUv.x + time * (isInner > 0.5 ? 0.018 : -0.011),
      vUv.y + sin(vUv.x * 6.28 + time * 0.4) * 0.04
    );
    float field  = slopeField(animUV, time);

    // Secondary finer field layer
    vec2 animUV2 = vec2(
      vUv.x * 1.7 - time * 0.009,
      vUv.y * 1.4 + time * 0.022
    );
    float field2 = slopeField(animUV2, time * 1.3) * 0.5;

    float totalField = clamp(field + field2, 0.0, 1.0);

    // Energy pulse along the belt (energy packets sweeping circumferentially)
    float sweep  = sin(vUv.x * 12.566 - time * 2.4 + hash(vec2(floor(vUv.x * 8.0), 0.0)) * 6.28) * 0.5 + 0.5;
    float sweep2 = sin(vUv.x * 18.85  + time * 1.8) * 0.5 + 0.5;
    float energy = pow(sweep * sweep2, 2.0);

    // Color: interpolate colorA (hot/inner) to colorB (cooler/outer)
    // based on energy level — hot packets glow colorA
    vec3  col    = mix(colorB, colorA, energy * 0.7 + totalField * 0.5);

    // Add flickering high-energy streaks
    float streak = pow(max(0.0, sin(vUv.x * 94.25 + time * 5.0)), 12.0);
    col += colorA * streak * 0.8;

    // Final alpha: field dots + energy pulse, faded at torus edges
    float alpha  = (totalField * 0.65 + energy * 0.25 + streak * 0.15)
                 * edgeFade * intensity;

    // Rim brightening (edge of torus glows more)
    float rim    = 1.0 - abs(dot(vNormal, normalize(vWorldPos)));
    alpha       += rim * 0.12 * intensity;

    gl_FragColor  = vec4(col, clamp(alpha, 0.0, 0.85));
  }
`;

export class VanAllenBelts {
  constructor(scene, worldType) {
    this.scene     = scene;
    this.worldType = worldType || {};
    this.meshes    = [];
    this.time      = 0;

    if (!worldType || !worldType.isGasGiant) return; // only for gas giants

    this._build();
  }

  _build() {
    const R = CONFIG.PLANET_RADIUS;

    // Determine belt colors from gas variant
    const variant = this.worldType.gasVariant || 'jovian';
    const configs = this._getBeltConfigs(variant);

    configs.forEach((cfg, idx) => {
      const geo = new THREE.TorusGeometry(
        cfg.radius,      // major radius (distance from planet centre)
        cfg.tubeR,       // tube radius (belt thickness)
        48,              // tube segments
        256              // radial segments — high for smooth slope field
      );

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
        vertexShader:   INNER_VERT,
        fragmentShader: BELT_FRAG,
        transparent:    true,
        depthWrite:     false,
        blending:       THREE.AdditiveBlending,
        side:           THREE.DoubleSide,
      });

      const mesh = new THREE.Mesh(geo, mat);
      // Tilt each belt slightly differently for visual variety
      mesh.rotation.x = Math.PI / 2 + cfg.tilt;
      mesh.rotation.z = cfg.tiltZ || 0;
      this.scene.add(mesh);
      this.meshes.push({ mesh, mat, cfg });
    });

    // Add a continuous volumetric haze shell between the belts
    this._buildHaze();
  }

  _getBeltConfigs(variant) {
    const R = CONFIG.PLANET_RADIUS;

    // Color palettes per gas giant type
    const palettes = {
      jovian: {
        // Hot Jupiter — deep reds, angry magentas, sulfur yellows
        inner: { colorA: 0xff1133, colorB: 0xcc0066 },
        outer: { colorA: 0xaa00ff, colorB: 0x660099 },
        haze:  0x440022,
      },
      neptunian: {
        // Ice giant — cold electric blues, violet, UV white
        inner: { colorA: 0x8800ff, colorB: 0x4400cc },
        outer: { colorA: 0x4422ff, colorB: 0x220088 },
        haze:  0x110044,
      },
      plasma: {
        // Chromatic — full spectrum, ultra-hot whites and violets
        inner: { colorA: 0xff44ff, colorB: 0xaa00ff },
        outer: { colorA: 0xff0088, colorB: 0x8800cc },
        haze:  0x220033,
      },
    };

    const p = palettes[variant] || palettes.jovian;

    return [
      // Inner belt — closer, narrower, more intense
      {
        radius:     R * 1.55,
        tubeR:      R * 0.18,
        intensity:  0.90,
        colorA:     p.inner.colorA,
        colorB:     p.inner.colorB,
        slopeScale: 22.0,
        tilt:       0.08,
        tiltZ:      0.05,
      },
      // Outer belt — farther, wider, more diffuse
      {
        radius:     R * 2.35,
        tubeR:      R * 0.28,
        intensity:  0.60,
        colorA:     p.outer.colorA,
        colorB:     p.outer.colorB,
        slopeScale: 16.0,
        tilt:       -0.12,
        tiltZ:      -0.07,
      },
    ];
  }

  _buildHaze() {
    // Soft glowing disc between and around the belts — the "filling" of radiation
    const R = CONFIG.PLANET_RADIUS;
    const variant = this.worldType.gasVariant || 'jovian';

    const hazeColors = {
      jovian:    0x880033,
      neptunian: 0x330088,
      plasma:    0x660044,
    };
    const hazeColor = new THREE.Color(hazeColors[variant] || 0x880033);

    // Flat disc haze in equatorial plane
    const discGeo = new THREE.RingGeometry(R * 1.2, R * 2.8, 128, 8);
    const discMat = new THREE.ShaderMaterial({
      uniforms: {
        time:  { value: 0 },
        color: { value: hazeColor },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float time;
        uniform vec3  color;
        varying vec2  vUv;
        void main() {
          // Radial fade — bright in middle, fade at inner and outer edges
          float r    = vUv.x; // RingGeometry maps radial to uv.x
          float fade = sin(r * 3.14159);
          // Subtle azimuthal shimmer
          float az   = sin(vUv.y * 31.416 + time * 0.8) * 0.5 + 0.5;
          float a    = fade * (0.06 + az * 0.04);
          gl_FragColor = vec4(color, a);
        }
      `,
      transparent: true,
      depthWrite:  false,
      blending:    THREE.AdditiveBlending,
      side:        THREE.DoubleSide,
    });

    const disc = new THREE.Mesh(discGeo, discMat);
    disc.rotation.x = Math.PI / 2;
    this.scene.add(disc);
    this.meshes.push({ mesh: disc, mat: discMat, isHaze: true });
  }

  update(dt, time) {
    if (!this.meshes.length) return;
    this.time = time;
    for (const entry of this.meshes) {
      if (entry.mat.uniforms && entry.mat.uniforms.time) {
        entry.mat.uniforms.time.value = time;
      }
      // Slow counter-rotation of belts for realism
      if (!entry.isHaze && entry.cfg) {
        entry.mesh.rotation.y += dt * (entry.cfg.radius > CONFIG.PLANET_RADIUS * 2 ? 0.008 : 0.014);
      }
    }
  }

  // Returns radiation intensity 0-1 at a critter's lat/lon position
  // High latitudes = high altitude on gas giant = closer to belt equatorial crossing
  // The belts are equatorial — lat ≈ 0 means you're in the belt plane
  // But critters at extreme latitudes (near poles) are at HIGH ALTITUDE = near inner belt
  getRadiationAt(lat) {
    if (!this.worldType.isGasGiant) return 0;
    // On a gas giant, "latitude" maps to altitude band:
    // lat near 0 = safe equatorial cloud band
    // |lat| > threshold = too high altitude = radiation belt crossing
    const absLat = Math.abs(lat);
    const threshold = Math.PI * 0.28; // ~50° — above this = radiation zone
    if (absLat < threshold) return 0;
    // Radiation ramps up sharply above threshold
    const depth = (absLat - threshold) / (Math.PI * 0.5 - threshold);
    return Math.pow(Math.min(depth, 1.0), 1.5);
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
