// ========================
// Planet — v4.00 Canonical Solar Thermodynamics, Safe-Band Authority, Bathymetry & Shader FX
// Fixes v2.60 BUG #1 (solar burnIntensity & flares now genuinely drive gameplay temp!)
// and BUG #2 (worldType.safeMinOverride/safeMaxOverride now honored via C99 WASM kernel!)
// ========================
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { rng, pickSolarType, randomPlanetTilt, randomRotationSpeed, SOLAR_TYPES } from './sessionSeed.js';
import { polyasset } from './polyasset/loader.js';
import { WORLD_TYPES } from './worldTypes.js';

const SUN_VEC = new THREE.Vector3(...CONFIG.SUN_DIRECTION).normalize();

export class Planet {
  constructor(scene, solarOverride = null, worldType = null) {
    this.scene = scene;
    this.group = new THREE.Group();
    scene.add(this.group);

    this.solarType     = solarOverride || pickSolarType(rng);
    this.solarIndex    = Math.max(0, SOLAR_TYPES.findIndex(s => s.name === this.solarType.name));
    this.worldType     = worldType || {};
    this.worldIndex    = Math.max(0, WORLD_TYPES.findIndex(w => w.id === this.worldType.id));
    this.axialTilt     = randomPlanetTilt(rng);
    this.rotSpeed      = randomRotationSpeed(rng);
    this.rotationAngle = rng() * Math.PI * 2;
    this.group.rotation.z = this.axialTilt;

    // Live solar-surge telemetry (0..1) driven by Pulsar gamma sweeps, White Dwarf flares & Red Giant swells!
    this.flareSurge       = 0;
    this.pulsarCountdown  = 0;
    this._lastPulsarBurst = -99;
    this._wt = this.worldType;

    // Live per-world unique phenomenon state (all 8 worlds wired in v4.50!)
    this.jetBands         = [];
    this.vortices         = [];
    this.diamondRain      = null;
    this.blowholes        = [];
    this.magArcs          = [];
    this.riftCurrents     = [];
    this.lightningMesh    = null;
    this.lightningTimer   = 4.0;
    this.lightningBurst   = null; // { lon, lat, life } consumed once by CritterSystem for lightning blooms!
    this.magCoherence     = 1.0;
    this.magmaSurge       = 0.0;
    this.fracturePulse    = 0.0;
    this.phenomenonLabel  = '';

    this._buildPlanetCore();
    this._buildLiquidOcean();
    this._buildIceCap();
    this._buildAtmosphere();
    this._buildSunGlow();
    this._buildWorldPhenomena();
    this._announceSolarType();
  }

