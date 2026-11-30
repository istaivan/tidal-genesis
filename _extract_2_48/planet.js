// ========================
// Planet — voxel planet with randomised solar type & axial tilt
// ========================
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { rng, pickSolarType, randomPlanetTilt, randomRotationSpeed } from './sessionSeed.js';

export class Planet {
  constructor(scene, solarOverride = null, worldType = null) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    // ── Per-session randomisation ─────────────────────────
    this.solarType    = solarOverride || pickSolarType(rng);
    this.worldType    = worldType;
    this.axialTilt    = randomPlanetTilt(rng);       // radians
    this.rotSpeed     = randomRotationSpeed(rng);
    this.rotationAngle = rng() * Math.PI * 2;        // random start phase

    // Tilt the whole planet group
    this.group.rotation.z = this.axialTilt;

    // For pulsar: track flicker phase
    this.flickerPhase = 0;

    // World-type visual palette
    this._wt = worldType || {};

    this._buildPlanetCore();
    this._buildLiquidOcean();
    this._buildIceCap();
    this._buildAtmosphere();
    this._buildSunGlow();
    this._announceSolarType();
  }

  _announceSolarType() {
    setTimeout(() => {
      const el = document.getElementById('msg-text');
      if (el) {
        const worldPart = this.worldType ? `${this.worldType.emoji} ${this.worldType.name} · ` : '';
        el.textContent = `${worldPart}☀ ${this.solarType.name} — ${this.solarType.description}`;
        el.style.color = `#${new THREE.Color(...this.solarType.burnColor).getHexString()}`;
        el.style.opacity = '1';
        setTimeout(() => { el.style.opacity = '0'; }, 5000);
      }
      // Update HUD title tint
      const title = document.getElementById('hud-title');
      if (title) {
        title.style.borderColor = `#${new THREE.Color(...this.solarType.burnColor).getHexString()}66`;
        title.style.color = `#${new THREE.Color(...this.solarType.burnColor).getHexString()}`;
        title.style.textShadow = `0 0 14px #${new THREE.Color(...this.solarType.burnColor).getHexString()}`;
      }
      // Show seed + tilt info briefly
      const seedEl = document.getElementById('score-display');
      if (seedEl) {
        const tiltDeg = Math.round(this.axialTilt * 180 / Math.PI);
        seedEl.title = `Tilt: ${tiltDeg}° | Solar: ${this.solarType.name}`;
      }
    }, 500);
  }

  _buildPlanetCore() {
    const r = CONFIG.PLANET_RADIUS - CONFIG.ICE_CAP_THICKNESS - CONFIG.LIQUID_DEPTH;
    const coreCol = this._wt.coreColor || 0x1a0a3a;
    const geo = new THREE.SphereGeometry(r, 48, 36);
    const mat = new THREE.MeshStandardMaterial({
      color: coreCol,
      roughness: 0.9, metalness: 0.1,
      emissive: coreCol, emissiveIntensity: 0.4,
    });
    this.coreMesh = new THREE.Mesh(geo, mat);
    this.group.add(this.coreMesh);
  }

  _buildLiquidOcean() {
    const r = CONFIG.PLANET_RADIUS - CONFIG.ICE_CAP_THICKNESS;
    const geo = new THREE.SphereGeometry(r, 80, 60);
    const loader = new THREE.TextureLoader();
    const texPath = this._wt.liquidTexture || 'assets/liquid-biome-texture.webp';
    const tex = loader.load(texPath);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(3, 2);

    const liqCol = this._wt.liquidColor || 0xaa00ff;
    const liqEmi = this._wt.liquidEmissive || 0x220033;
    const mat = new THREE.MeshStandardMaterial({
      map: tex, color: liqCol,
      roughness: 0.05, metalness: 0.45,
      emissive: liqEmi, emissiveIntensity: 0.6,
      transparent: true,
      opacity: this._wt.isGasGiant ? 0.55 : 0.88,
    });

    // ── Vertex-shader undulation patch ─────────────────────────────────
    // Add wavy distortion to the liquid surface. Multiple sine waves at
    // different frequencies and phases produce believable ocean ripple.
    // The displacement is OUTWARD along the vertex normal so the wave
    // looks like a swell, not a sideways jiggle. Lighting still works
    // because we preserve normals (the displacement is along the existing
    // sphere normal — not exact wave physics but visually right).
    const uniforms = { uTime: { value: 0 } };
    mat.userData.uniforms = uniforms;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = uniforms.uTime;
      shader.vertexShader = `
        uniform float uTime;
        ${shader.vertexShader}
      `.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        // Three orthogonal frequency sine waves driven by position.
        // ~3% of planet radius peak amplitude.
        float wave1 = sin(position.x * 1.6 + uTime * 0.8) * 0.5;
        float wave2 = sin(position.y * 2.1 + uTime * 1.1 + 1.7) * 0.5;
        float wave3 = sin(position.z * 1.3 - uTime * 0.6 + 3.4) * 0.5;
        float swell = (wave1 + wave2 + wave3) * 0.30;   // ~±0.45 worldspace units
        transformed += normalize(position) * swell;
        `
      );
    };
    this._liquidUniforms = uniforms;

    this.liquidMesh = new THREE.Mesh(geo, mat);
    this.liquidMat  = mat;
    this.group.add(this.liquidMesh);
  }

  _buildIceCap() {
    const r = CONFIG.PLANET_RADIUS;
    const geo = new THREE.SphereGeometry(r, 64, 48);
    const loader = new THREE.TextureLoader();
    const texPath = this._wt.surfaceTexture || 'assets/planet-surface-ice.webp';
    const tex = loader.load(texPath);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(4, 3);

    const surCol = this._wt.surfaceColor || 0xaaddff;
    const surEmi = this._wt.surfaceEmissive || 0x112255;
    const surOpa = this._wt.surfaceOpacity !== undefined ? this._wt.surfaceOpacity : 0.72;

    const mat = new THREE.MeshStandardMaterial({
      map: tex, color: surCol,
      roughness: this._wt.category === 'rocky' ? 0.85 : 0.2,
      metalness: this._wt.category === 'rocky' ? 0.05 : 0.15,
      emissive: surEmi, emissiveIntensity: 0.3,
      transparent: true, opacity: surOpa,
    });

    // ── Heat-mirage shimmer for hot worlds ─────────────────────────────
    // Apply a wavy UV offset to the diffuse-texture sampler so the surface
    // texture looks like it's seen through hot rising air. Only applied to
    // genuinely hot world types — lava shelves and gas giants.
    const isHotWorld = (this._wt.id === 'lava_shelf')
      || this._wt.isGasGiant
      || this._wt.category === 'plasma';
    if (isHotWorld) {
      const mirageUni = { uMirageTime: { value: 0 }, uMirageAmount: { value: 0.012 } };
      mat.userData.mirageUniforms = mirageUni;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uMirageTime   = mirageUni.uMirageTime;
        shader.uniforms.uMirageAmount = mirageUni.uMirageAmount;
        // Inject UV distortion in the fragment shader, applied to map() lookup
        shader.fragmentShader = `
          uniform float uMirageTime;
          uniform float uMirageAmount;
          ${shader.fragmentShader}
        `.replace(
          '#include <map_fragment>',
          `
          #ifdef USE_MAP
            vec2 mirageUv = vMapUv;
            float w1 = sin(vMapUv.x * 22.0 + uMirageTime * 1.8) * 0.5;
            float w2 = sin(vMapUv.y * 27.0 + uMirageTime * 2.4 + 1.3) * 0.5;
            mirageUv.x += (w1 + w2) * uMirageAmount;
            mirageUv.y += sin(vMapUv.x * 18.0 - uMirageTime * 1.5) * uMirageAmount * 0.6;
            vec4 sampledDiffuseColor = texture2D( map, mirageUv );
            #ifdef DECODE_VIDEO_TEXTURE
              sampledDiffuseColor = vec4( mix( pow( sampledDiffuseColor.rgb * 0.9478672986 + vec3( 0.0521327014 ), vec3( 2.4 ) ), sampledDiffuseColor.rgb * 0.0773993808, vec3( lessThanEqual( sampledDiffuseColor.rgb, vec3( 0.04045 ) ) ) ), sampledDiffuseColor.w );
            #endif
            diffuseColor *= sampledDiffuseColor;
          #endif
          `
        );
      };
      this._mirageUniforms = mirageUni;
    }

    this.iceMesh = new THREE.Mesh(geo, mat);
    this.iceMat  = mat;
    this.group.add(this.iceMesh);

    // Surface detail overlay (cracks for ice, veins for rocky, bands for gas)
    const crackGeo = new THREE.SphereGeometry(r + 0.06, 32, 24);
    let crackColor = 0x44bbff, crackEmi = 0x004488;
    if (this._wt.category === 'rocky') { crackColor = 0xcc8844; crackEmi = 0x441100; }
    if (this._wt.isGasGiant)           { crackColor = 0xdd9955; crackEmi = 0x442200; }
    if (this._wt.id === 'lava_shelf')  { crackColor = 0xff4400; crackEmi = 0xaa2200; }
    const crackMat = new THREE.MeshStandardMaterial({
      color: crackColor, emissive: crackEmi, emissiveIntensity: 1.0,
      transparent: true, opacity: 0.11,
    });
    this.crackMesh = new THREE.Mesh(crackGeo, crackMat);
    this.crackMat  = crackMat;
    this.group.add(this.crackMesh);
  }

  _buildAtmosphere() {
    const r = CONFIG.PLANET_RADIUS + (this._wt.isGasGiant ? 3.0 : 1.5);
    const geo = new THREE.SphereGeometry(r, 32, 24);

    // Atmosphere tinted by solar type, modified by world type
    const baseAtm  = new THREE.Color(this.solarType.atmosphereColor);
    const worldAtm = this._wt.atmosphereColor ? new THREE.Color(this._wt.atmosphereColor) : null;
    const atmColor = worldAtm ? baseAtm.lerp(worldAtm, 0.6) : baseAtm;

    const mat = new THREE.MeshStandardMaterial({
      color: atmColor,
      transparent: true,
      opacity: this._wt.isGasGiant ? 0.45 : 0.22,
      side: THREE.BackSide,
      emissive: atmColor,
      emissiveIntensity: this._wt.isGasGiant ? 0.7 : 0.4,
    });
    this.atmosphereMesh = new THREE.Mesh(geo, mat);
    this.atmosphereMat  = mat;
    this.group.add(this.atmosphereMesh);
  }

  _buildSunGlow() {
    // The glow is NOT in this.group so it doesn't rotate with the planet —
    // it stays fixed in world space (sun direction is fixed).
    const r = CONFIG.PLANET_RADIUS + 0.35;
    const geo = new THREE.SphereGeometry(r, 48, 36);

    const [bR, bG, bB] = this.solarType.burnColor;
    const [fR, fG, fB] = this.solarType.freezeColor;

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        sunDirection:  { value: new THREE.Vector3(...CONFIG.SUN_DIRECTION).normalize() },
        burnColor:     { value: new THREE.Color(bR, bG, bB) },
        safeColor:     { value: new THREE.Color(0.0, 0.1, 0.2) },
        freezeColor:   { value: new THREE.Color(fR, fG, fB) },
        intensity:     { value: 0.48 * this.solarType.burnIntensity },
        burnIntensity: { value: this.solarType.burnIntensity },
        flickerAmt:    { value: 0.0 },  // updated per frame for pulsar/white dwarf
      },
      vertexShader: `
        varying vec3 vWorldNormal;
        void main() {
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3  sunDirection;
        uniform vec3  burnColor;
        uniform vec3  safeColor;
        uniform vec3  freezeColor;
        uniform float intensity;
        uniform float burnIntensity;
        uniform float flickerAmt;
        varying vec3  vWorldNormal;
        void main() {
          float sunDot = dot(normalize(vWorldNormal), normalize(sunDirection));
          float t = sunDot * 0.5 + 0.5;
          vec3 color;
          float burnEdge = mix(0.60, 0.50, clamp(burnIntensity - 1.0, 0.0, 1.0));
          float freezeEdge = mix(0.40, 0.45, clamp(burnIntensity - 1.0, 0.0, 1.0));
          if (t > burnEdge) {
            color = mix(safeColor, burnColor, (t - burnEdge) / (1.0 - burnEdge));
          } else if (t < freezeEdge) {
            color = mix(freezeColor, safeColor, t / freezeEdge);
          } else {
            color = safeColor;
          }
          float rim = 1.0 - abs(sunDot);
          float flicker = 1.0 + flickerAmt * (sin(vWorldNormal.x * 40.0) * 0.5);
          gl_FragColor = vec4(color * flicker, intensity * (0.35 + rim * 0.65));
        }
      `,
      transparent: true,
      depthWrite:  false,
      blending:    THREE.AdditiveBlending,
      side:        THREE.FrontSide,
    });

    this.sunGlowMesh = new THREE.Mesh(geo, mat);
    this.sunGlowMat  = mat;
    // Add to scene root, not planet group, so it doesn't tilt/rotate
    this.scene.add(this.sunGlowMesh);
  }

  update(dt, time) {
    this.rotationAngle += this.rotSpeed * dt;

    // Rotate surface layers at slightly different rates for parallax
    this.coreMesh.rotation.y  = this.rotationAngle;
    this.iceMesh.rotation.y   = this.rotationAngle * 0.98;
    this.liquidMesh.rotation.y = this.rotationAngle * 1.015;
    this.crackMesh.rotation.y = this.rotationAngle * 0.97;

    // Ice emissive pulse
    this.crackMat.emissiveIntensity = 0.08 + Math.sin(time * 1.2) * 0.06;

    // Liquid shimmer
    this.liquidMat.emissiveIntensity = 0.5 + Math.sin(time * 0.7 + 1.0) * 0.2;

    // Atmosphere shimmer
    this.atmosphereMat.opacity = 0.18 + Math.sin(time * 0.5) * 0.05;

    // Liquid undulation + heat mirage uniforms
    if (this._liquidUniforms) this._liquidUniforms.uTime.value = time;
    if (this._mirageUniforms) this._mirageUniforms.uMirageTime.value = time;

    // ── Solar type special FX ─────────────────────────────
    if (this.solarType.name === 'Neutron Pulsar') {
      // Periodic radiation bursts
      const pulseFreq = 0.8; // Hz
      const pulse = Math.pow(Math.max(0, Math.sin(time * pulseFreq * Math.PI * 2)), 8);
      this.sunGlowMat.uniforms.flickerAmt.value = pulse * 2.5;
      this.sunGlowMat.uniforms.intensity.value  = 0.48 + pulse * 1.2;
    } else if (this.solarType.name === 'White Dwarf') {
      // Erratic flicker
      const flicker = Math.sin(time * 7.3) * Math.sin(time * 13.1) * 0.5;
      this.sunGlowMat.uniforms.flickerAmt.value = flicker;
      this.sunGlowMat.uniforms.intensity.value  = 0.48 + flicker * 0.3;
    } else if (this.solarType.name === 'Red Giant') {
      // Slow swell
      this.sunGlowMat.uniforms.intensity.value = 0.6 + Math.sin(time * 0.15) * 0.18;
    } else {
      this.sunGlowMat.uniforms.intensity.value = 0.48;
      this.sunGlowMat.uniforms.flickerAmt.value = 0;
    }
  }

  // Temperature 0-1 at a world-space normalised direction vector
  getTemperatureAtDir(worldDir) {
    const sun = new THREE.Vector3(...CONFIG.SUN_DIRECTION).normalize();
    const dot = worldDir.dot(sun);
    // Solar intensity scales the effective hot zone
    const t = dot * 0.5 + 0.5;
    return Math.pow(t, 1.0 / this.solarType.burnIntensity);
  }

  getSolarType() { return this.solarType; }

  getSurfacePoint(theta, phi) {
    const r = CONFIG.PLANET_RADIUS;
    return new THREE.Vector3(
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.cos(phi),
      r * Math.sin(phi) * Math.sin(theta)
    );
  }
}
