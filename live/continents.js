// ========================
// ContinentSystem — v4.00 Physical Continents + True Flow-Field Tangent Steering (§4.4)
// Uses Rust WASM continent_slow_x1000 + C99 continent_repulse_x100!
// ========================
import * as THREE from 'three';
import { CONFIG } from './config.js';
import { rng } from './sessionSeed.js';

const SURFACE_R = CONFIG.PLANET_RADIUS - CONFIG.ICE_CAP_THICKNESS + 0.55;

const STYLE_SPRITES = {
  crystal_shards: 'assets/continent-obstacle-crystal.webp',
  rocky_islands:  'assets/continent-obstacle-rock.webp',
  lava_flows:     'assets/continent-obstacle-rock.webp',
  mesa_terrain:   'assets/continent-obstacle-rock.webp',
};

const STYLE_TINTS = {
  crystal_shards: 0xaaddff,
  rocky_islands:  0xcc9966,
  lava_flows:     0xff6633,
  mesa_terrain:   0xddaa55,
};

function wrapDeltaLon(a, b) {
  let d = a - b;
  if (d >  Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class ContinentSystem {
  constructor(scene, worldType) {
    this.worldType = worldType || {};
    this.continents = [];
    this.group = new THREE.Group();
    scene.add(this.group);

    if (!this.worldType.hasContinents || !(this.worldType.continentCount > 0)) return;

    const style = this.worldType.continentStyle || 'rocky_islands';
    const loader = new THREE.TextureLoader();
    const spriteTex = loader.load(STYLE_SPRITES[style] || STYLE_SPRITES.rocky_islands);
    const tint = STYLE_TINTS[style] || 0xcc9966;

    for (let i = 0; i < this.worldType.continentCount; i++) {
      // Spread longitudes across [-π, π] deterministically
      const lon = ((i + rng() * 0.6) / this.worldType.continentCount) * Math.PI * 2 - Math.PI;
      const lat = (rng() - 0.5) * Math.PI * 0.44;
      const radius = 0.22 + rng() * 0.16;
      const cont = { lon, lat, radius, effRadius: radius, style, pieces: [], mat: null };
      this.continents.push(cont);
      this._buildVisual(cont, spriteTex, tint);
    }
    this.floodScale = 1.0;
  }

  _surfacePos(lon, lat, lift = 0) {
    const r = SURFACE_R + lift;
    return new THREE.Vector3(
      r * Math.cos(lat) * Math.cos(lon),
      r * Math.sin(lat),
      r * Math.cos(lat) * Math.sin(lon)
    );
  }

  _buildVisual(cont, spriteTex, tint) {
    const mat = new THREE.SpriteMaterial({
      map: spriteTex, transparent: true, opacity: 0.92,
      depthWrite: false, color: 0xffffff,
    });
    const sprite = new THREE.Sprite(mat);
    const s = 2.6 + cont.radius * 7.5;
    sprite.scale.set(s, s, 1);
    sprite.position.copy(this._surfacePos(cont.lon, cont.lat, 1.1));
    this.group.add(sprite);
    cont.sprite = sprite;

    const meshMat = new THREE.MeshStandardMaterial({
      color: tint, emissive: tint, emissiveIntensity: 0.18,
      roughness: 0.7, metalness: 0.15,
    });
    cont.mat = meshMat;
    const pieceCount = 3 + Math.floor(rng() * 3);
    for (let p = 0; p < pieceCount; p++) {
      const pLon = cont.lon + (rng() - 0.5) * cont.radius * 1.4;
      const pLat = cont.lat + (rng() - 0.5) * cont.radius * 1.1;
      let geo;
      if (cont.style === 'crystal_shards') {
        geo = new THREE.ConeGeometry(0.35 + rng() * 0.3, 1.6 + rng() * 1.6, 5);
      } else if (cont.style === 'mesa_terrain') {
        geo = new THREE.CylinderGeometry(0.7 + rng() * 0.5, 0.9 + rng() * 0.6, 0.7 + rng() * 0.5, 7);
      } else if (cont.style === 'lava_flows') {
        geo = new THREE.BoxGeometry(1.4 + rng() * 1.2, 0.25, 0.35 + rng() * 0.3);
      } else {
        geo = new THREE.SphereGeometry(0.5 + rng() * 0.45, 7, 5);
      }
      const mesh = new THREE.Mesh(geo, meshMat);
      mesh.position.copy(this._surfacePos(pLon, pLat, 0.2));
      mesh.lookAt(0, 0, 0);
      mesh.rotateX(-Math.PI / 2);
      if (cont.style === 'lava_flows') mesh.rotateY(rng() * Math.PI);
      this.group.add(mesh);
      cont.pieces.push(mesh);
    }
  }

  // Used by VoxelGrid to highlight carved channel/gate passages inside a continent!
  isInsideContinent(lon, lat, pad = 0.05) {
    for (const cont of this.continents) {
      const dLon = wrapDeltaLon(lon, cont.lon);
      const dLat = lat - cont.lat;
      const r = cont.effRadius || cont.radius;
      if (Math.hypot(dLon, dLat) < r + pad) return true;
    }
    return false;
  }

  // Archipelago low-tide rim tide-pool shelter check (v4.50)!
  isNearTidePool(lon, lat) {
    if (this.worldType.id !== 'archipelago' || this.floodScale < 0.92) return false;
    for (const cont of this.continents) {
      const r = cont.effRadius || cont.radius;
      const d = Math.hypot(wrapDeltaLon(lon, cont.lon), lat - cont.lat);
      if (d >= r * 0.85 && d <= r * 1.45) return true;
    }
    return false;
  }

  // True continent-aware flow-field query (§4.4) with dynamic Archipelago flood/drain radii!
  getObstacleEffect(lon, lat, hasPassage, velLon = 0, velLat = 0) {
    if (this.continents.length === 0) return null;
    const K = window.TIDAL_KERNEL;
    const repulse = K ? K.continent_repulse_x100() / 100 : 0.9;

    for (const cont of this.continents) {
      const r = cont.effRadius || cont.radius;
      const dLon = wrapDeltaLon(lon, cont.lon);
      const dLat = lat - cont.lat;
      const d = Math.hypot(dLon, dLat);

      // Outer flow-field tangent halo: steer fleeing critters smoothly AROUND the continent
      if (!hasPassage && d >= r && d < r * 1.48) {
        const nx = d > 1e-5 ? dLon / d : 1;
        const ny = d > 1e-5 ? dLat / d : 0;
        const inward = -(velLon * nx + velLat * ny);
        if (inward > 0) {
          const proximity = 1 - (d - r) / (r * 0.48);
          const t1x = -ny, t1y = nx;
          const sign = (velLon * t1x + velLat * t1y) >= 0 ? 1 : -1;
          const steer = 0.55 * proximity;
          return {
            speedMul: 0.95,
            dLon: (t1x * sign * steer + nx * 0.18 * proximity),
            dLat: (t1y * sign * steer + ny * 0.18 * proximity),
            inside: null,
            carved: false,
          };
        }
        continue;
      }

      if (d >= r) continue;

      if (hasPassage) {
        const passMul = K && K.continent_slow_x1000
          ? K.continent_slow_x1000(Math.round(d * 1000), Math.round(r * 1000), 1) / 1000
          : 0.92;
        return { speedMul: passMul, dLon: 0, dLat: 0, inside: cont, carved: true };
      }

      const depth = 1 - d / r;
      const norm = d > 1e-5 ? 1 / d : 0;
      const speedMul = K && K.continent_slow_x1000
        ? K.continent_slow_x1000(Math.round(d * 1000), Math.round(r * 1000), 0) / 1000
        : (0.45 + 0.55 * (1 - depth) * 0.5);
      const nx = dLon * norm, ny = dLat * norm;
      const sign = (velLon * (-ny) + velLat * nx) >= 0 ? 1 : -1;
      return {
        speedMul,
        dLon: (nx * repulse * (1 - depth * 0.6)) + (-ny * sign * 0.28),
        dLat: (ny * repulse * (1 - depth * 0.6)) + ( nx * sign * 0.28),
        inside: cont,
        carved: false,
      };
    }
    return null;
  }

  update(dt, time, tideLevel = 0.5, syzygyAmp = 1.0, magmaSurge = 0) {
    const K = window.TIDAL_KERNEL;
    const isArch = this.worldType.id === 'archipelago';
    const isShard = this.worldType.id === 'shard_world';
    const isLava = this.worldType.id === 'lava_shelf';

    if (isArch) {
      const td = Math.round(Math.max(0, Math.min(1, tideLevel)) * 1000);
      this.floodScale = K && K.archipelago_flood_x1000
        ? K.archipelago_flood_x1000(td) / 1000
        : (1.12 - tideLevel * 0.42);
    } else {
      this.floodScale = 1.0;
    }

    for (const cont of this.continents) {
      cont.effRadius = cont.radius * this.floodScale;
      if (isLava) {
        // Magma surges subtly expand/contract basalt flow corridors!
        cont.effRadius = cont.radius * (0.92 + magmaSurge * 0.22);
        if (cont.mat) cont.mat.emissiveIntensity = 0.25 + magmaSurge * 1.15;
      } else if (isShard && cont.mat) {
        const crackSurge = (tideLevel > 0.62 || syzygyAmp > 1.15) ? (0.45 + Math.sin(time * 4.5 + cont.lon) * 0.35) : 0;
        cont.mat.emissiveIntensity = 0.20 + crackSurge;
        if (crackSurge > 0.35 && cont.pieces.length) {
          cont.pieces.forEach((m, idx) => { m.rotation.z += dt * (idx % 2 ? 0.22 : -0.22); });
        }
      }
      if (cont.sprite) {
        const base = (2.6 + cont.effRadius * 7.5);
        const pulse = 1 + Math.sin(time * 0.8 + cont.lon * 3) * 0.03;
        cont.sprite.scale.set(base * pulse, base * pulse, 1);
      }
      if (isArch && cont.pieces.length) {
        cont.pieces.forEach(m => { m.scale.setScalar(Math.max(0.65, this.floodScale)); });
      }
    }
  }
}