  _announceSolarType() {
    setTimeout(() => {
      const el = document.getElementById('msg-text');
      if (el) {
        const worldPart = this.worldType && this.worldType.name ? `${this.worldType.emoji} ${this.worldType.name} · ` : '';
        el.textContent = `${worldPart}☀ ${this.solarType.name} — ${this.solarType.description}`;
        el.style.color = `#${new THREE.Color(...this.solarType.burnColor).getHexString()}`;
        el.style.opacity = '1';
        setTimeout(() => { if (el) el.style.opacity = '0'; }, 4200);
      }
      const title = document.getElementById('hud-title');
      if (title) {
        const hex = new THREE.Color(...this.solarType.burnColor).getHexString();
        title.style.borderColor = `#${hex}66`;
        title.style.color = `#${hex}`;
        title.style.textShadow = `0 0 14px #${hex}`;
      }
    }, 350);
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
        float wave1 = sin(position.x * 1.6 + uTime * 0.8) * 0.5;
        float wave2 = sin(position.y * 2.1 + uTime * 1.1 + 1.7) * 0.5;
        float wave3 = sin(position.z * 1.3 - uTime * 0.6 + 3.4) * 0.5;
        float swell = (wave1 + wave2 + wave3) * 0.30;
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

    const isHotWorld = (this._wt.id === 'lava_shelf')
      || this._wt.isGasGiant
      || this._wt.category === 'plasma';
    if (isHotWorld) {
      const mirageUni = { uMirageTime: { value: 0 }, uMirageAmount: { value: 0.012 } };
      mat.userData.mirageUniforms = mirageUni;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uMirageTime   = mirageUni.uMirageTime;
        shader.uniforms.uMirageAmount = mirageUni.uMirageAmount;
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
    const r = CONFIG.PLANET_RADIUS + 0.35;
    const geo = new THREE.SphereGeometry(r, 48, 36);
    const [bR, bG, bB] = this.solarType.burnColor;
    const [fR, fG, fB] = this.solarType.freezeColor;

    const mat = new THREE.ShaderMaterial({
      uniforms: {
        sunDirection:  { value: SUN_VEC.clone() },
        burnColor:     { value: new THREE.Color(bR, bG, bB) },
        safeColor:     { value: new THREE.Color(0.0, 0.12, 0.22) },
        freezeColor:   { value: new THREE.Color(fR, fG, fB) },
        intensity:     { value: 0.48 * Math.min(1.8, this.solarType.burnIntensity) },
        burnIntensity: { value: this.solarType.burnIntensity },
        flickerAmt:    { value: 0.0 },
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
    this.scene.add(this.sunGlowMesh);
  }

  // ── v4.50 All-8-World Unique Physical & Visual Phenomena ──────────────────
  _buildWorldPhenomena() {
    const wt = this._wt;
    const R = CONFIG.PLANET_RADIUS;

    // 1. Gas Giant Atmospheric Jet-Stream Bands (wires worldType.bandColors!)
    if (wt.isGasGiant && Array.isArray(wt.bandColors) && wt.bandColors.length > 0) {
      const bandLats = [-0.54, -0.18, 0.18, 0.54];
      bandLats.forEach((lat, idx) => {
        const colHex = wt.bandColors[idx % wt.bandColors.length];
        const ringR = (R + 0.24) * Math.cos(lat);
        const yPos  = (R + 0.24) * Math.sin(lat);
        const bandGeo = new THREE.CylinderGeometry(ringR * 0.99, ringR * 1.01, 2.35, 64, 1, true);
        const bandMat = new THREE.MeshBasicMaterial({
          color: colHex, transparent: true, opacity: 0.24,
          side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
        });
        const mesh = new THREE.Mesh(bandGeo, bandMat);
        mesh.position.y = yPos;
        this.group.add(mesh);
        this.jetBands.push({ mesh, lat, dir: (idx % 2 === 0 ? 1 : -1), baseOpacity: 0.24 });
      });
    }

    // 2. Jovian Ribbon — Equatorial Ammonia Lightning Arcs
    if (wt.id === 'jovian_ribbon') {
      const boltGeo = new THREE.TorusGeometry(R + 0.55, 0.14, 6, 48, Math.PI * 0.38);
      const boltMat = new THREE.MeshBasicMaterial({
        color: 0xffee88, transparent: true, opacity: 0.0,
        blending: THREE.AdditiveBlending, depthWrite: false,
      });
      this.lightningMesh = new THREE.Mesh(boltGeo, boltMat);
      this.lightningMesh.rotation.x = Math.PI / 2;
      this.group.add(this.lightningMesh);
    }

    // 3. Neptunian Veil — 3 Orbit-Twisted 3D Storm Vortex Columns + Falling Diamond Rain!
    if (wt.id === 'neptunian_veil') {
      for (let i = 0; i < 3; i++) {
        const lon = ((i / 3) * Math.PI * 2 - Math.PI) + rng() * 0.4;
        const baseLat = (i === 1 ? -0.26 : 0.26);
        const vGroup = new THREE.Group();
        const coneGeo = new THREE.ConeGeometry(2.1, 4.4, 14, 1, true);
        const coneMat = new THREE.MeshBasicMaterial({
          color: 0x44ccff, transparent: true, opacity: 0.34,
          side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
        });
        const cone = new THREE.Mesh(coneGeo, coneMat);
        cone.position.y = 1.6;
        vGroup.add(cone);
        const eyeGeo = new THREE.TorusGeometry(1.45, 0.12, 6, 20);
        const eyeMat = new THREE.MeshBasicMaterial({
          color: 0xaaeeff, transparent: true, opacity: 0.65,
          blending: THREE.AdditiveBlending, depthWrite: false,
        });
        const eye = new THREE.Mesh(eyeGeo, eyeMat);
        eye.rotation.x = Math.PI / 2;
        eye.position.y = 0.25;
        vGroup.add(eye);
        this.scene.add(vGroup);
        this.vortices.push({ group: vGroup, cone, eye, lon, baseLat, lat: baseLat, speed: 0.085 + i * 0.025, phase: rng() * Math.PI * 2 });
      }
      // Falling Diamond Rain additive particle streaks
      const dCount = 120;
      const dPos = new Float32Array(dCount * 3);
      const dMeta = [];
      for (let i = 0; i < dCount; i++) {
        const lon = rng() * Math.PI * 2 - Math.PI;
        const lat = (rng() - 0.5) * Math.PI * 0.78;
        const alt = R + 0.4 + rng() * 3.8;
        dMeta.push({ lon, lat, alt, speed: 1.4 + rng() * 1.8 });
        dPos[i * 3]     = alt * Math.cos(lat) * Math.cos(lon);
        dPos[i * 3 + 1] = alt * Math.sin(lat);
        dPos[i * 3 + 2] = alt * Math.cos(lat) * Math.sin(lon);
      }
      const dGeo = new THREE.BufferGeometry();
      dGeo.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
      const dMat = new THREE.PointsMaterial({
        color: 0xd8f6ff, size: 0.42, transparent: true, opacity: 0.75,
        blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const dPts = new THREE.Points(dGeo, dMat);
      this.scene.add(dPts);
      this.diamondRain = { pts: dPts, pos: dPos, meta: dMeta };
    }

    // 4. Chromatic Giant — Live Magnetic Resonance Field Arcs
    if (wt.id === 'chromatic_giant') {
      for (let i = 0; i < 4; i++) {
        const arcGeo = new THREE.TorusGeometry(R + 1.15 + i * 0.35, 0.09, 6, 64);
        const arcMat = new THREE.MeshBasicMaterial({
          color: i % 2 === 0 ? 0xff44ff : 0xbb66ff, transparent: true, opacity: 0.25,
          blending: THREE.AdditiveBlending, depthWrite: false,
        });
        const arc = new THREE.Mesh(arcGeo, arcMat);
        arc.rotation.y = (i / 4) * Math.PI;
        arc.rotation.x = 0.25 * (i - 1.5);
        this.scene.add(arc);
        this.magArcs.push({ mesh: arc, mat: arcMat, idx: i });
      }
    }

    // 5. Dustlands — 5 Glowing Subsurface Blowhole Vents (shelter & morale oasis for Burrowers!)
    if (wt.id === 'dustlands') {
      const ventR = R - CONFIG.ICE_CAP_THICKNESS + 0.6;
      for (let i = 0; i < 5; i++) {
        const lon = ((i + 0.2 + rng() * 0.45) / 5) * Math.PI * 2 - Math.PI;
        const lat = (rng() - 0.5) * 0.75;
        const bGroup = new THREE.Group();
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(1.15, 0.14, 6, 20),
          new THREE.MeshBasicMaterial({ color: 0x00ddcc, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending })
        );
        ring.rotation.x = Math.PI / 2;
        bGroup.add(ring);
        const plume = new THREE.Mesh(
          new THREE.ConeGeometry(0.65, 2.2, 8, 1, true),
          new THREE.MeshBasicMaterial({ color: 0x55ffee, transparent: true, opacity: 0.28, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        plume.position.y = 1.1;
        bGroup.add(plume);
        bGroup.position.set(
          ventR * Math.cos(lat) * Math.cos(lon),
          ventR * Math.sin(lat),
          ventR * Math.cos(lat) * Math.sin(lon)
        );
        bGroup.lookAt(0, 0, 0);
        bGroup.rotateX(Math.PI / 2);
        this.scene.add(bGroup);
        this.blowholes.push({ group: bGroup, ring, plume, lon, lat, radius: 0.24, phase: rng() * Math.PI * 2 });
      }
    }

    // 6. Cryo Ocean — Sub-Glacial Bioluminescent Rift Currents along high-.geo trenches
    if (wt.id === 'cryo_ocean') {
      for (let i = 0; i < 3; i++) {
        const lat = (i - 1) * 0.38;
        const r = (R - CONFIG.ICE_CAP_THICKNESS + 0.35) * Math.cos(lat);
        const y = (R - CONFIG.ICE_CAP_THICKNESS + 0.35) * Math.sin(lat);
        const cMesh = new THREE.Mesh(
          new THREE.TorusGeometry(r, 0.10, 6, 72),
          new THREE.MeshBasicMaterial({ color: 0x00ffdd, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false })
        );
        cMesh.rotation.x = Math.PI / 2;
        cMesh.position.y = y;
        this.group.add(cMesh);
        this.riftCurrents.push({ mesh: cMesh, lat });
      }
    }
  }

  update(dt, time, tideLevel = 0.5, tideVelocity = 0, syzygyAmp = 1.0) {
    this.rotationAngle += this.rotSpeed * dt;
    this.coreMesh.rotation.y  = this.rotationAngle;
    this.iceMesh.rotation.y   = this.rotationAngle * 0.98;
    this.liquidMesh.rotation.y = this.rotationAngle * 1.015;
    this.crackMesh.rotation.y = this.rotationAngle * 0.97;

    this.crackMat.emissiveIntensity = 0.08 + Math.sin(time * 1.2) * 0.06;
    this.liquidMat.emissiveIntensity = 0.5 + Math.sin(time * 0.7 + 1.0) * 0.2;
    this.atmosphereMat.opacity = (this._wt.isGasGiant ? 0.36 : 0.18) + Math.sin(time * 0.5) * 0.05;

    if (this._liquidUniforms) this._liquidUniforms.uTime.value = time;
    if (this._mirageUniforms) {
      this._mirageUniforms.uMirageTime.value = time;
      this._mirageUniforms.uMirageAmount.value = 0.011 + this.flareSurge * 0.012 + this.magmaSurge * 0.009;
    }

    // ── Real Gameplay-Coupled Solar Surge Dynamics ─────────────────────────
    if (this.solarType.name === 'Neutron Pulsar') {
      // Periodic 14-second gamma sweep: ~2.4s active pulse, readable countdown!
      const cycle = time % 14.0;
      this.pulsarCountdown = Math.max(0, 11.6 - cycle);
      const pulse = cycle > 11.6 ? Math.sin(((cycle - 11.6) / 2.4) * Math.PI) : 0;
      this.flareSurge = pulse * 0.95;
      if (pulse > 0.7 && time - this._lastPulsarBurst > 8.0) {
        this._lastPulsarBurst = time;
        if (window._audioSystem && window._audioSystem.playOrnament) {
          window._audioSystem.playOrnament('pulsar_sweep');
        }
      }
      this.sunGlowMat.uniforms.flickerAmt.value = pulse * 2.5;
      this.sunGlowMat.uniforms.intensity.value  = 0.48 + pulse * 1.1;
    } else if (this.solarType.name === 'White Dwarf') {
      const flicker = Math.max(0, Math.sin(time * 1.7) * Math.sin(time * 3.1));
      this.flareSurge = flicker * 0.55;
      this.sunGlowMat.uniforms.flickerAmt.value = flicker;
      this.sunGlowMat.uniforms.intensity.value  = 0.48 + flicker * 0.35;
    } else if (this.solarType.name === 'Red Giant') {
      const swell = Math.sin(time * 0.22) * 0.5 + 0.5;
      this.flareSurge = swell * 0.42;
      this.sunGlowMat.uniforms.intensity.value = 0.56 + swell * 0.24;
    } else if (this.solarType.name === 'Blue Hypergiant') {
      this.flareSurge = 0.22 + (Math.sin(time * 0.45) * 0.5 + 0.5) * 0.25;
      this.sunGlowMat.uniforms.intensity.value = 0.62 + this.flareSurge * 0.25;
    } else {
      this.flareSurge = 0;
      this.sunGlowMat.uniforms.intensity.value = 0.48;
      this.sunGlowMat.uniforms.flickerAmt.value = 0;
    }

    // ── Animate All-8-World Phenomena & Live Status Readout (v4.50) ────────
    this._updateWorldPhenomena(dt, time, tideLevel, tideVelocity, syzygyAmp);
  }

  _updateWorldPhenomena(dt, time, tideLevel, tideVelocity, syzygyAmp) {
    const wt = this._wt;
    const K = window.TIDAL_KERNEL;
    const R = CONFIG.PLANET_RADIUS;
    const tideX1000 = Math.round(Math.max(0, Math.min(1, tideLevel)) * 1000);

    // Counter-rotating Gas Giant Jet Bands (C99 WASM jet_stream_x1000!)
    if (this.jetBands.length) {
      for (const b of this.jetBands) {
        const vel = K && K.jet_stream_x1000
          ? K.jet_stream_x1000(Math.round(b.lat * 1000), tideX1000) / 1000
          : b.dir * 0.6;
        b.mesh.rotation.y += vel * dt * 0.22;
        b.mesh.material.opacity = b.baseOpacity + Math.abs(tideLevel - 0.5) * 0.16;
      }
    }

    if (wt.id === 'jovian_ribbon') {
      this.lightningTimer -= dt * (1.0 + Math.abs(tideLevel - 0.5) * 1.4);
      if (this.lightningMesh) {
        if (this.lightningTimer <= 0) {
          this.lightningTimer = 7.5 + rng() * 5.0;
          const bLon = rng() * Math.PI * 2 - Math.PI;
          const bLat = (rng() - 0.5) * 0.5;
          this.lightningMesh.rotation.z = bLon;
          this.lightningMesh.material.opacity = 0.92;
          this.lightningBurst = { lon: bLon, lat: bLat };
        } else {
          this.lightningMesh.material.opacity = Math.max(0, this.lightningMesh.material.opacity - dt * 1.8);
        }
      }
      this.phenomenonLabel = this.lightningMesh && this.lightningMesh.material.opacity > 0.2
        ? '🌀 JET BANDS · ⚡ LIGHTNING BLOOM!'
        : `🌀 AMMONIA JET SHEAR ×${(1 + Math.abs(tideLevel - 0.5) * 1.6).toFixed(1)}`;
    } else if (wt.id === 'neptunian_veil') {
      const surfR = R - CONFIG.ICE_CAP_THICKNESS + 0.6;
      // Moons & high tide twist storm vortices poleward toward the Van Allen belts!
      const twist = ((tideLevel - 0.5) * 0.58 + (syzygyAmp - 1.0) * 0.42);
      for (const v of this.vortices) {
        v.lon = (((v.lon + v.speed * dt + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2) - Math.PI;
        const sign = v.baseLat >= 0 ? 1 : -1;
        v.lat = Math.max(-1.22, Math.min(1.22, v.baseLat + sign * (Math.abs(twist) + Math.sin(time * 0.5 + v.phase) * 0.14)));
        v.group.position.set(
          surfR * Math.cos(v.lat) * Math.cos(v.lon),
          surfR * Math.sin(v.lat),
          surfR * Math.cos(v.lat) * Math.sin(v.lon)
        );
        v.group.lookAt(0, 0, 0);
        v.group.rotateX(Math.PI / 2);
        v.cone.rotation.y += dt * 3.8;
        v.eye.rotation.z  -= dt * 2.5;
      }
      if (this.diamondRain) {
        const arr = this.diamondRain.pos;
        for (let i = 0; i < this.diamondRain.meta.length; i++) {
          const m = this.diamondRain.meta[i];
          m.alt -= m.speed * dt;
          if (m.alt < R - 0.5) m.alt = R + 4.0;
          arr[i * 3]     = m.alt * Math.cos(m.lat) * Math.cos(m.lon);
          arr[i * 3 + 1] = m.alt * Math.sin(m.lat);
          arr[i * 3 + 2] = m.alt * Math.cos(m.lat) * Math.sin(m.lon);
        }
        this.diamondRain.pts.geometry.attributes.position.needsUpdate = true;
      }
      const maxVLat = this.vortices.reduce((m, v) => Math.max(m, Math.abs(v.lat)), 0);
      this.phenomenonLabel = maxVLat > 0.86
        ? '💠 VORTEX IN VAN ALLEN BELT! · 💎 RAIN'
        : '💠 STORM VORTICES ACTIVE · 💎 DIAMOND RAIN';
    } else if (wt.id === 'chromatic_giant') {
      const velAbsX1000 = Math.round(Math.min(0.5, Math.abs(tideVelocity) * 4.5) * 1000);
      const syzX100 = Math.round(syzygyAmp * 100);
      const flX100 = Math.round((this.flareSurge || 0) * 100);
      this.magCoherence = K && K.mag_coherence_x1000
        ? K.mag_coherence_x1000(velAbsX1000, syzX100, flX100) / 1000
        : Math.max(0.25, 1.0 - Math.abs(tideVelocity) * 2.0 - (syzygyAmp - 1.0) * 0.3);
      for (const a of this.magArcs) {
        a.mesh.rotation.y += dt * (0.25 + (1 - this.magCoherence) * 1.4) * (a.idx % 2 ? -1 : 1);
        a.mat.opacity = 0.16 + (1 - this.magCoherence) * 0.55 + Math.abs(Math.sin(time * 7 + a.idx)) * 0.14;
      }
      const pct = Math.round(this.magCoherence * 100);
      this.phenomenonLabel = pct < 70
        ? `⚡ MAG SHEAR SCRAMBLE (${pct}%)`
        : `⚡ MAG RESONANCE ${pct}%`;
    } else if (wt.id === 'lava_shelf') {
      this.magmaSurge = Math.max(0, Math.sin(time * 0.45) * 0.5 + 0.5) * (0.65 + (syzygyAmp - 1.0) * 0.8);
      this.crackMat.emissiveIntensity = 0.55 + this.magmaSurge * 1.8;
      this.crackMat.opacity = 0.14 + this.magmaSurge * 0.22;
      this.phenomenonLabel = this.magmaSurge > 0.55
        ? '🌋 MAGMA FISSURE SURGE · HEAT-TOLERANT'
        : '🌋 BASALT SHELF · THERMOPHILIC BIAS';
    } else if (wt.id === 'dustlands') {
      for (const b of this.blowholes) {
        const p = 0.5 + Math.sin(time * 2.4 + b.phase) * 0.5;
        b.plume.scale.set(0.9 + p * 0.25, 0.85 + p * 0.45, 0.9 + p * 0.25);
        b.plume.material.opacity = 0.18 + p * 0.24;
      }
      this.phenomenonLabel = `🏜️ ${this.blowholes.length} BLOWHOLES · BRIDGE EXPOSED ROCK`;
    } else if (wt.id === 'archipelago') {
      const floodScale = K && K.archipelago_flood_x1000
        ? K.archipelago_flood_x1000(tideX1000) / 1000
        : (1.12 - tideLevel * 0.42);
      this.phenomenonLabel = floodScale < 0.84
        ? '🏝️ HIGH TIDE FLOODING ISLAND PASSAGES'
        : floodScale > 0.96
          ? '🏝️ LOW TIDE — SHELTERED RIM POOLS'
          : '🏝️ ARCHIPELAGO TIDAL EXCHANGE';
    } else if (wt.id === 'shard_world') {
      this.fracturePulse = (tideLevel > 0.62 || syzygyAmp > 1.15) ? (0.5 + Math.sin(time * 5.0) * 0.5) : 0;
      this.crackMat.emissiveIntensity = 0.22 + this.fracturePulse * 1.4;
      this.crackMat.opacity = 0.12 + this.fracturePulse * 0.22;
      this.phenomenonLabel = this.fracturePulse > 0.25
        ? '💎 TIDAL FRACTURE SHIFTING CORRIDORS'
        : '💎 CRYSTAL SHARD CORRIDORS';
    } else {
      for (const rc of this.riftCurrents) {
        rc.mesh.material.opacity = 0.16 + Math.abs(Math.sin(time * 1.4 + rc.lat * 3)) * 0.18;
      }
      this.phenomenonLabel = '🧊 SUB-GLACIAL THERMAL RIFT CURRENTS';
    }
  }

  getWorldIndex() { return this.worldIndex; }
  getWorldPhenomenonStatus() { return this.phenomenonLabel; }
  getVortices() { return this.vortices; }
  getBlowholes() { return this.blowholes; }
  getMagCoherence() { return this.magCoherence; }
  getMagmaSurge() { return this.magmaSurge; }
  consumeLightningBurst() {
    const b = this.lightningBurst;
    this.lightningBurst = null;
    return b;
  }

  // ── SINGLE CANONICAL TEMPERATURE AUTHORITY (C99 WASM + Bathymetry .geo!) ──
  // Called by CritterSystem, VoxelGrid, and TideSystem so star class, flares,
  // axial tilt, and thermal vents genuinely affect EVERY entity!
  getEffectiveTemp(lon, lat) {
    const x = Math.cos(lat) * Math.cos(lon);
    const y = Math.sin(lat);
    const z = Math.cos(lat) * Math.sin(lon);
    // Subtle axial tilt modulation of solar incidence
    const cosT = Math.cos(this.axialTilt * 0.25);
    const sinT = Math.sin(this.axialTilt * 0.25);
    const rx = x * cosT - y * sinT;
    const ry = x * sinT + y * cosT;
    const dot = rx * SUN_VEC.x + ry * SUN_VEC.y + z * SUN_VEC.z;

    const K = window.TIDAL_KERNEL;
    const dotX1000 = Math.round(Math.max(-1, Math.min(1, dot)) * 1000);
    const biX100   = Math.round((this.solarType.burnIntensity || 1.0) * 100);
    const sgX100   = Math.round((this.flareSurge || 0) * 100);
    let temp = K && K.solar_temp_x1000
      ? K.solar_temp_x1000(dotX1000, biX100, sgX100) / 1000
      : (dot * 0.5 + 0.5);

    // Bathymetric .geo thermal vents warm cold fringes slightly (+0.035 max)
    const bathy = polyasset.sampleBathymetry(lon, lat);
    if (bathy > 0.62 && temp < 0.45) {
      temp += (bathy - 0.62) * 0.09;
    }
    return Math.max(0, Math.min(1, temp));
  }

  // ── SINGLE CANONICAL SAFE BAND AUTHORITY (C99 WASM + World Overrides!) ──
  // diffShrink: NEGATIVE on Easy (wider safe band), POSITIVE on Hard/Brutal (narrower!).
  getSafeBounds(tideLevel, diffShrink = 0) {
    const baseMin = this._wt.safeMinOverride !== undefined ? this._wt.safeMinOverride : CONFIG.SAFE_MIN;
    const baseMax = this._wt.safeMaxOverride !== undefined ? this._wt.safeMaxOverride : CONFIG.SAFE_MAX;
    const K = window.TIDAL_KERNEL;
    if (K && K.safe_min_x1000 && K.safe_max_x1000) {
      const bm = Math.round(baseMin * 1000);
      const bx = Math.round(baseMax * 1000);
      const td = Math.round(Math.max(0, Math.min(1, tideLevel)) * 1000);
      const sh = Math.round(diffShrink * 1000);
      return {
        safeMin: K.safe_min_x1000(bm, td, sh) / 1000,
        safeMax: K.safe_max_x1000(bx, td, sh) / 1000,
      };
    }
    return {
      safeMin: Math.max(0.08, Math.min(0.47, baseMin - (tideLevel - 0.5) * 0.22 + diffShrink)),
      safeMax: Math.max(0.53, Math.min(0.92, baseMax + (tideLevel - 0.5) * 0.18 - diffShrink)),
    };
  }

  getTemperatureAtDir(worldDir) {
    const n = worldDir.clone().normalize();
    const lat = Math.asin(Math.max(-1, Math.min(1, n.y)));
    const lon = Math.atan2(n.z, n.x);
    return this.getEffectiveTemp(lon, lat);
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
