// ========================
// VoxelGrid — v4.00 3D Construction, Flow Networks, Carved Continent Conduits & Colonies
// CRITICAL FIX: Unified gridToLonLat(gx, gz) fixes the v1.96–v2.60 180° longitude offset
// where influencers, colonies, and flow directions were previously registered π radians away
// from their visible 3D meshes!
// Uses WAT WASM indexing/wrapping, Zig WASM colony hardness, D WASM yield + .geo bathymetry.
// ========================
import * as THREE from 'three';
import { CONFIG, VOXEL, VOXEL_COLORS, VOXEL_EMISSIVE } from './config.js';
import { rng } from './sessionSeed.js';
import { polyasset } from './polyasset/loader.js';
import { genesisArchive } from './genesisSystems.js';

const GS = CONFIG.GRID_SIZE;
const VS = CONFIG.VOXEL_SIZE;

function idx(x, y, z) {
  const K = typeof window !== 'undefined' ? window.TIDAL_KERNEL : null;
  if (K && K.voxel_idx) return K.voxel_idx(x, y, z);
  return x + GS * (y + GS * z);
}

function wrapGx(gx, delta) {
  const K = typeof window !== 'undefined' ? window.TIDAL_KERNEL : null;
  if (K && K.wrap_gx) return K.wrap_gx(gx, delta);
  return (((gx + delta) % GS) + GS) % GS;
}

function wrapDeltaLon(a, b) {
  let d = a - b;
  if (d >  Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class VoxelGrid {
  constructor(scene, planet, worldType = null, vanAllen = null) {
    this.scene = scene;
    this.planet = planet;
    this.worldType = worldType || {};
    this.vanAllen = vanAllen || null;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.data = new Uint8Array(GS * GS * GS);
    this.meshes = new Map();
    this.fluid = new Float32Array(GS * GS * GS);

    this._geoCache = {};
    this._matCache = {};
    this._critterSystem = null;
    this._continents = null;

    this._nodeNetwork = new Map();
    this._networks    = new Map();
    this._nextNetworkId = 1;
    this._colonyState = new Map();
    this._totalDestroyed = 0;

    this._networkOverlay = new THREE.Group();
    this.group.add(this._networkOverlay);
    this._overlayMeshes = new Map();

    this._buildPlanetSurfaceVoxels();
    this._buildLiquidLayer();
  }

  setCritterSystem(cs) { this._critterSystem = cs; }
  setContinents(cont)  { this._continents = cont; }
  setVanAllen(va)      { this.vanAllen = va; }

  // ── SINGLE CANONICAL GRID <-> SPHERICAL CONVERSION (Fixes 180° bug!) ─────
  // Center of cell (gx, gz) in [-π, +π] × [-π/2, +π/2], exact inverse of worldToGrid().
  gridToLonLat(gx, gz) {
    return {
      lon: (((gx + 0.5) / GS) * Math.PI * 2) - Math.PI,
      lat: (((gz + 0.5) / GS) * Math.PI) - Math.PI / 2,
    };
  }

  gridToWorldSurface(gx, gy, gz) {
    const { lon, lat } = this.gridToLonLat(gx, gz);
    const r = CONFIG.PLANET_RADIUS - gy * VS;
    return new THREE.Vector3(
      r * Math.cos(lat) * Math.cos(lon),
      r * Math.sin(lat),
      r * Math.cos(lat) * Math.sin(lon)
    );
  }

  // Restored v2.60 helper aliases (locked onto canonical gridToWorldSurface + CONFIG.GRID_OFFSET!)
  surfaceVoxelWorld(gx, gy, gz) {
    return this.gridToWorldSurface(gx, gy, gz);
  }

  _gridToWorld(gx, gy, gz) {
    const off = CONFIG.GRID_OFFSET || Math.floor(GS / 2);
    return new THREE.Vector3((gx - off) * VS, (gy - off) * VS, (gz - off) * VS);
  }

  worldToGrid(worldPos) {
    const len = worldPos.length();
    if (len === 0) return null;
    const norm = worldPos.clone().normalize();
    const lat = Math.asin(Math.max(-1, Math.min(1, norm.y)));
    const lon = Math.atan2(norm.z, norm.x); // [-π, +π]
    const gx = Math.floor(((lon + Math.PI) / (Math.PI * 2)) * GS);
    const gz = Math.floor(((lat + Math.PI / 2) / Math.PI) * GS);
    const depth = Math.max(0, Math.min(5, Math.floor((CONFIG.PLANET_RADIUS - len) / VS)));
    const gy = Math.max(0, Math.min(GS - 1, depth));
    return {
      gx: Math.max(0, Math.min(GS - 1, gx)),
      gy,
      gz: Math.max(0, Math.min(GS - 1, gz)),
    };
  }

  _isNetworkType(t) {
    return t === VOXEL.CHANNEL || t === VOXEL.GATE || t === VOXEL.PUMP;
  }

  _key(gx, gy, gz) { return `${gx},${gy},${gz}`; }

  _neighborCells(gx, gy, gz) {
    const out = [];
    out.push({ dir: 'E', gx: wrapGx(gx, +1), gy, gz });
    out.push({ dir: 'W', gx: wrapGx(gx, -1), gy, gz });
    if (gz + 1 < GS) out.push({ dir: 'N', gx, gy, gz: gz + 1 });
    if (gz - 1 >= 0) out.push({ dir: 'S', gx, gy, gz: gz - 1 });
    return out;
  }

  _neighborMask(gx, gy, gz) {
    const mask = { E: false, W: false, N: false, S: false };
    for (const n of this._neighborCells(gx, gy, gz)) {
      const i = idx(n.gx, n.gy, n.gz);
      if (i >= 0 && this._isNetworkType(this.data[i])) mask[n.dir] = true;
    }
    return mask;
  }

  _walkNetwork(gx, gy, gz) {
    const visited = new Set();
    const stack = [[gx, gy, gz]];
    while (stack.length) {
      const [x, y, z] = stack.pop();
      const k = this._key(x, y, z);
      if (visited.has(k)) continue;
      const i = idx(x, y, z);
      if (i < 0 || !this._isNetworkType(this.data[i])) continue;
      visited.add(k);
      for (const n of this._neighborCells(x, y, z)) {
        if (!visited.has(this._key(n.gx, n.gy, n.gz))) stack.push([n.gx, n.gy, n.gz]);
      }
    }
    return visited;
  }

  _inferPrincipalAxis(nodeKeys) {
    if (nodeKeys.size < 2) return 'lon';
    let minGx = Infinity, maxGx = -Infinity, minGz = Infinity, maxGz = -Infinity;
    for (const k of nodeKeys) {
      const [gx, , gz] = k.split(',').map(Number);
      if (gx < minGx) minGx = gx; if (gx > maxGx) maxGx = gx;
      if (gz < minGz) minGz = gz; if (gz > maxGz) maxGz = gz;
    }
    return (maxGz - minGz) > (maxGx - minGx) ? 'lat' : 'lon';
  }

  _temperatureAt(lon, lat) {
    if (this.planet && typeof this.planet.getEffectiveTemp === 'function') {
      return this.planet.getEffectiveTemp(lon, lat);
    }
    const SX = 1, SY = 0.2, SZ = 0, SL = Math.hypot(SX, SY, SZ);
    const x = Math.cos(lat) * Math.cos(lon), y = Math.sin(lat), z = Math.cos(lat) * Math.sin(lon);
    return (x * (SX / SL) + y * (SY / SL) + z * (SZ / SL)) * 0.5 + 0.5;
  }

  _computeFlowDir(network) {
    if (network.nodeKeys.size === 0) { network.flowDir = +1; return; }
    let sinSum = 0, cosSum = 0, latSum = 0;
    for (const k of network.nodeKeys) {
      const [gx, , gz] = k.split(',').map(Number);
      const { lon, lat } = this.gridToLonLat(gx, gz);
      sinSum += Math.sin(lon);
      cosSum += Math.cos(lon);
      latSum += lat;
    }
    const lon = Math.atan2(sinSum, cosSum);
    const lat = latSum / network.nodeKeys.size;
    const here = this._temperatureAt(lon, lat);
    const eps = 0.05;
    const dev = Math.abs(here - 0.5);

    if (network.principalAxis === 'lat') {
      const devN = Math.abs(this._temperatureAt(lon, lat + eps) - 0.5);
      const devS = Math.abs(this._temperatureAt(lon, lat - eps) - 0.5);
      network.flowDir = (devN < devS) ? +1 : -1;
      network.flowConfidence = Math.max(0.8, Math.abs(devN - devS) / Math.max(0.01, dev));
    } else {
      const devE = Math.abs(this._temperatureAt(lon + eps, lat) - 0.5);
      const devW = Math.abs(this._temperatureAt(lon - eps, lat) - 0.5);
      network.flowDir = (devE < devW) ? +1 : -1;
      network.flowConfidence = Math.max(0.8, Math.abs(devE - devW) / Math.max(0.01, dev));
    }

    // Colony-seek override (now using canonical gridToLonLat!)
    if (this._colonyState && this._colonyState.size > 0) {
      let bestColonySign = 0;
      let bestDist2 = Infinity;
      for (const k of network.nodeKeys) {
        const [mgx, , mgz] = k.split(',').map(Number);
        const { lon: mLon, lat: mLat } = this.gridToLonLat(mgx, mgz);
        for (const col of this._colonyState.values()) {
          const dL = wrapDeltaLon(col.lon, mLon);
          const dLa = col.lat - mLat;
          const d2 = dL * dL + dLa * dLa;
          if (d2 < 0.065 && d2 < bestDist2) {
            bestDist2 = d2;
            bestColonySign = network.principalAxis === 'lat'
              ? (Math.sign(dLa) || 1)
              : (Math.sign(dL)  || 1);
          }
        }
      }
      if (bestColonySign !== 0) {
        network.flowDir = bestColonySign;
        network.flowConfidence = 1.5;
        network.seeksColonyKey = true;
      } else {
        network.seeksColonyKey = false;
      }
    }
    network.lastFlowEval = performance.now() / 1000;
  }

  _rebuildNetworkAt(gx, gy, gz) {
    const member = this._walkNetwork(gx, gy, gz);
    const oldIds = new Set();
    let inheritedTier = 0;
    for (const k of member) {
      const oid = this._nodeNetwork.get(k);
      if (oid !== undefined) oldIds.add(oid);
    }
    for (const oid of oldIds) {
      const oldNet = this._networks.get(oid);
      if (oldNet && oldNet.tier > inheritedTier) inheritedTier = oldNet.tier;
    }
    for (const oid of oldIds) {
      const oldNet = this._networks.get(oid);
      if (!oldNet) continue;
      const oldTier = oldNet.tier || 0;
      const stranded = [...oldNet.nodeKeys].filter(k => !member.has(k));
      for (const k of oldNet.nodeKeys) this._nodeNetwork.delete(k);
      this._networks.delete(oid);
      this._teardownOverlay(oid);
      const handled = new Set();
      for (const k of stranded) {
        if (handled.has(k)) continue;
        const [sx, sy, sz] = k.split(',').map(Number);
        const sub = this._buildNetworkComponent(sx, sy, sz, oldTier);
        for (const kk of sub) handled.add(kk);
      }
    }
    if (member.size > 0) this._buildNetworkComponentFromSet(member, inheritedTier);
    return member;
  }

  _buildNetworkComponent(gx, gy, gz, inheritedTier = 0) {
    const member = this._walkNetwork(gx, gy, gz);
    if (member.size > 0) this._buildNetworkComponentFromSet(member, inheritedTier);
    return member;
  }

  _buildNetworkComponentFromSet(member, inheritedTier = 0) {
    const id = this._nextNetworkId++;
    const net = {
      id, nodeKeys: member, flowDir: +1, flowConfidence: 1.0,
      principalAxis: this._inferPrincipalAxis(member),
      lastFlowEval: 0, tier: inheritedTier,
    };
    this._computeFlowDir(net);
    for (const k of member) this._nodeNetwork.set(k, id);
    this._networks.set(id, net);
    this._buildOverlay(net);
    if (this._critterSystem) {
      for (const k of member) {
        const inf = this._critterSystem._influencers.get(k);
        if (inf) {
          inf.networkId = id;
          inf.networkFlowDir = net.flowDir;
          inf.networkAxis = net.principalAxis;
          inf.networkTier = net.tier;
          inf.networkConfidence = net.flowConfidence || 1.0;
        }
      }
    }
    if (inheritedTier > 0) {
      for (const k of member) this._applyStructureTierVisuals(k, inheritedTier);
    }
  }

  _buildOverlay(net) {
    if (net.nodeKeys.size < 2) return;
    const group = new THREE.Group();
    group.userData.flowDir = net.flowDir;
    const nodes = [];
    for (const k of net.nodeKeys) {
      const [gx, gy, gz] = k.split(',').map(Number);
      nodes.push({ key: k, gx, gy, gz, wp: this.gridToWorldSurface(gx, gy, gz).multiplyScalar(1.02) });
    }
    const drawnPairs = new Set();
    const tierColors = [
      { line: 0x00ffff, chev: 0x66ffff },
      { line: 0xffcc44, chev: 0xffe088 },
      { line: 0xff66ff, chev: 0xffaaff },
    ];
    const tierIdx = Math.min(net.tier || 0, tierColors.length - 1);
    const lineMat = new THREE.LineBasicMaterial({ color: tierColors[tierIdx].line, transparent: true, opacity: 0.55 + tierIdx * 0.12 });
    for (const a of nodes) {
      for (const n of this._neighborCells(a.gx, a.gy, a.gz)) {
        const k = this._key(n.gx, n.gy, n.gz);
        if (!net.nodeKeys.has(k)) continue;
        const pairKey = [a.key, k].sort().join('|');
        if (drawnPairs.has(pairKey)) continue;
        drawnPairs.add(pairKey);
        const b = nodes.find(nn => nn.key === k);
        if (!b) continue;
        group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([a.wp, b.wp]), lineMat));
        const mid = a.wp.clone().lerp(b.wp, 0.5);
        const chev = new THREE.Mesh(
          new THREE.ConeGeometry(VS * (0.10 + tierIdx * 0.025), VS * (0.18 + tierIdx * 0.04), 4),
          new THREE.MeshBasicMaterial({ color: tierColors[tierIdx].chev, transparent: true, opacity: 0.8 + tierIdx * 0.05 })
        );
        chev.position.copy(mid);
        const edgeDir = b.wp.clone().sub(a.wp).normalize();
        chev.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), edgeDir.multiplyScalar(net.flowDir));
        chev.userData = { chevAnim: true, a: a.wp.clone(), b: b.wp.clone(), phase: rng() * Math.PI * 2, flowDir: net.flowDir };
        group.add(chev);
      }
    }
    this._networkOverlay.add(group);
    this._overlayMeshes.set(net.id, group);
  }

  _teardownOverlay(networkId) {
    const g = this._overlayMeshes.get(networkId);
    if (!g) return;
    this._networkOverlay.remove(g);
    g.traverse(o => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) o.material.dispose();
    });
    this._overlayMeshes.delete(networkId);
  }

  _getGeo(type) {
    if (!this._geoCache[type]) {
      switch (type) {
        case VOXEL.DAM:     this._geoCache[type] = new THREE.BoxGeometry(VS * 0.22, VS * 1.05, VS * 1.05); break;
        case VOXEL.CHANNEL: this._geoCache[type] = new THREE.BoxGeometry(VS * 1.05, VS * 0.18, VS * 1.05); break;
        case VOXEL.GATE:    this._geoCache[type] = new THREE.BoxGeometry(VS * 1.0, VS * 0.15, VS * 0.7); break;
        case VOXEL.PUMP:    this._geoCache[type] = new THREE.CylinderGeometry(VS * 0.42, VS * 0.5, VS * 0.92, 8); break;
        case VOXEL.COLONY:  this._geoCache[type] = new THREE.BoxGeometry(VS * 0.95, VS * 0.35, VS * 0.95); break;
        default:            this._geoCache[type] = new THREE.BoxGeometry(VS * 0.92, VS * 0.92, VS * 0.92);
      }
    }
    return this._geoCache[type];
  }

  _getMat(type, tint = null) {
    const key = `${type}_${tint || ''}`;
    if (!this._matCache[key]) {
      this._matCache[key] = new THREE.MeshStandardMaterial({
        color: tint ? new THREE.Color(tint) : new THREE.Color(VOXEL_COLORS[type] || 0xffffff),
        emissive: new THREE.Color(VOXEL_EMISSIVE[type] || 0x000000),
        emissiveIntensity: 0.6,
        roughness: type === VOXEL.ICE ? 0.2 : 0.7,
        metalness: type === VOXEL.PUMP ? 0.8 : type === VOXEL.GATE ? 0.6 : 0.1,
        transparent: type === VOXEL.LIQUID || type === VOXEL.CHANNEL,
        opacity: type === VOXEL.LIQUID ? 0.75 : type === VOXEL.CHANNEL ? 0.9 : 1.0,
      });
    }
    return this._matCache[key];
  }

  _buildPlanetSurfaceVoxels() {
    const wt = this.worldType || {};
    const isGas = Boolean(wt.isGasGiant);
    // Biome-faithful surface crust blocks on Ice/Rocky worlds; soft translucent storm-cloud wisps on Gas Giants!
    const cols = isGas && Array.isArray(wt.bandColors) && wt.bandColors.length
      ? wt.bandColors
      : wt.id === 'lava_shelf'
        ? [0x3a1408, 0x551a05, 0x2a0c04, 0x882800]
        : wt.category === 'rocky'
          ? [0x996633, 0xb87a3d, 0x7a4e26, 0xcc8e4a]
          : [0x88ddff, 0xaaeeff, 0x66ccff, 0x99eeff];
    const emiCol = wt.surfaceEmissive || 0x112244;
    const count = isGas ? 64 : 150;
    for (let i = 0; i < count; i++) {
      const angle = rng() * Math.PI * 2 - Math.PI;
      const lat = (rng() - 0.5) * Math.PI * (isGas ? 0.78 : 1.0);
      const r = CONFIG.PLANET_RADIUS + (isGas ? 0.22 : 0.1);
      const size = VS * (0.8 + rng() * 0.6);
      const geo = isGas
        ? new THREE.BoxGeometry(size * 2.2, size * 0.12, size * 0.55)
        : new THREE.BoxGeometry(size, size * 0.5, size);
      const mesh = new THREE.Mesh(
        geo,
        new THREE.MeshStandardMaterial({
          color: cols[Math.floor(rng() * cols.length)],
          emissive: emiCol, emissiveIntensity: isGas ? 0.55 : 0.4,
          roughness: wt.category === 'rocky' ? 0.85 : 0.25,
          transparent: true, opacity: isGas ? (0.18 + rng() * 0.18) : (0.62 + rng() * 0.28),
        })
      );
      mesh.position.set(r * Math.cos(lat) * Math.cos(angle), r * Math.sin(lat), r * Math.cos(lat) * Math.sin(angle));
      mesh.lookAt(0, 0, 0);
      mesh.rotateX(Math.PI / 2);
      this.scene.add(mesh);
    }
  }

  _buildLiquidLayer() {
    const equatorBand = 12;
    for (let i = 0; i < equatorBand; i++) {
      const angle = (i / equatorBand) * Math.PI * 2 - Math.PI;
      const lat = (rng() - 0.3) * 0.6;
      const r = CONFIG.PLANET_RADIUS - CONFIG.ICE_CAP_THICKNESS;
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(VS * 1.1, VS * 0.6, VS * 1.1),
        new THREE.MeshStandardMaterial({
          color: 0x4400aa, emissive: 0x220055, emissiveIntensity: 0.8,
          transparent: true, opacity: 0.6, roughness: 0.0, metalness: 0.5,
        })
      );
      mesh.position.set(r * Math.cos(lat) * Math.cos(angle), r * Math.sin(lat), r * Math.cos(lat) * Math.sin(angle));
      mesh.lookAt(0, 0, 0);
      mesh.rotateX(Math.PI / 2);
      this.scene.add(mesh);
    }
  }

  getVoxel(gx, gy, gz) {
    const i = idx(gx, gy, gz);
    return i < 0 ? -1 : this.data[i];
  }

  setVoxel(gx, gy, gz, type) {
    const cellIdx = idx(gx, gy, gz);
    if (cellIdx < 0) return;
    const key = `${gx},${gy},${gz}`;
    const old = this.data[cellIdx];

    const wasNetworkChange = this._isNetworkType(old) || this._isNetworkType(type);
    const neighborsToRerender = new Set();
    if (wasNetworkChange) {
      for (const n of this._neighborCells(gx, gy, gz)) {
        const ni = idx(n.gx, n.gy, n.gz);
        if (ni >= 0 && this._isNetworkType(this.data[ni])) {
          neighborsToRerender.add(this._key(n.gx, n.gy, n.gz));
        }
      }
    }

    this.data[cellIdx] = type;
    if (type !== VOXEL.EMPTY) this.fluid[cellIdx] = 0.65;
    else this.fluid[cellIdx] = 0;

    if (this.meshes.has(key)) {
      this.group.remove(this.meshes.get(key));
      this.meshes.get(key).geometry.dispose();
      this.meshes.delete(key);
    }
    if (this._critterSystem) this._critterSystem.unregisterInfluencer(key);
    if (old === VOXEL.COLONY) this._colonyState.delete(key);

    if (type !== VOXEL.EMPTY) {
      this._buildAndRegisterMesh(gx, gy, gz, type);
    }

    if (wasNetworkChange) {
      this._rebuildNetworkAt(gx, gy, gz);
      if (type === VOXEL.EMPTY) {
        for (const nKey of neighborsToRerender) {
          if (!this._nodeNetwork.has(nKey)) {
            const [nx, ny, nz] = nKey.split(',').map(Number);
            this._buildNetworkComponent(nx, ny, nz);
          }
        }
      }
      for (const nKey of neighborsToRerender) {
        const [nx, ny, nz] = nKey.split(',').map(Number);
        const nt = this.data[idx(nx, ny, nz)];
        if (this._isNetworkType(nt)) {
          const m = this.meshes.get(nKey);
          if (m) { this.group.remove(m); m.geometry.dispose(); this.meshes.delete(nKey); }
          this._buildAndRegisterMesh(nx, ny, nz, nt);
          const nid = this._nodeNetwork.get(nKey);
          const net = nid !== undefined ? this._networks.get(nid) : null;
          if (net && net.tier > 0) this._applyStructureTierVisuals(nKey, net.tier);
        }
      }
    }
  }

  _buildAndRegisterMesh(gx, gy, gz, type) {
    const key = this._key(gx, gy, gz);
    const { lon, lat } = this.gridToLonLat(gx, gz);
    const worldPos = this.gridToWorldSurface(gx, gy, gz);
    const mesh = new THREE.Mesh(this._getGeo(type), this._getMat(type).clone());
    mesh.position.copy(worldPos);

    // Exact tangent basis aligned to canonical lon/lat!
    const outX = Math.cos(lat) * Math.cos(lon);
    const outY = Math.sin(lat);
    const outZ = Math.cos(lat) * Math.sin(lon);
    const eastX = -Math.sin(lon), eastY = 0, eastZ = Math.cos(lon);
    const northX = outY * eastZ - outZ * eastY;
    const northY = outZ * eastX - outX * eastZ;
    const northZ = outX * eastY - outY * eastX;
    const basis = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(eastX, eastY, eastZ),
      new THREE.Vector3(outX, outY, outZ),
      new THREE.Vector3(northX, northY, northZ)
    );
    mesh.quaternion.setFromRotationMatrix(basis);
    mesh.userData = { gx, gy, gz, type, lon, lat };
    this.group.add(mesh);
    this.meshes.set(key, mesh);

    if (type === VOXEL.PUMP)         this._addPumpEffect(mesh);
    else if (type === VOXEL.GATE)    this._addGateEffect(mesh);
    else if (type === VOXEL.COLONY)  this._addColonyEffect(mesh);
    else if (type === VOXEL.CHANNEL) this._addChannelEffect(mesh, this._neighborMask(gx, gy, gz));
    else if (type === VOXEL.DAM)     this._addDamEffect(mesh);

    // Glowing Carved Continent Passage Ring (§4.4) when a Channel or Gate bridges a continent!
    if ((type === VOXEL.CHANNEL || type === VOXEL.GATE) && this._continents && this._continents.isInsideContinent(lon, lat)) {
      const carveRing = new THREE.Mesh(
        new THREE.TorusGeometry(VS * 0.68, 0.055, 6, 20),
        new THREE.MeshBasicMaterial({ color: 0x00ffaa, transparent: true, opacity: 0.78 })
      );
      carveRing.rotation.x = Math.PI / 2;
      carveRing.position.y = VS * 0.28;
      carveRing.userData.pulse = true;
      mesh.add(carveRing);
      mesh.userData.isCarvedPassage = true;
      genesisArchive.sessionCarvedPassages++;
      if (window._audioSystem && window._audioSystem.playOrnament) {
        window._audioSystem.playOrnament('passage');
      }
    }

    if (this._critterSystem) {
      const infType =
        type === VOXEL.CHANNEL ? 'channel' :
        type === VOXEL.DAM     ? 'dam'     :
        type === VOXEL.GATE    ? 'gate'    :
        type === VOXEL.PUMP    ? 'pump'    :
        type === VOXEL.COLONY  ? 'colony'  : null;
      if (infType) {
        this._critterSystem.registerInfluencer(key, {
          lon, lat, type: infType, strength: 1.0, _cellKey: key,
          isPassage: Boolean(mesh.userData.isCarvedPassage),
        });
        if ((infType === 'channel' || infType === 'gate' || infType === 'pump') && this._critterSystem.notePlacement) {
          this._critterSystem.notePlacement();
        }
      }
    }

    if (type === VOXEL.COLONY) {
      const ventVal = polyasset.sampleBathymetry(lon, lat);
      this._colonyState.set(key, {
        tier: 0, hp: 100, maxHp: 100,
        lon, lat, gx, gy, gz,
        ventBonus: ventVal,
        damageRate: 0,
        creditAccumulator: 0,
      });
      genesisArchive.unlock('ACH_FIRST_COLONY');
    }
  }

  _addPumpEffect(parentMesh) {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(VS * 0.55, 0.08, 6, 16),
      new THREE.MeshBasicMaterial({ color: 0xff8800, transparent: true, opacity: 0.85 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.userData.spinRing = true;
    parentMesh.add(ring);
    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(VS * 0.28, VS * 0.38, VS * 0.18, 8),
      new THREE.MeshBasicMaterial({ color: 0xffaa00, transparent: true, opacity: 0.95 })
    );
    cap.position.y = VS * 0.52;
    parentMesh.add(cap);
  }

  _addGateEffect(parentMesh) {
    const postGeo = new THREE.BoxGeometry(VS * 0.15, VS * 0.95, VS * 0.18);
    const postMat = new THREE.MeshStandardMaterial({ color: 0x882288, emissive: 0x440044, emissiveIntensity: 0.6, metalness: 0.7, roughness: 0.4 });
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(sx * VS * 0.42, VS * 0.45, 0);
      parentMesh.add(post);
    }
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(VS * 0.72, VS * 0.14, VS * 0.10),
      new THREE.MeshBasicMaterial({ color: 0xff66ff, transparent: true, opacity: 0.75 })
    );
    bar.position.y = VS * 0.55;
    bar.userData.pulse = true;
    parentMesh.add(bar);
    const glow = new THREE.Mesh(
      new THREE.SphereGeometry(VS * 0.22, 8, 6),
      new THREE.MeshBasicMaterial({ color: 0xaa44ff, transparent: true, opacity: 0.5 })
    );
    glow.position.y = VS * 0.55;
    parentMesh.add(glow);
  }

  _addDamEffect(parentMesh) {
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(VS * 0.30, VS * 0.10, VS * 1.10),
      new THREE.MeshStandardMaterial({ color: 0x443322, emissive: 0x110800, emissiveIntensity: 0.3, roughness: 0.95 })
    );
    cap.position.y = VS * 0.55;
    parentMesh.add(cap);
    const stripGeo = new THREE.BoxGeometry(VS * 0.05, VS * 0.06, VS * 1.0);
    const stripMat = new THREE.MeshBasicMaterial({ color: 0xffaa44, transparent: true, opacity: 0.85 });
    for (const sx of [-1, 1]) {
      const strip = new THREE.Mesh(stripGeo, stripMat);
      strip.position.set(sx * VS * 0.13, VS * 0.20, 0);
      parentMesh.add(strip);
    }
  }

  _addColonyEffect(parentMesh) {
    const loader = new THREE.TextureLoader();
    const s = new THREE.Mesh(
      new THREE.PlaneGeometry(VS * 1.4, VS * 1.8),
      new THREE.MeshBasicMaterial({
        map: loader.load(this.worldType.critterSprite || 'assets/critter-sprite.webp'),
        transparent: true, depthWrite: false, side: THREE.DoubleSide,
      })
    );
    s.position.y = VS * 0.95;
    s.userData.billboard = true;
    parentMesh.add(s);

    const c = new THREE.Mesh(
      new THREE.PlaneGeometry(VS * 1.1, VS * 1.1),
      new THREE.MeshBasicMaterial({
        map: loader.load('assets/voxel-colony-icon.webp'),
        transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.85,
      })
    );
    c.rotation.x = -Math.PI / 2;
    c.position.y = VS * 0.18;
    c.userData.pulse = true;
    parentMesh.add(c);

    const g = new THREE.Mesh(
      new THREE.CircleGeometry(VS * 0.6, 12),
      new THREE.MeshBasicMaterial({ color: 0x00ffcc, transparent: true, opacity: 0.4, side: THREE.DoubleSide })
    );
    g.rotation.x = -Math.PI / 2;
    g.position.y = VS * 0.19;
    g.userData.pulse = true;
    parentMesh.add(g);

    // v4.50 3D Colony Hull Integrity Ring — shifts Cyan -> Amber -> Flashing Crimson with HP!
    const hpRing = new THREE.Mesh(
      new THREE.TorusGeometry(VS * 0.78, VS * 0.065, 6, 24),
      new THREE.MeshBasicMaterial({ color: 0x00ffcc, transparent: true, opacity: 0.78 })
    );
    hpRing.rotation.x = Math.PI / 2;
    hpRing.position.y = VS * 0.24;
    hpRing.userData.hpRing = true;
    parentMesh.add(hpRing);
  }

  _addChannelEffect(parentMesh, nMask = null) {
    const mask = nMask || { E: false, W: false, N: false, S: false };
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x0066aa, emissive: 0x001133, emissiveIntensity: 0.4,
      transparent: true, opacity: 0.8, roughness: 0.6,
    });
    const longWallGeo  = new THREE.BoxGeometry(VS * 1.05, VS * 0.35, VS * 0.10);
    const shortWallGeo = new THREE.BoxGeometry(VS * 0.10, VS * 0.35, VS * 1.05);
    if (!mask.S) { const w = new THREE.Mesh(longWallGeo, wallMat);  w.position.set(0, VS * 0.18, -VS * 0.42); parentMesh.add(w); }
    if (!mask.N) { const w = new THREE.Mesh(longWallGeo, wallMat);  w.position.set(0, VS * 0.18,  VS * 0.42); parentMesh.add(w); }
    if (!mask.W) { const w = new THREE.Mesh(shortWallGeo, wallMat); w.position.set(-VS * 0.42, VS * 0.18, 0); parentMesh.add(w); }
    if (!mask.E) { const w = new THREE.Mesh(shortWallGeo, wallMat); w.position.set( VS * 0.42, VS * 0.18, 0); parentMesh.add(w); }

    const isStraightEW = mask.E && mask.W && !mask.N && !mask.S;
    const isStraightNS = mask.N && mask.S && !mask.E && !mask.W;
    const flowGeo = isStraightEW
      ? new THREE.BoxGeometry(VS * 0.95, VS * 0.10, VS * 0.50)
      : isStraightNS
      ? new THREE.BoxGeometry(VS * 0.50, VS * 0.10, VS * 0.95)
      : new THREE.BoxGeometry(VS * 0.70, VS * 0.10, VS * 0.70);
    const flow = new THREE.Mesh(flowGeo, new THREE.MeshBasicMaterial({ color: 0x00ccff, transparent: true, opacity: 0.7 }));
    flow.position.y = VS * 0.12;
    flow.userData.flow = true;
    flow.userData.straightAxis = isStraightEW ? 'x' : (isStraightNS ? 'z' : null);
    parentMesh.add(flow);

    if (isStraightEW || isStraightNS) {
      const arrowGeo = new THREE.ConeGeometry(VS * 0.12, VS * 0.18, 4);
      const arrowMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true, opacity: 0.9 });
      for (const sgn of [-1, 1]) {
        const arrow = new THREE.Mesh(arrowGeo, arrowMat);
        if (isStraightEW) {
          arrow.position.set(sgn * VS * 0.30, VS * 0.18, 0);
          arrow.rotation.z = sgn > 0 ? -Math.PI / 2 : Math.PI / 2;
        } else {
          arrow.position.set(0, VS * 0.18, sgn * VS * 0.30);
          arrow.rotation.x = sgn > 0 ? Math.PI / 2 : -Math.PI / 2;
        }
        parentMesh.add(arrow);
      }
    }
  }

  // Real fluid-pressure propagation across placed channels/pumps/gates (Zig WASM zig_fluid_flux_x1000!)
  stepFluid(tideLevel, resonance = 1.0) {
    const K = window.TIDAL_KERNEL;
    const tdX1000 = Math.round(Math.max(0, Math.min(1, tideLevel)) * 1000);
    const resX1000 = Math.round(Math.max(0.5, Math.min(2.5, resonance || 1.0)) * 1000);
    this.meshes.forEach((mesh, key) => {
      const { gx, gy, gz, type, lon, lat } = mesh.userData;
      if (!this._isNetworkType(type)) return;
      const ci = idx(gx, gy, gz);
      if (ci < 0) return;
      const bathy = polyasset.sampleBathymetry(lon, lat);
      const netId = this._nodeNetwork.get(key);
      const net = netId !== undefined ? this._networks.get(netId) : null;
      const tier = net ? (net.tier || 0) : 0;
      const target = K && K.fluid_flux_x1000
        ? K.fluid_flux_x1000(tdX1000, Math.round(bathy * 1000), resX1000, tier) / 1000
        : Math.min(1.45, Math.max(0.15, tideLevel * 0.7 + bathy * 0.35 * resonance));
      this.fluid[ci] += (target - this.fluid[ci]) * 0.22;
    });
  }

  update(dt, time, camera) {
    this.meshes.forEach((mesh, key) => {
      const { gx, gy, gz } = mesh.userData;
      const ci = idx(gx, gy, gz);
      const flux = ci >= 0 ? Math.max(0.2, this.fluid[ci] || 0.65) : 0.65;
      const colState = mesh.userData.type === VOXEL.COLONY ? this._colonyState.get(key) : null;

      mesh.children.forEach(child => {
        if (child.userData.spinRing) child.rotation.z += dt * (3.2 + flux * 2.6);
        if (child.userData.spinRingReverse) child.rotation.z -= dt * (4.4 + flux * 3.0);
        if (child.userData.billboard && camera) child.lookAt(camera.position);
        if (child.userData.pulse) {
          child.material.opacity = 0.25 + Math.abs(Math.sin(time * 2.2)) * 0.45;
          child.scale.setScalar(0.84 + Math.sin(time * 3) * 0.16);
        }
        // Live 3D Colony Hull Integrity Ring
        if (child.userData.hpRing && colState) {
          const frac = Math.max(0.05, Math.min(1, colState.hp / Math.max(1, colState.maxHp)));
          child.scale.setScalar(0.65 + frac * 0.38);
          if (frac > 0.65) {
            child.material.color.setHex(0x00ffcc);
            child.material.opacity = 0.55 + Math.sin(time * 2.4) * 0.18;
          } else if (frac > 0.35) {
            child.material.color.setHex(0xffaa22);
            child.material.opacity = 0.72 + Math.abs(Math.sin(time * 5.5)) * 0.25;
          } else {
            child.material.color.setHex(0xff2222);
            child.material.opacity = 0.55 + Math.abs(Math.sin(time * 12.0)) * 0.45;
          }
        }
        // Live fluid pressure driven straight into channel water brightness, height & speed!
        if (child.userData.flow) {
          const axis = child.userData.straightAxis;
          if (axis) {
            const netId = this._nodeNetwork.get(key);
            const net = netId !== undefined ? this._networks.get(netId) : null;
            const flowDir = net ? net.flowDir : 1;
            const slideRange = VS * 0.4;
            const flowSpeed = 0.55 + flux * 0.65;
            const phase = ((time * flowSpeed + mesh.position.x) % 1.0 - 0.5);
            child.position.x = axis === 'x' ? phase * slideRange * flowDir : 0;
            child.position.z = axis === 'z' ? phase * slideRange * flowDir : 0;
          } else {
            child.position.x = 0; child.position.z = 0;
          }
          child.scale.y = 0.75 + Math.min(1.3, flux) * 0.85;
          child.position.y = VS * 0.12 + Math.sin(time * 3) * 0.04;
          child.material.opacity = Math.min(0.96, 0.38 + flux * 0.42 + Math.sin(time * 4) * 0.12);
        }
      });
    });

    this._overlayMeshes.forEach((group) => {
      group.traverse(o => {
        if (!o.userData.chevAnim) return;
        const a = o.userData.a, b = o.userData.b, dir = o.userData.flowDir;
        const t = ((time * 0.5 + o.userData.phase) % 1.0);
        const eff = dir > 0 ? t : (1 - t);
        o.position.lerpVectors(a, b, eff);
        o.position.multiplyScalar(1.005);
        o.material.opacity = 0.5 + Math.sin(time * 4 + o.userData.phase) * 0.3;
      });
    });

    if (!this._nextFlowEval || time > this._nextFlowEval) {
      this._nextFlowEval = time + 3.0;
      for (const net of this._networks.values()) {
        const oldDir = net.flowDir;
        this._computeFlowDir(net);
        if (this._critterSystem) {
          for (const k of net.nodeKeys) {
            const inf = this._critterSystem._influencers.get(k);
            if (inf) {
              inf.networkFlowDir = net.flowDir;
              inf.networkConfidence = net.flowConfidence || 1.0;
            }
          }
        }
        if (net.flowDir !== oldDir) {
          this._teardownOverlay(net.id);
          this._buildOverlay(net);
        }
      }
    }

    this._updateColonyDamage(dt, time);

    if (this._destructFxList && this._destructFxList.length) {
      for (let i = this._destructFxList.length - 1; i >= 0; i--) {
        const b = this._destructFxList[i];
        b.userData.life -= dt;
        const t = Math.max(0, b.userData.life / 0.6);
        b.scale.setScalar(1.0 + (1.0 - t) * 1.8);
        b.material.opacity = 0.85 * t;
        if (b.userData.life <= 0) {
          this.group.remove(b);
          b.geometry.dispose();
          b.material.dispose();
          this._destructFxList.splice(i, 1);
        }
      }
    }
  }

  // Colony credit yield per second powered by D WASM + Bathymetry .geo thermal vents!
  getTotalCreditYieldPerSec() {
    const K = window.TIDAL_KERNEL;
    const worldMultX100 = Math.round((this.worldType.deathRateMultiplier || 1.0) * 100);
    const symBonus = genesisArchive.hasTrait('symbiotic_shell') ? 1.2 : 1.0;
    let total = 0;
    this._colonyState.forEach((st) => {
      const ventX1000 = Math.round((st.ventBonus || 0.5) * 1000);
      const y = K && K.colony_yield_x100
        ? K.colony_yield_x100(st.tier || 0, ventX1000, worldMultX100) / 100
        : (2.0 + (st.tier || 0) * 0.65);
      total += y * symBonus;
    });
    return total;
  }

  _updateColonyDamage(dt, time) {
    if (this._colonyState.size === 0) return;
    // Canonical extreme hazard thresholds from CONFIG (no shadow constants!)
    const SAFE_LO = CONFIG.FREEZE_THRESHOLD || 0.25;
    const SAFE_HI = CONFIG.BURN_THRESHOLD || 0.75;
    const DAMAGE_RATE = 14.0, REGEN_RATE = 6.0;
    const worldHarsh = this.worldType.deathRateMultiplier || 1.0;
    const K = window.TIDAL_KERNEL;
    const destroyKeys = [];

    this._colonyState.forEach((state, key) => {
      const temp = this._temperatureAt(state.lon, state.lat);
      let depth = 0;
      if (temp > SAFE_HI)      depth = (temp - SAFE_HI) / (1.0 - SAFE_HI);
      else if (temp < SAFE_LO) depth = (SAFE_LO - temp) / SAFE_LO;
      // Gas-giant high-latitude Van Allen radiation ALSO damages unshielded colonies!
      if (this.worldType.isGasGiant && this.vanAllen) {
        const rad = this.vanAllen.getRadiationAt(state.lat);
        if (rad > 0.15) depth = Math.max(depth, rad);
      }
      depth = Math.max(0, Math.min(1, depth));

      const hardDiv = K && K.colony_hardness_div_x100
        ? K.colony_hardness_div_x100(state.tier || 0) / 100
        : [1.0, 1.5, 2.5, 4.2][Math.min(state.tier || 0, 3)];
      const hardnessMul = 1.0 / hardDiv;

      if (depth > 0) {
        const dmg = depth * depth * DAMAGE_RATE * worldHarsh * hardnessMul * dt;
        state.hp -= dmg;
        state.damageRate = dmg / Math.max(0.001, dt);
      } else {
        state.hp = Math.min(state.maxHp, state.hp + REGEN_RATE * dt);
        state.damageRate = 0;
      }
      if (state.hp <= 0) destroyKeys.push(key);
    });

    for (const key of destroyKeys) {
      const [gx, gy, gz] = key.split(',').map(Number);
      this._spawnColonyDestructionFx(key);
      this.setVoxel(gx, gy, gz, VOXEL.EMPTY);
      this._lastDestroyedColonyAt = time;
      this._totalDestroyed = (this._totalDestroyed || 0) + 1;
    }
  }

  _spawnColonyDestructionFx(key) {
    const m = this.meshes.get(key);
    if (!m) return;
    const burst = new THREE.Mesh(
      new THREE.SphereGeometry(VS * 1.2, 12, 8),
      new THREE.MeshBasicMaterial({ color: 0xff8844, transparent: true, opacity: 0.85 })
    );
    burst.position.copy(m.position);
    burst.userData.life = 0.6;
    this.group.add(burst);
    this._destructFxList = this._destructFxList || [];
    this._destructFxList.push(burst);
    if (window._audioSystem && window._audioSystem.playDeath) window._audioSystem.playDeath('burn');
  }

  _upgradeColonyMesh(cellKey, tier) {
    const mesh = this.meshes.get(cellKey);
    if (!mesh) return;
    if (tier >= 1 && !mesh.userData.hasArmor) {
      const plateGeo = new THREE.BoxGeometry(VS * 0.18, VS * 0.32, VS * 0.18);
      const plateMat = new THREE.MeshStandardMaterial({ color: 0x4477aa, emissive: 0x113355, emissiveIntensity: 0.6, roughness: 0.5, metalness: 0.7 });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const plate = new THREE.Mesh(plateGeo, plateMat);
        plate.position.set(sx * VS * 0.40, VS * 0.30, sz * VS * 0.40);
        mesh.add(plate);
      }
      mesh.userData.hasArmor = true;
    }
    if (tier >= 2 && !mesh.userData.hasFortify) {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(VS * 0.85, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2),
        new THREE.MeshBasicMaterial({ color: 0xaa66ff, transparent: true, opacity: 0.30, side: THREE.DoubleSide, depthWrite: false })
      );
      dome.position.y = VS * 0.18;
      mesh.add(dome);
      const spireGeo = new THREE.ConeGeometry(VS * 0.08, VS * 0.6, 5);
      const spireMat = new THREE.MeshStandardMaterial({ color: 0xcc88ff, emissive: 0x442266, emissiveIntensity: 0.7, metalness: 0.5, roughness: 0.4 });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const spire = new THREE.Mesh(spireGeo, spireMat);
        spire.position.set(sx * VS * 0.40, VS * 0.55, sz * VS * 0.40);
        mesh.add(spire);
      }
      mesh.userData.hasFortify = true;
    }
    if (tier >= 3 && !mesh.userData.hasBastion) {
      const crown = new THREE.Mesh(
        new THREE.TorusGeometry(VS * 0.55, VS * 0.07, 6, 18),
        new THREE.MeshStandardMaterial({ color: 0xffaa00, emissive: 0xff8800, emissiveIntensity: 1.0, metalness: 0.85, roughness: 0.25 })
      );
      crown.position.y = VS * 1.10;
      crown.rotation.x = Math.PI / 2;
      crown.userData.spinRing = true;
      mesh.add(crown);
      const jewelGeo = new THREE.TetrahedronGeometry(VS * 0.08, 0);
      const jewelMat = new THREE.MeshBasicMaterial({ color: 0xffffaa, transparent: true, opacity: 0.95 });
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const jewel = new THREE.Mesh(jewelGeo, jewelMat);
        jewel.position.set(Math.cos(ang) * VS * 0.55, VS * 1.18, Math.sin(ang) * VS * 0.55);
        mesh.add(jewel);
      }
      const halo = new THREE.Mesh(
        new THREE.TorusGeometry(VS * 0.95, VS * 0.04, 8, 32),
        new THREE.MeshBasicMaterial({ color: 0xffcc44, transparent: true, opacity: 0.55 })
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.y = VS * 0.05;
      halo.userData.pulse = true;
      mesh.add(halo);
      mesh.userData.hasBastion = true;
      genesisArchive.unlock('ACH_BASTION_ARCHITECT');
    }
  }

  upgradeNetwork(networkId, newTier) {
    const net = this._networks.get(networkId);
    if (!net || newTier <= net.tier) return false;
    net.tier = newTier;
    if (this._critterSystem) {
      for (const k of net.nodeKeys) {
        const inf = this._critterSystem._influencers.get(k);
        if (inf) inf.networkTier = newTier;
      }
    }
    this._teardownOverlay(net.id);
    this._buildOverlay(net);
    for (const k of net.nodeKeys) this._applyStructureTierVisuals(k, newTier);
    return true;
  }

  _applyStructureTierVisuals(cellKey, tier) {
    const mesh = this.meshes.get(cellKey);
    if (!mesh) return;
    const type = mesh.userData.type;
    if (tier >= 1 && !mesh.userData.hasTier1Trim) {
      const trim = new THREE.Mesh(
        new THREE.TorusGeometry(type === VOXEL.PUMP ? VS * 0.48 : VS * 0.50, type === VOXEL.PUMP ? 0.06 : 0.04, 4, 16),
        new THREE.MeshBasicMaterial({ color: 0xffcc44, transparent: true, opacity: 0.88 })
      );
      trim.rotation.x = Math.PI / 2;
      trim.position.y = type === VOXEL.PUMP ? -VS * 0.30 : VS * 0.05;
      mesh.add(trim);
      mesh.userData.hasTier1Trim = true;
    }
    if (tier >= 2 && !mesh.userData.hasTier2Crest) {
      if (type === VOXEL.CHANNEL) {
        const crest = new THREE.Mesh(new THREE.TorusGeometry(VS * 0.55, 0.06, 4, 20), new THREE.MeshBasicMaterial({ color: 0xff66ff, transparent: true, opacity: 0.65 }));
        crest.rotation.x = Math.PI / 2; crest.position.y = VS * 0.40; crest.userData.pulse = true; mesh.add(crest);
      } else if (type === VOXEL.GATE) {
        const apex = new THREE.Mesh(new THREE.SphereGeometry(VS * 0.32, 12, 8), new THREE.MeshBasicMaterial({ color: 0xff66ff, transparent: true, opacity: 0.7 }));
        apex.position.y = VS * 0.7; apex.userData.pulse = true; mesh.add(apex);
      } else if (type === VOXEL.PUMP) {
        const ring2 = new THREE.Mesh(new THREE.TorusGeometry(VS * 0.65, 0.07, 4, 18), new THREE.MeshBasicMaterial({ color: 0xff66ff, transparent: true, opacity: 0.8 }));
        ring2.rotation.x = Math.PI / 2; ring2.position.y = VS * 0.20; ring2.userData.spinRingReverse = true; mesh.add(ring2);
      }
      mesh.userData.hasTier2Crest = true;
    }
  }

  flashBreak(gx, gy, gz) {
    const key = this._key(gx, gy, gz);
    const mesh = this.meshes.get(key);
    if (!mesh) { this.setVoxel(gx, gy, gz, VOXEL.EMPTY); return; }
    if (mesh.material) {
      mesh.material = mesh.material.clone();
      mesh.material.color.setHex(0xff2211);
      if (mesh.material.emissive) mesh.material.emissive.setHex(0xaa1100);
    }
    const wf = document.getElementById('warning-flash');
    if (wf) {
      wf.style.opacity = '0.55';
      setTimeout(() => { wf.style.opacity = '0'; }, 320);
    }
    if (window._audioSystem && window._audioSystem.playVoxelBreak) window._audioSystem.playVoxelBreak();
    setTimeout(() => { this.setVoxel(gx, gy, gz, VOXEL.EMPTY); }, 350);
  }

  removeVoxel(gx, gy, gz) { this.setVoxel(gx, gy, gz, VOXEL.EMPTY); }

  getColonyWorldPositions() {
    const positions = [];
    this.meshes.forEach((mesh, key) => {
      if (mesh.userData.type === VOXEL.COLONY) {
        positions.push({ pos: mesh.position.clone(), key, gx: mesh.userData.gx, gz: mesh.userData.gz, lon: mesh.userData.lon, lat: mesh.userData.lat });
      }
    });
    return positions;
  }

  repairColony(cellKey) {
    const state = this._colonyState.get(cellKey);
    if (!state || state.hp >= state.maxHp) return false;
    state.hp = state.maxHp;
    state.damageRate = 0;
    const m = this.meshes.get(cellKey);
    if (m) {
      const flash = new THREE.Mesh(
        new THREE.SphereGeometry(VS * 1.15, 12, 8),
        new THREE.MeshBasicMaterial({ color: 0x00ffcc, transparent: true, opacity: 0.72, blending: THREE.AdditiveBlending })
      );
      flash.position.copy(m.position);
      flash.userData.life = 0.55;
      this.group.add(flash);
      this._destructFxList = this._destructFxList || [];
      this._destructFxList.push(flash);
    }
    return true;
  }

  getRepairCost(cellKey) {
    const state = this._colonyState.get(cellKey);
    if (!state || state.hp >= state.maxHp - 0.5) return 0;
    const missing = Math.ceil(state.maxHp - state.hp);
    const K = window.TIDAL_KERNEL;
    if (K && K.repair_cost) return K.repair_cost(missing, state.tier || 0);
    return Math.max(10, Math.ceil(missing * (0.45 + (state.tier || 0) * 0.15)));
  }

  countColonies() {
    return this._colonyState.size;
  }
}
