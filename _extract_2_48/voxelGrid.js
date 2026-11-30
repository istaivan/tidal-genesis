// ========================
// VoxelGrid — 3D construction on planet surface
// ========================
import * as THREE from 'three';
import { CONFIG, VOXEL, VOXEL_COLORS, VOXEL_EMISSIVE } from './config.js';

const GS = CONFIG.GRID_SIZE;
const VS = CONFIG.VOXEL_SIZE;

function idx(x, y, z) {
  return x + GS * (y + GS * z);
}

export class VoxelGrid {
  constructor(scene, planet, worldType = null) {
    this.scene = scene;
    this.planet = planet;
    this.worldType = worldType || {};
    this.group = new THREE.Group();
    this.scene.add(this.group);

    // Flat typed array for the grid
    this.data = new Uint8Array(GS * GS * GS);
    this.meshes = new Map(); // key -> THREE.Mesh

    // Fluid simulation data
    this.fluid = new Float32Array(GS * GS * GS); // water level 0-1

    // Geometry reuse pool by voxel type
    this._geoCache = {};
    this._matCache = {};

    // Connected post-construction so CritterSystem can be notified of
    // every placement/removal (channels attract, dams repel, etc.)
    this._critterSystem = null;

    // ── Network state ────────────────────────────────────────────────────
    // Channels, gates, and pumps form "flow networks" when adjacent. Each
    // connected component gets an integer id; member cells share that id.
    // The network metadata (flowDir, principalAxis, member list) drives
    // both the visual rendering (bend pieces vs straight) AND the AI
    // (critters in a network steer along its inferred flow direction).
    this._nodeNetwork = new Map();      // cellKey -> networkId
    this._networks    = new Map();      // networkId -> { id, nodeKeys:Set, flowDir, principalAxis, lastFlowEval }
    this._nextNetworkId = 1;

    // ── Colony state (production facilities) ─────────────────────────────
    // Each colony is a hatchery that produces credits per second and offers
    // a protection zone for nearby critters. Upgrades increase protection,
    // visual fortification, and hardness against environmental destruction.
    // Keyed by cellKey. Lifecycle: registered on placement, removed when
    // either the cell is cleared OR the colony is destroyed by environment.
    this._colonyState = new Map();   // cellKey -> { tier, hp, maxHp, lon, lat, gx, gy, gz, damageRate }

    // Visual overlay (Lines/Tubes connecting network members) is parented
    // to its own group so it sits on top of the voxel meshes.
    this._networkOverlay = new THREE.Group();
    this.group.add(this._networkOverlay);
    this._overlayMeshes = new Map();    // networkId -> THREE.Group

    // Build initial planet-surface ice voxels
    this._buildPlanetSurfaceVoxels();

    // Build initial liquid voxels in subsurface layer
    this._buildLiquidLayer();
  }

  // Late-bound — called from main.js after CritterSystem is constructed.
  setCritterSystem(cs) {
    this._critterSystem = cs;
  }

  // ── Network helpers ────────────────────────────────────────────────────────
  // Channels, gates, and pumps form connected "flow networks" along the
  // planet surface. The 4 cardinal grid neighbors at the same depth count
  // (east/west wrap around the equator; lat is clamped at the poles).
  //
  // The 4 neighbors of (gx, gy, gz) at this depth are:
  //   E: ((gx+1)%GS, gy, gz)
  //   W: ((gx-1+GS)%GS, gy, gz)
  //   N: (gx, gy, gz+1)   if gz+1 < GS
  //   S: (gx, gy, gz-1)   if gz-1 >= 0
  // We label directions in lon/lat space rather than X/Z so the math
  // matches the influencer side.
  _isNetworkType(t) {
    return t === VOXEL.CHANNEL || t === VOXEL.GATE || t === VOXEL.PUMP;
  }

  _key(gx, gy, gz) { return `${gx},${gy},${gz}`; }

  _neighborCells(gx, gy, gz) {
    const out = [];
    out.push({ dir: 'E', gx: (gx + 1) % GS,           gy, gz });
    out.push({ dir: 'W', gx: (gx - 1 + GS) % GS,      gy, gz });
    if (gz + 1 < GS) out.push({ dir: 'N', gx, gy, gz: gz + 1 });
    if (gz - 1 >= 0) out.push({ dir: 'S', gx, gy, gz: gz - 1 });
    return out;
  }

  // Returns the neighbor mask: { E, W, N, S } booleans for whether each
  // neighbor cell is a network-eligible type. Used by _addChannelEffect to
  // decide which trough walls to put up (closed sides = no neighbor).
  _neighborMask(gx, gy, gz) {
    const mask = { E: false, W: false, N: false, S: false };
    for (const n of this._neighborCells(gx, gy, gz)) {
      const t = this.data[idx(n.gx, n.gy, n.gz)];
      if (this._isNetworkType(t)) mask[n.dir] = true;
    }
    return mask;
  }

  // Walk the network component containing the given cell, returning a Set
  // of cell keys. BFS over network-eligible neighbors.
  _walkNetwork(gx, gy, gz) {
    const visited = new Set();
    const stack = [[gx, gy, gz]];
    while (stack.length) {
      const [x, y, z] = stack.pop();
      const k = this._key(x, y, z);
      if (visited.has(k)) continue;
      const t = this.data[idx(x, y, z)];
      if (!this._isNetworkType(t)) continue;
      visited.add(k);
      for (const n of this._neighborCells(x, y, z)) {
        if (!visited.has(this._key(n.gx, n.gy, n.gz))) {
          stack.push([n.gx, n.gy, n.gz]);
        }
      }
    }
    return visited;
  }

  // Decide a network's principal axis (lon vs lat) by counting how many
  // members extend the network in each direction. The dominant axis wins.
  // Used to pick a single flow direction along the network.
  _inferPrincipalAxis(nodeKeys) {
    if (nodeKeys.size < 2) return 'lon';
    // Look at axis-aligned span of the members. Span longitudinally is
    // tricky because of wrap, but for the small networks players build,
    // raw min/max in unwrapped coords is good enough.
    let minGx = Infinity, maxGx = -Infinity;
    let minGz = Infinity, maxGz = -Infinity;
    for (const k of nodeKeys) {
      const [gx, , gz] = k.split(',').map(Number);
      if (gx < minGx) minGx = gx; if (gx > maxGx) maxGx = gx;
      if (gz < minGz) minGz = gz; if (gz > maxGz) maxGz = gz;
    }
    const lonSpan = maxGx - minGx;
    const latSpan = maxGz - minGz;
    return latSpan > lonSpan ? 'lat' : 'lon';
  }

  // Inferred flow direction: pick the axis sign that steers critters AWAY
  // from the current burn/freeze zone. Sun direction is fixed across a
  // round; the safe band shifts with tide level, but the GRADIENT of
  // temperature along a network's principal axis is what matters.
  //
  // For axis 'lon': at lat ~0, d(temp)/d(lon) is non-zero. We pick the sign
  // that decreases |temp - 0.5| at the network's average position.
  // For axis 'lat': we pick the sign that decreases |temp - 0.5| analogously.
  //
  // Called sparingly — once per network per few seconds — since the tide
  // and sun are slow-moving. Critters use the cached flowDir each frame.
  _computeFlowDir(network) {
    if (network.nodeKeys.size === 0) { network.flowDir = +1; return; }
    // Average member coords
    let sumGx = 0, sumGz = 0;
    for (const k of network.nodeKeys) {
      const [gx, , gz] = k.split(',').map(Number);
      sumGx += gx; sumGz += gz;
    }
    const avgGx = sumGx / network.nodeKeys.size;
    const avgGz = sumGz / network.nodeKeys.size;
    const lon = (avgGx / GS) * Math.PI * 2;
    const lat = (avgGz / GS - 0.5) * Math.PI;

    // Sample temperature here. Match config's SUN_DIRECTION [1, 0.2, 0].
    const SX = 1, SY = 0.2, SZ = 0;
    const SL = Math.sqrt(SX*SX + SY*SY + SZ*SZ);
    const sx = SX/SL, sy = SY/SL, sz = SZ/SL;
    const tempAt = (lon, lat) => {
      const x = Math.cos(lat) * Math.cos(lon);
      const y = Math.sin(lat);
      const z = Math.cos(lat) * Math.sin(lon);
      const dot = x*sx + y*sy + z*sz;
      return dot * 0.5 + 0.5;
    };
    const here = tempAt(lon, lat);
    const epsilon = 0.05;
    if (network.principalAxis === 'lat') {
      const here_north = tempAt(lon, lat + epsilon);
      const here_south = tempAt(lon, lat - epsilon);
      // Pick the sign that reduces deviation from 0.5 most
      const dev = Math.abs(here - 0.5);
      const devN = Math.abs(here_north - 0.5);
      const devS = Math.abs(here_south - 0.5);
      network.flowDir = (devN < devS) ? +1 : -1;
      network.flowConfidence = Math.abs(devN - devS) / Math.max(0.01, dev);
    } else {
      const here_east = tempAt(lon + epsilon, lat);
      const here_west = tempAt(lon - epsilon, lat);
      const dev = Math.abs(here - 0.5);
      const devE = Math.abs(here_east - 0.5);
      const devW = Math.abs(here_west - 0.5);
      network.flowDir = (devE < devW) ? +1 : -1;
      network.flowConfidence = Math.abs(devE - devW) / Math.max(0.01, dev);
    }

    // ── Colony-seek override ──────────────────────────────────────────
    // If a colony exists within ~2 cells of any network member, the flow
    // direction should prefer pointing toward the colony. This makes
    // "channel-to-colony funnel" placements actually do what they look
    // like they should — critters shoot down the channel into safety.
    // We scan members, find the one closest to any colony, and use the
    // sign of the principal-axis displacement to that colony as the flow.
    if (this._colonyState && this._colonyState.size > 0) {
      let bestColonySign = 0;
      let bestDist2 = Infinity;
      for (const k of network.nodeKeys) {
        const [mgx, , mgz] = k.split(',').map(Number);
        const mLon = (mgx / GS) * Math.PI * 2;
        const mLat = (mgz / GS - 0.5) * Math.PI;
        for (const col of this._colonyState.values()) {
          let dL = col.lon - mLon;
          if (dL >  Math.PI) dL -= Math.PI * 2;
          if (dL < -Math.PI) dL += Math.PI * 2;
          const dLa = col.lat - mLat;
          const d2 = dL*dL + dLa*dLa;
          // Limit influence to colonies within ~2 cells (≈12° on equator)
          if (d2 < 0.045 && d2 < bestDist2) {
            bestDist2 = d2;
            // Sign of displacement along principal axis = direction toward colony
            bestColonySign = network.principalAxis === 'lat'
              ? Math.sign(dLa) || 1
              : Math.sign(dL)  || 1;
          }
        }
      }
      if (bestColonySign !== 0) {
        // Strong override — colony proximity outweighs temperature gradient
        network.flowDir = bestColonySign;
        network.flowConfidence = 1.5;   // signal "high confidence" — colony-driven
        network.seeksColonyKey = true;
      } else {
        network.seeksColonyKey = false;
      }
    }
    network.lastFlowEval = performance.now() / 1000;
  }

  // Rebuild the connected component containing the given cell. Drops the
  // old network entries for those nodes, creates a fresh one. Returns the
  // set of affected node keys (so the caller can re-render their meshes).
  _rebuildNetworkAt(gx, gy, gz) {
    // Walk fresh component
    const member = this._walkNetwork(gx, gy, gz);
    // Drop old network mappings for these nodes (and any networks they
    // were in that may now be obsolete). Capture max tier so newly-merged
    // networks inherit the highest upgrade level among contributors.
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
      // Tear down the old network completely; rebuild any stranded pieces.
      for (const k of oldNet.nodeKeys) this._nodeNetwork.delete(k);
      this._networks.delete(oid);
      this._teardownOverlay(oid);
      // Recompute stranded components recursively, preserving their tier.
      const handled = new Set();
      for (const k of stranded) {
        if (handled.has(k)) continue;
        const [sx, sy, sz] = k.split(',').map(Number);
        const sub = this._buildNetworkComponent(sx, sy, sz, oldTier);
        for (const kk of sub) handled.add(kk);
      }
    }
    // Now register the fresh merged component with the highest inherited tier.
    if (member.size > 0) {
      this._buildNetworkComponentFromSet(member, inheritedTier);
    }
    return member;
  }

  // Build network entry from a fresh BFS at (gx,gy,gz). Used to recompute
  // a stranded fragment after a split. Returns the member set.
  _buildNetworkComponent(gx, gy, gz, inheritedTier = 0) {
    const member = this._walkNetwork(gx, gy, gz);
    if (member.size > 0) this._buildNetworkComponentFromSet(member, inheritedTier);
    return member;
  }

  _buildNetworkComponentFromSet(member, inheritedTier = 0) {
    const id = this._nextNetworkId++;
    const net = {
      id,
      nodeKeys: member,
      flowDir: +1,
      flowConfidence: 0,
      principalAxis: this._inferPrincipalAxis(member),
      lastFlowEval: 0,
      tier: inheritedTier,    // 0=basic, 1=improved, 2=premium
    };
    this._computeFlowDir(net);
    for (const k of member) this._nodeNetwork.set(k, id);
    this._networks.set(id, net);
    this._buildOverlay(net);
    // Push network info to critterSystem so per-cell influencers can
    // be flow-aware. Each member cell gets the network's flowDir baked in.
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
    // Visually apply the tier to all member meshes (only if > 0; tier 0
    // is the default appearance)
    if (inheritedTier > 0) {
      for (const k of member) this._applyStructureTierVisuals(k, inheritedTier);
    }
  }

  // ── Network overlay rendering ────────────────────────────────────────────
  // A glowing line traces between the world-positions of network members so
  // the player sees the system as a system. Tiny chevrons along the line
  // animate in the network's flow direction. The line is parented to its own
  // sub-group so we can teardown atomically when the network changes.
  _buildOverlay(net) {
    // Don't draw overlay for trivial 1-node "networks" — those are just
    // isolated channels.
    if (net.nodeKeys.size < 2) return;

    const group = new THREE.Group();
    group.userData.flowDir = net.flowDir;

    // Lift overlay slightly above the surface voxel center so it floats
    // visibly over the meshes.
    const nodes = [];
    for (const k of net.nodeKeys) {
      const [gx, gy, gz] = k.split(',').map(Number);
      const wp = this.gridToWorldSurface(gx, gy, gz).multiplyScalar(1.02);
      nodes.push({ key: k, gx, gy, gz, wp });
    }

    // Draw glowing line segments between adjacent member cells; one chevron
    // mesh per segment, oriented in the network's flow direction.
    const drawnPairs = new Set();
    // Tier-scaled overlay coloring: cyan baseline → gold tier 1 → magenta tier 2
    const tierColors = [
      { line: 0x00ffff, chev: 0x66ffff },    // tier 0 baseline cyan
      { line: 0xffcc44, chev: 0xffe088 },    // tier 1 gold
      { line: 0xff66ff, chev: 0xffaaff },    // tier 2 magenta
    ];
    const tierIdx = Math.min(net.tier || 0, tierColors.length - 1);
    const lineMat = new THREE.LineBasicMaterial({
      color: tierColors[tierIdx].line,
      transparent: true,
      opacity: 0.55 + tierIdx * 0.12,   // higher tier glows brighter
    });
    for (const a of nodes) {
      for (const n of this._neighborCells(a.gx, a.gy, a.gz)) {
        const k = this._key(n.gx, n.gy, n.gz);
        if (!net.nodeKeys.has(k)) continue;
        const pairKey = [a.key, k].sort().join('|');
        if (drawnPairs.has(pairKey)) continue;
        drawnPairs.add(pairKey);
        const b = nodes.find(nn => nn.key === k);
        if (!b) continue;
        const geo = new THREE.BufferGeometry().setFromPoints([a.wp, b.wp]);
        const line = new THREE.Line(geo, lineMat);
        group.add(line);

        // Chevron midpoint
        const mid = a.wp.clone().lerp(b.wp, 0.5);
        const chGeo = new THREE.ConeGeometry(VS * (0.10 + tierIdx * 0.025), VS * (0.18 + tierIdx * 0.04), 4);
        const chMat = new THREE.MeshBasicMaterial({
          color: tierColors[tierIdx].chev, transparent: true, opacity: 0.8 + tierIdx * 0.05,
        });
        const chev = new THREE.Mesh(chGeo, chMat);
        chev.position.copy(mid);
        // Orient chevron along edge. ConeGeometry default points +Y; rotate
        // so +Y matches the direction A→B (or B→A if flowDir is reversed).
        const edgeDir = b.wp.clone().sub(a.wp).normalize();
        const up = new THREE.Vector3(0, 1, 0);
        const q = new THREE.Quaternion().setFromUnitVectors(
          up,
          edgeDir.clone().multiplyScalar(net.flowDir)
        );
        chev.quaternion.copy(q);
        chev.userData = {
          chevAnim: true,
          a: a.wp.clone(),
          b: b.wp.clone(),
          phase: Math.random() * Math.PI * 2,
          flowDir: net.flowDir,
        };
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
      // Each placed tool has a distinctive silhouette so the player can see
      // at a glance what they've placed and how the critters will respond.
      // All geos are sized in local space where +Y is OUTWARD from the
      // planet center (see setVoxel's lookAt/rotateX orientation), +X is
      // east-west (longitudinal), +Z is north-south (latitudinal).
      switch (type) {
        case VOXEL.DAM:
          // Tall narrow slab walling off the longitude direction.
          // Wide on Z (lat), tall on Y, very thin on X.
          this._geoCache[type] = new THREE.BoxGeometry(VS * 0.22, VS * 1.05, VS * 1.05);
          break;
        case VOXEL.CHANNEL:
          // Channel base is a shallow floor — the U-trough walls are added
          // separately in _addChannelEffect based on neighbor mask. Square
          // base so bend pieces (L, T, X) read symmetrically.
          this._geoCache[type] = new THREE.BoxGeometry(VS * 1.05, VS * 0.18, VS * 1.05);
          break;
        case VOXEL.GATE:
          // Gate footprint: low platform; vertical posts + energy bar are
          // added separately in _addGateEffect.
          this._geoCache[type] = new THREE.BoxGeometry(VS * 1.0, VS * 0.15, VS * 0.7);
          break;
        case VOXEL.PUMP:
          // Cylindrical pump head — narrower than a cube, more machinery-like.
          // Cylinder default has its axis along Y, which here is OUTWARD from
          // the planet — perfect, looks like a smokestack pointing skyward.
          this._geoCache[type] = new THREE.CylinderGeometry(VS * 0.42, VS * 0.5, VS * 0.92, 8);
          break;
        case VOXEL.COLONY:
          // Short wide pad — the homestead.
          this._geoCache[type] = new THREE.BoxGeometry(VS * 0.95, VS * 0.35, VS * 0.95);
          break;
        default:
          // Ice and anything else: original cube
          this._geoCache[type] = new THREE.BoxGeometry(VS * 0.92, VS * 0.92, VS * 0.92);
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

  _gridToWorld(gx, gy, gz) {
    // Map grid coords to world space around planet surface
    const nx = (gx / GS - 0.5) * 2;  // -1..1
    const ny = (gy / GS - 0.5) * 2;
    const nz = (gz / GS - 0.5) * 2;
    const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    const r = CONFIG.PLANET_RADIUS - CONFIG.ICE_CAP_THICKNESS * 0.5 + gy * 0.4;
    return new THREE.Vector3(
      (nx / len) * r,
      (ny / len) * r,
      (nz / len) * r
    );
  }

  // Map from equatorial band position to world space
  // cx/cz = 0..GS column in horizontal slice, cy = layer depth
  surfaceVoxelWorld(cx, cy, cz) {
    // Use a cylindrical approach for the equatorial band
    const angle = (cx / GS) * Math.PI * 2;
    const lat = (cz / GS - 0.5) * Math.PI; // -pi/2 to pi/2
    const r = CONFIG.PLANET_RADIUS - cy * VS;

    return new THREE.Vector3(
      r * Math.cos(lat) * Math.cos(angle),
      r * Math.sin(lat),
      r * Math.cos(lat) * Math.sin(angle)
    );
  }

  _buildPlanetSurfaceVoxels() {
    // Sparse ice voxels on the surface for visual interest
    const cols = [0x88ddff, 0xaaeeff, 0x66ccff, 0x99eeff];
    for (let i = 0; i < 180; i++) {
      const angle = Math.random() * Math.PI * 2;
      const lat = (Math.random() - 0.5) * Math.PI;
      const r = CONFIG.PLANET_RADIUS + 0.1;
      const x = r * Math.cos(lat) * Math.cos(angle);
      const y = r * Math.sin(lat);
      const z = r * Math.cos(lat) * Math.sin(angle);

      const size = VS * (0.8 + Math.random() * 0.6);
      const geo = new THREE.BoxGeometry(size, size * 0.5, size);
      const mat = new THREE.MeshStandardMaterial({
        color: cols[Math.floor(Math.random() * cols.length)],
        emissive: 0x112244,
        emissiveIntensity: 0.4,
        roughness: 0.2,
        transparent: true,
        opacity: 0.7 + Math.random() * 0.3,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      // Orient outward from planet center
      mesh.lookAt(0, 0, 0);
      mesh.rotateX(Math.PI / 2);
      this.scene.add(mesh);
    }
  }

  _buildLiquidLayer() {
    // Place initial liquid fluid voxels in the equatorial safe zone
    const equatorBand = 12; // number of columns in equatorial ring
    for (let i = 0; i < equatorBand; i++) {
      const angle = (i / equatorBand) * Math.PI * 2;
      const lat = (Math.random() - 0.3) * 0.6;
      const r = CONFIG.PLANET_RADIUS - CONFIG.ICE_CAP_THICKNESS;
      const x = r * Math.cos(lat) * Math.cos(angle);
      const y = r * Math.sin(lat);
      const z = r * Math.cos(lat) * Math.sin(angle);

      const geo = new THREE.BoxGeometry(VS * 1.1, VS * 0.6, VS * 1.1);
      const mat = new THREE.MeshStandardMaterial({
        color: 0x4400aa,
        emissive: 0x220055,
        emissiveIntensity: 0.8,
        transparent: true,
        opacity: 0.6,
        roughness: 0.0,
        metalness: 0.5,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      mesh.lookAt(0, 0, 0);
      mesh.rotateX(Math.PI / 2);
      this.scene.add(mesh);
    }
  }

  // Convert world click position on planet surface to grid coords
  worldToGrid(worldPos) {
    const len = worldPos.length();
    if (len === 0) return null;
    const norm = worldPos.clone().normalize();

    // Spherical coords
    const lat = Math.asin(Math.max(-1, Math.min(1, norm.y)));
    const lon = Math.atan2(norm.z, norm.x);

    // Map to grid
    const gx = Math.floor(((lon + Math.PI) / (Math.PI * 2)) * GS);
    const gz = Math.floor(((lat + Math.PI / 2) / Math.PI) * GS);
    // Depth layer based on distance from surface
    const depth = Math.max(0, Math.min(5, Math.floor((CONFIG.PLANET_RADIUS - len) / VS)));
    const gy = Math.max(0, Math.min(GS - 1, depth));

    return {
      gx: Math.max(0, Math.min(GS - 1, gx)),
      gy,
      gz: Math.max(0, Math.min(GS - 1, gz)),
    };
  }

  gridToWorldSurface(gx, gy, gz) {
    const lon = ((gx / GS) * Math.PI * 2) - Math.PI;
    const lat = ((gz / GS) * Math.PI) - Math.PI / 2;
    const r = CONFIG.PLANET_RADIUS - gy * VS;
    return new THREE.Vector3(
      r * Math.cos(lat) * Math.cos(lon),
      r * Math.sin(lat),
      r * Math.cos(lat) * Math.sin(lon)
    );
  }

  getVoxel(gx, gy, gz) {
    if (gx < 0 || gx >= GS || gy < 0 || gy >= GS || gz < 0 || gz >= GS) return -1;
    return this.data[idx(gx, gy, gz)];
  }

  setVoxel(gx, gy, gz, type) {
    if (gx < 0 || gx >= GS || gy < 0 || gy >= GS || gz < 0 || gz >= GS) return;
    const key = `${gx},${gy},${gz}`;
    const old = this.data[idx(gx, gy, gz)];

    // Snapshot which neighbor cells were network members BEFORE the change,
    // so we can re-render their meshes if their shape role changes.
    const wasNetworkChange =
      this._isNetworkType(old) || this._isNetworkType(type);
    const neighborsToRerender = new Set();
    if (wasNetworkChange) {
      for (const n of this._neighborCells(gx, gy, gz)) {
        const t = this.data[idx(n.gx, n.gy, n.gz)];
        if (this._isNetworkType(t)) {
          neighborsToRerender.add(this._key(n.gx, n.gy, n.gz));
        }
      }
    }

    // Actually flip the data
    this.data[idx(gx, gy, gz)] = type;

    // Remove old mesh if exists
    if (this.meshes.has(key)) {
      this.group.remove(this.meshes.get(key));
      this.meshes.get(key).geometry.dispose();
      this.meshes.delete(key);
    }

    // Unregister any prior influencer at this cell
    if (this._critterSystem) this._critterSystem.unregisterInfluencer(key);

    // Drop colony state if a colony cell is being removed or replaced
    if (old === VOXEL.COLONY) this._colonyState.delete(key);

    // Build the new mesh (skipping if we just cleared the cell)
    if (type !== VOXEL.EMPTY) {
      this._buildAndRegisterMesh(gx, gy, gz, type);
    }

    // Network maintenance: if a network-eligible cell was placed OR removed,
    // recompute the connected component(s) affected.
    if (wasNetworkChange) {
      // For removal, the old cell's neighbors are the seeds for any
      // stranded components. For placement, the new cell is the seed.
      // _rebuildNetworkAt handles both via _walkNetwork on the cell;
      // when type=EMPTY, walkNetwork(thisCell) returns empty so the
      // old network entries are correctly torn down + stranded
      // components rebuilt from neighborsToRerender.
      this._rebuildNetworkAt(gx, gy, gz);
      // Stranded-component rebuild for removal: iterate former network
      // neighbors; _rebuildNetworkAt is idempotent if they're already in a network.
      if (type === VOXEL.EMPTY) {
        for (const nKey of neighborsToRerender) {
          if (!this._nodeNetwork.has(nKey)) {
            const [nx, ny, nz] = nKey.split(',').map(Number);
            this._buildNetworkComponent(nx, ny, nz);
          }
        }
      }
      // Re-render neighbor meshes — their shape role (straight/bend/T/X)
      // may have changed because of this update.
      for (const nKey of neighborsToRerender) {
        const [nx, ny, nz] = nKey.split(',').map(Number);
        const nt = this.data[idx(nx, ny, nz)];
        if (this._isNetworkType(nt)) {
          // Remove old mesh, rebuild
          const m = this.meshes.get(nKey);
          if (m) {
            this.group.remove(m);
            m.geometry.dispose();
            this.meshes.delete(nKey);
          }
          this._buildAndRegisterMesh(nx, ny, nz, nt);
        }
      }
    }
  }

  // Build a single voxel's mesh and decorate, register influencer.
  // Shared by setVoxel for the changed cell AND for neighbor re-renders
  // (whose shape role may have changed when this cell's network changed).
  _buildAndRegisterMesh(gx, gy, gz, type) {
    const key = this._key(gx, gy, gz);
    const worldPos = this.gridToWorldSurface(gx, gy, gz);
    const geo = this._getGeo(type);
    const mat = this._getMat(type);
    const mesh = new THREE.Mesh(geo, mat.clone());
    mesh.position.copy(worldPos);
    // Build an explicit basis at this surface point so child meshes can
    // rely on local +X = east (longitudinal), +Y = outward (radial),
    // +Z = north (latitudinal). lookAt() leaves local X/Z ambiguous;
    // this version is deterministic for the bend/T/cross channel walls.
    const lon = (gx / GS) * Math.PI * 2;
    const lat = (gz / GS - 0.5) * Math.PI;
    const outX = Math.cos(lat) * Math.cos(lon);
    const outY = Math.sin(lat);
    const outZ = Math.cos(lat) * Math.sin(lon);
    const eastX = -Math.sin(lon);
    const eastY = 0;
    const eastZ = Math.cos(lon);
    // north = out × east (right-hand) — points toward +lat
    const northX = outY * eastZ - outZ * eastY;
    const northY = outZ * eastX - outX * eastZ;
    const northZ = outX * eastY - outY * eastX;
    // Set basis: matrix columns are [east, out, north] so child local +X
    // is east, +Y is outward, +Z is north.
    const basis = new THREE.Matrix4().makeBasis(
      new THREE.Vector3(eastX, eastY, eastZ),
      new THREE.Vector3(outX, outY, outZ),
      new THREE.Vector3(northX, northY, northZ)
    );
    mesh.quaternion.setFromRotationMatrix(basis);
    mesh.userData = { gx, gy, gz, type };
    this.group.add(mesh);
    this.meshes.set(key, mesh);

    // Per-type decorations. Channels receive the neighbor mask so the
    // U-trough walls are placed only on closed sides (the bend logic).
    if (type === VOXEL.PUMP) {
      this._addPumpEffect(mesh, worldPos);
    } else if (type === VOXEL.GATE) {
      this._addGateEffect(mesh, worldPos);
    } else if (type === VOXEL.COLONY) {
      this._addColonyEffect(mesh, worldPos);
    } else if (type === VOXEL.CHANNEL) {
      const nMask = this._neighborMask(gx, gy, gz);
      this._addChannelEffect(mesh, worldPos, nMask);
    } else if (type === VOXEL.DAM) {
      this._addDamEffect(mesh, worldPos);
    }

    // Register as critter-AI influencer
    if (this._critterSystem) {
      const infType =
        type === VOXEL.CHANNEL ? 'channel' :
        type === VOXEL.DAM     ? 'dam'     :
        type === VOXEL.GATE    ? 'gate'    :
        type === VOXEL.PUMP    ? 'pump'    :
        type === VOXEL.COLONY  ? 'colony'  : null;
      if (infType) {
        // Note: lon/lat already computed above for the basis; reuse.
        this._critterSystem.registerInfluencer(key, {
          lon, lat,
          type: infType,
          strength: 1.0,
          _cellKey: key,   // used by gate-kick debouncing in CritterSystem
        });
        // Session affinity tally — counts cumulative network placements
        // so critters grow more responsive over time. Colonies and dams
        // don't count toward the engineering-affinity narrative.
        if ((infType === 'channel' || infType === 'gate' || infType === 'pump')
            && this._critterSystem.notePlacement) {
          this._critterSystem.notePlacement();
        }
      }
    }

    // Colonies are also production facilities. Register state for upgrades,
    // hardness, and per-second credit generation. Initial tier 0 has modest
    // hp; upgrades raise it.
    if (type === VOXEL.COLONY) {
      const COLONY_BASE_HP = 100;
      this._colonyState.set(key, {
        tier: 0,
        hp: COLONY_BASE_HP,
        maxHp: COLONY_BASE_HP,
        lon, lat, gx, gy, gz,
        damageRate: 0,         // updated each tick by _updateColonyDamage
        creditAccumulator: 0,  // partial credits awaiting integer rollover
      });
    }
  }

  _addPumpEffect(parentMesh, worldPos) {
    // Spinning horizontal ring around the cylinder body (visible "rotor").
    const ringGeo = new THREE.TorusGeometry(VS * 0.55, 0.08, 6, 16);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xff8800, transparent: true, opacity: 0.85 });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.rotation.x = Math.PI / 2;  // lay flat (around cylinder's Y axis)
    ring.userData.spinRing = true;
    parentMesh.add(ring);

    // Small emissive cap on top to indicate "active machinery"
    const capGeo = new THREE.CylinderGeometry(VS * 0.28, VS * 0.38, VS * 0.18, 8);
    const capMat = new THREE.MeshBasicMaterial({ color: 0xffaa00, transparent: true, opacity: 0.95 });
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.y = VS * 0.52;
    parentMesh.add(cap);
  }

  _addGateEffect(parentMesh, worldPos) {
    // Two vertical posts at the lon-direction edges of the platform.
    // The platform is wide on X (lon), so posts sit at ±X.
    const postGeo = new THREE.BoxGeometry(VS * 0.15, VS * 0.95, VS * 0.18);
    const postMat = new THREE.MeshStandardMaterial({
      color: 0x882288, emissive: 0x440044, emissiveIntensity: 0.6, metalness: 0.7, roughness: 0.4,
    });
    for (const sx of [-1, 1]) {
      const post = new THREE.Mesh(postGeo, postMat);
      post.position.set(sx * VS * 0.42, VS * 0.45, 0);
      parentMesh.add(post);
    }

    // Energy bar stretched between the posts (pulses)
    const barGeo = new THREE.BoxGeometry(VS * 0.72, VS * 0.14, VS * 0.10);
    const barMat = new THREE.MeshBasicMaterial({ color: 0xff66ff, transparent: true, opacity: 0.75 });
    const bar = new THREE.Mesh(barGeo, barMat);
    bar.position.y = VS * 0.55;
    bar.userData.pulse = true;
    parentMesh.add(bar);

    // Soft purple glow center (preserves the v1.50 vibe)
    const glowGeo = new THREE.SphereGeometry(VS * 0.22, 8, 6);
    const glowMat = new THREE.MeshBasicMaterial({ color: 0xaa44ff, transparent: true, opacity: 0.5 });
    const glow = new THREE.Mesh(glowGeo, glowMat);
    glow.position.y = VS * 0.55;
    parentMesh.add(glow);
  }

  _addDamEffect(parentMesh, worldPos) {
    // The dam itself is already a tall narrow slab (set in _getGeo). Add a
    // dark cap along the top so it reads as a wall with capstone, and
    // amber "warning" emissive lines along the long axis.
    const capGeo = new THREE.BoxGeometry(VS * 0.30, VS * 0.10, VS * 1.10);
    const capMat = new THREE.MeshStandardMaterial({
      color: 0x443322, emissive: 0x110800, emissiveIntensity: 0.3, roughness: 0.95,
    });
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.y = VS * 0.55;
    parentMesh.add(cap);

    // Two small amber strips on the lat-facing sides ("hazard tape")
    const stripGeo = new THREE.BoxGeometry(VS * 0.05, VS * 0.06, VS * 1.0);
    const stripMat = new THREE.MeshBasicMaterial({ color: 0xffaa44, transparent: true, opacity: 0.85 });
    for (const sx of [-1, 1]) {
      const strip = new THREE.Mesh(stripGeo, stripMat);
      strip.position.set(sx * VS * 0.13, VS * 0.20, 0);
      parentMesh.add(strip);
    }
  }

  _addColonyEffect(parentMesh, worldPos) {
    // Load critter sprite as billboard — use world-specific sprite if available
    const loader = new THREE.TextureLoader();
    const critterSpritePath = this.worldType.critterSprite || 'assets/critter-sprite.webp';
    const tex = loader.load(critterSpritePath);
    const sGeo = new THREE.PlaneGeometry(VS * 1.4, VS * 1.8);
    const sMat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    });
    const s = new THREE.Mesh(sGeo, sMat);
    s.position.y = VS * 0.95;
    s.userData.billboard = true;
    parentMesh.add(s);

    // Colony icon flat on ground (pad-top)
    const colonyTex = loader.load('assets/voxel-colony-icon.webp');
    const cGeo = new THREE.PlaneGeometry(VS * 1.1, VS * 1.1);
    const cMat = new THREE.MeshBasicMaterial({
      map: colonyTex, transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0.85,
    });
    const c = new THREE.Mesh(cGeo, cMat);
    c.rotation.x = -Math.PI / 2;
    c.position.y = VS * 0.18;        // sit on top of the pad
    c.userData.pulse = true;
    parentMesh.add(c);

    // Soft glow ring on top of the pad
    const gGeo = new THREE.CircleGeometry(VS * 0.6, 12);
    const gMat = new THREE.MeshBasicMaterial({ color: 0x00ffcc, transparent: true, opacity: 0.4, side: THREE.DoubleSide });
    const g = new THREE.Mesh(gGeo, gMat);
    g.rotation.x = -Math.PI / 2;
    g.position.y = VS * 0.19;
    g.userData.pulse = true;
    parentMesh.add(g);
  }

  _addChannelEffect(parentMesh, worldPos, nMask = null) {
    // Channel decoration with bend-awareness. The base box is roughly square
    // on the surface (the new geo is 1.05×0.18×0.85 — re-tuned below to be
    // 1.05×0.18×1.05 so it's symmetric and ready for bends). U-trough walls
    // are placed only on CLOSED sides — sides where there's no network
    // neighbor. So:
    //   isolated (no neighbors) → walls on all 4 sides (bowl)
    //   straight E-W (E+W only) → walls on N and S sides
    //   bend (E+N)              → walls on W and S sides
    //   T-junction (E+W+N)      → wall on S only
    //   cross (all 4)           → no walls (open intersection)
    //
    // After _buildAndRegisterMesh, parentMesh has local +X = east,
    // +Y = outward, +Z = north. So:
    //   E-side wall: position +X
    //   W-side wall: position -X
    //   N-side wall: position +Z
    //   S-side wall: position -Z
    const mask = nMask || { E: false, W: false, N: false, S: false };
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0x0066aa, emissive: 0x001133, emissiveIntensity: 0.4,
      transparent: true, opacity: 0.8, roughness: 0.6,
    });
    const longWallGeo = new THREE.BoxGeometry(VS * 1.05, VS * 0.35, VS * 0.10); // long axis is X
    const shortWallGeo = new THREE.BoxGeometry(VS * 0.10, VS * 0.35, VS * 1.05); // long axis is Z

    // South wall (-Z), closed when no S neighbor
    if (!mask.S) {
      const wall = new THREE.Mesh(longWallGeo, wallMat);
      wall.position.set(0, VS * 0.18, -VS * 0.42);
      parentMesh.add(wall);
    }
    // North wall (+Z)
    if (!mask.N) {
      const wall = new THREE.Mesh(longWallGeo, wallMat);
      wall.position.set(0, VS * 0.18, VS * 0.42);
      parentMesh.add(wall);
    }
    // West wall (-X)
    if (!mask.W) {
      const wall = new THREE.Mesh(shortWallGeo, wallMat);
      wall.position.set(-VS * 0.42, VS * 0.18, 0);
      parentMesh.add(wall);
    }
    // East wall (+X)
    if (!mask.E) {
      const wall = new THREE.Mesh(shortWallGeo, wallMat);
      wall.position.set(VS * 0.42, VS * 0.18, 0);
      parentMesh.add(wall);
    }

    // Inner flow indicator. Its size depends on whether this is a
    // straight piece (rectangular) or a bend/junction (more square).
    const isStraightEW = mask.E && mask.W && !mask.N && !mask.S;
    const isStraightNS = mask.N && mask.S && !mask.E && !mask.W;
    let flowGeo;
    if (isStraightEW)      flowGeo = new THREE.BoxGeometry(VS * 0.95, VS * 0.10, VS * 0.50);
    else if (isStraightNS) flowGeo = new THREE.BoxGeometry(VS * 0.50, VS * 0.10, VS * 0.95);
    else                   flowGeo = new THREE.BoxGeometry(VS * 0.70, VS * 0.10, VS * 0.70);
    const flowMat = new THREE.MeshBasicMaterial({ color: 0x00ccff, transparent: true, opacity: 0.7 });
    const flow = new THREE.Mesh(flowGeo, flowMat);
    flow.position.y = VS * 0.12;
    flow.userData.flow = true;
    flow.userData.straightAxis = isStraightEW ? 'x' : (isStraightNS ? 'z' : null);
    parentMesh.add(flow);

    // Arrow markers — only on straight pieces, where the flow direction
    // is locally unambiguous along that axis.
    if (isStraightEW || isStraightNS) {
      const arrowGeo = new THREE.ConeGeometry(VS * 0.12, VS * 0.18, 4);
      const arrowMat = new THREE.MeshBasicMaterial({ color: 0x00ffff, transparent: true, opacity: 0.9 });
      if (isStraightEW) {
        // arrows along X-axis pointing in +X and -X
        for (const sx of [-1, 1]) {
          const arrow = new THREE.Mesh(arrowGeo, arrowMat);
          arrow.position.set(sx * VS * 0.30, VS * 0.18, 0);
          arrow.rotation.z = sx > 0 ? -Math.PI / 2 : Math.PI / 2;
          parentMesh.add(arrow);
        }
      } else {
        // straight N-S: arrows along Z-axis
        for (const sz of [-1, 1]) {
          const arrow = new THREE.Mesh(arrowGeo, arrowMat);
          arrow.position.set(0, VS * 0.18, sz * VS * 0.30);
          arrow.rotation.x = sz > 0 ? Math.PI / 2 : -Math.PI / 2;
          parentMesh.add(arrow);
        }
      }
    }
  }

  update(dt, time, camera) {
    // Animate voxel sub-meshes
    this.meshes.forEach((mesh, key) => {
      mesh.children.forEach(child => {
        if (child.userData.spinRing) {
          child.rotation.z += dt * 4;
        }
        if (child.userData.spinRingReverse) {
          child.rotation.z -= dt * 5.5;   // opposite + slightly faster
        }
        if (child.userData.billboard && camera) {
          child.lookAt(camera.position);
        }
        if (child.userData.pulse) {
          child.material.opacity = 0.2 + Math.abs(Math.sin(time * 2)) * 0.4;
          child.scale.setScalar(0.8 + Math.sin(time * 3) * 0.2);
        }
        if (child.userData.flow) {
          // Slide direction depends on the channel's straightAxis ('x' or 'z')
          // and the parent voxel's network flowDir. Bend / junction pieces
          // have straightAxis=null and just bob in place.
          const axis = child.userData.straightAxis;
          if (axis) {
            const netId = this._nodeNetwork.get(key);
            const net = netId !== undefined ? this._networks.get(netId) : null;
            // The principal axis tells us which world-direction the network
            // flows; the straightAxis is the LOCAL voxel axis. They line up
            // here because the voxel's basis was set to east/north explicitly.
            const flowDir = net ? net.flowDir : 1;
            const slideRange = VS * 0.4;
            const phase = ((time * 0.7 + mesh.position.x) % 1.0 - 0.5);
            if (axis === 'x') {
              child.position.x = phase * slideRange * flowDir;
              child.position.z = 0;
            } else {
              child.position.z = phase * slideRange * flowDir;
              child.position.x = 0;
            }
          } else {
            child.position.x = 0; child.position.z = 0;
          }
          child.position.y = VS * 0.12 + Math.sin(time * 3) * 0.04;
          child.material.opacity = 0.55 + Math.sin(time * 4) * 0.2;
        }
      });
    });

    // Network overlay chevrons: slide along their edge in the network's flow
    // direction. We animate by interpolating between the chevron's stored
    // endpoints a and b based on phase.
    this._overlayMeshes.forEach((group) => {
      group.traverse(o => {
        if (!o.userData.chevAnim) return;
        const a = o.userData.a, b = o.userData.b, dir = o.userData.flowDir;
        // t cycles 0→1, sliding from a→b when dir=+1, or b→a when dir=-1
        const t = ((time * 0.5 + o.userData.phase) % 1.0);
        const eff = dir > 0 ? t : (1 - t);
        o.position.lerpVectors(a, b, eff);
        // Lift slightly above the line so chevron is visible
        o.position.multiplyScalar(1.005);
        // Pulse opacity for life
        o.material.opacity = 0.5 + Math.sin(time * 4 + o.userData.phase) * 0.3;
      });
    });

    // Periodically re-evaluate each network's flow direction so it tracks
    // the moving safe band. Once every ~3 seconds is plenty (tides are slow).
    if (!this._nextFlowEval || time > this._nextFlowEval) {
      this._nextFlowEval = time + 3.0;
      for (const net of this._networks.values()) {
        const oldDir = net.flowDir;
        this._computeFlowDir(net);
        // Always push the confidence onto influencers — it changes as the
        // network transitions between flee-danger and colony-seek modes
        // even when flowDir itself doesn't flip.
        if (this._critterSystem) {
          for (const k of net.nodeKeys) {
            const inf = this._critterSystem._influencers.get(k);
            if (inf) {
              inf.networkFlowDir   = net.flowDir;
              inf.networkConfidence = net.flowConfidence || 1.0;
            }
          }
        }
        if (net.flowDir !== oldDir) {
          // Direction flipped — refresh overlay chevron orientation
          this._teardownOverlay(net.id);
          this._buildOverlay(net);
        }
      }
    }

    // ── Colony environmental damage ──────────────────────────────────────
    // Each colony takes damage based on local environmental severity. Only
    // genuinely extreme spots (top ~5% of harshness on BRUTAL, ~1% on EASY)
    // can outpace a tier-0 colony's regeneration; tier 2 can survive most
    // anywhere short of the apex burn / freeze zones. Run on a slow tick
    // (every 0.5s) since these dynamics evolve slowly.
    this._updateColonyDamage(dt, time);

    // Tick destruction-FX bursts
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

  // Sample temperature at a lon/lat — same model as critterSystem
  _temperatureAt(lon, lat) {
    const SX = 1, SY = 0.2, SZ = 0;
    const SL = Math.sqrt(SX*SX + SY*SY + SZ*SZ);
    const sx = SX/SL, sy = SY/SL, sz = SZ/SL;
    const x = Math.cos(lat) * Math.cos(lon);
    const y = Math.sin(lat);
    const z = Math.cos(lat) * Math.sin(lon);
    return (x*sx + y*sy + z*sz) * 0.5 + 0.5;
  }

  _updateColonyDamage(dt, time) {
    if (this._colonyState.size === 0) return;
    // Tunables
    const SAFE_LO = 0.30, SAFE_HI = 0.70;   // outside this is "danger" for colonies
    const DAMAGE_RATE = 14.0;               // hp/sec at full danger × world harshness
    const REGEN_RATE  = 6.0;                // hp/sec when safe (slow refill)
    const worldHarsh  = this.worldType.deathRateMultiplier || 1.0;
    const destroyKeys = [];

    this._colonyState.forEach((state, key) => {
      const temp = this._temperatureAt(state.lon, state.lat);
      // depth: 0 at safe, ramps up to ~1 at extreme edge
      let depth = 0;
      if (temp > SAFE_HI)      depth = (temp - SAFE_HI) / (1.0 - SAFE_HI);
      else if (temp < SAFE_LO) depth = (SAFE_LO - temp) / SAFE_LO;
      depth = Math.max(0, Math.min(1, depth));

      // Tier hardness — higher tiers shrug off more damage
      // [0]=1.0, [1]=0.45, [2]=0.27, [3]=0.16 → tier 3 takes 6× less damage
      const HARDNESS_DIV = [1.0, 1.5, 2.5, 4.2];
      const hardnessMul = 1.0 / HARDNESS_DIV[Math.min(state.tier || 0, 3)];

      if (depth > 0) {
        // Only sustained extreme exposure actually breaks a colony.
        // Apply damage scaled by depth² (quadratic so mild danger barely
        // hurts but extreme is brutal), world harshness, and hardness.
        const dmg = depth * depth * DAMAGE_RATE * worldHarsh * hardnessMul * dt;
        state.hp -= dmg;
        state.damageRate = dmg / dt;   // for HUD hint
      } else {
        // Safe — regenerate
        state.hp = Math.min(state.maxHp, state.hp + REGEN_RATE * dt);
        state.damageRate = 0;
      }

      if (state.hp <= 0) destroyKeys.push(key);
    });

    // Tear down destroyed colonies (deferred to avoid mid-iteration mutation)
    for (const key of destroyKeys) {
      const [gx, gy, gz] = key.split(',').map(Number);
      this._spawnColonyDestructionFx(key);
      this.setVoxel(gx, gy, gz, VOXEL.EMPTY);
      // Flag for roundManager so it can tally destroyed colonies
      this._lastDestroyedColonyAt = time;
      this._totalDestroyed = (this._totalDestroyed || 0) + 1;
    }
  }

  _spawnColonyDestructionFx(key) {
    const m = this.meshes.get(key);
    if (!m) return;
    // Quick visual flash on destruction — yellow/orange shimmer for 0.5s
    const pos = m.position.clone();
    const burstGeo = new THREE.SphereGeometry(VS * 1.2, 12, 8);
    const burstMat = new THREE.MeshBasicMaterial({
      color: 0xff8844, transparent: true, opacity: 0.85,
    });
    const burst = new THREE.Mesh(burstGeo, burstMat);
    burst.position.copy(pos);
    burst.userData.destructFx = true;
    burst.userData.life = 0.6;
    this.group.add(burst);
    // Stash for cleanup tick (handled in update via destructFx flag)
    this._destructFxList = this._destructFxList || [];
    this._destructFxList.push(burst);
    if (window._audioSystem && window._audioSystem.playDeath) {
      window._audioSystem.playDeath('burn');
    }
  }

  // Apply a visual fortification upgrade to an existing colony mesh.
  // Called by roundManager._upgradeColony.
  _upgradeColonyMesh(cellKey, tier) {
    const mesh = this.meshes.get(cellKey);
    if (!mesh) return;
    // Tier 1 (Shielded): add 4 corner armor plates
    // Tier 2 (Fortified): add a protective dome + 4 spires
    if (tier >= 1 && !mesh.userData.hasArmor) {
      const plateGeo = new THREE.BoxGeometry(VS * 0.18, VS * 0.32, VS * 0.18);
      const plateMat = new THREE.MeshStandardMaterial({
        color: 0x4477aa, emissive: 0x113355, emissiveIntensity: 0.6,
        roughness: 0.5, metalness: 0.7,
      });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const plate = new THREE.Mesh(plateGeo, plateMat);
        plate.position.set(sx * VS * 0.40, VS * 0.30, sz * VS * 0.40);
        plate.userData.armorPlate = true;
        mesh.add(plate);
      }
      mesh.userData.hasArmor = true;
    }
    if (tier >= 2 && !mesh.userData.hasFortify) {
      // Protective dome (translucent hemisphere)
      const domeGeo = new THREE.SphereGeometry(VS * 0.85, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2);
      const domeMat = new THREE.MeshBasicMaterial({
        color: 0xaa66ff, transparent: true, opacity: 0.30,
        side: THREE.DoubleSide, depthWrite: false,
      });
      const dome = new THREE.Mesh(domeGeo, domeMat);
      dome.position.y = VS * 0.18;
      dome.userData.fortifyDome = true;
      mesh.add(dome);
      // Four spires at the corners
      const spireGeo = new THREE.ConeGeometry(VS * 0.08, VS * 0.6, 5);
      const spireMat = new THREE.MeshStandardMaterial({
        color: 0xcc88ff, emissive: 0x442266, emissiveIntensity: 0.7,
        metalness: 0.5, roughness: 0.4,
      });
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
        const spire = new THREE.Mesh(spireGeo, spireMat);
        spire.position.set(sx * VS * 0.40, VS * 0.55, sz * VS * 0.40);
        mesh.add(spire);
      }
      mesh.userData.hasFortify = true;
    }
    if (tier >= 3 && !mesh.userData.hasBastion) {
      // BASTIONED tier: a floating golden crown above the dome + a
      // pulsing plasma halo ring. Visible from across the planet — this
      // colony is heavily invested in.
      // Crown: a torus ring lifted high above the colony, tinted amber.
      const crownGeo = new THREE.TorusGeometry(VS * 0.55, VS * 0.07, 6, 18);
      const crownMat = new THREE.MeshStandardMaterial({
        color: 0xffaa00, emissive: 0xff8800, emissiveIntensity: 1.0,
        metalness: 0.85, roughness: 0.25,
      });
      const crown = new THREE.Mesh(crownGeo, crownMat);
      crown.position.y = VS * 1.10;
      crown.rotation.x = Math.PI / 2;
      crown.userData.spinRing = true;   // re-uses existing rotation handler
      mesh.add(crown);
      // Small crown jewels: 6 little tetrahedra around the torus
      const jewelGeo = new THREE.TetrahedronGeometry(VS * 0.08, 0);
      const jewelMat = new THREE.MeshBasicMaterial({
        color: 0xffffaa, transparent: true, opacity: 0.95,
      });
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const jewel = new THREE.Mesh(jewelGeo, jewelMat);
        jewel.position.set(Math.cos(ang) * VS * 0.55, VS * 1.18, Math.sin(ang) * VS * 0.55);
        mesh.add(jewel);
      }
      // Plasma halo: a large translucent flat torus around the base
      const haloGeo = new THREE.TorusGeometry(VS * 0.95, VS * 0.04, 8, 32);
      const haloMat = new THREE.MeshBasicMaterial({
        color: 0xffcc44, transparent: true, opacity: 0.55,
      });
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = VS * 0.05;
      halo.userData.pulse = true;
      mesh.add(halo);
      mesh.userData.hasBastion = true;
    }
  }

  // ── Network upgrade API ──────────────────────────────────────────────────
  // Called by roundManager._upgradeNetwork. Bumps the tier of an existing
  // network, pushes the new tier into each member's influencer, and applies
  // visual augmentations. No-op if at max tier.
  upgradeNetwork(networkId, newTier) {
    const net = this._networks.get(networkId);
    if (!net) return false;
    if (newTier <= net.tier) return false;
    net.tier = newTier;
    if (this._critterSystem) {
      for (const k of net.nodeKeys) {
        const inf = this._critterSystem._influencers.get(k);
        if (inf) inf.networkTier = newTier;
      }
    }
    // Refresh overlay so chevron color / line thickness reflect new tier
    this._teardownOverlay(net.id);
    this._buildOverlay(net);
    // Apply per-cell visual upgrades to every member mesh
    for (const k of net.nodeKeys) this._applyStructureTierVisuals(k, newTier);
    return true;
  }

  // Apply tier visuals to a single structure mesh (channel / gate / pump).
  // Idempotent: stacks safely with prior upgrades. Adds emissive trim at
  // tier 1, second concentric ring / dome at tier 2.
  _applyStructureTierVisuals(cellKey, tier) {
    const mesh = this.meshes.get(cellKey);
    if (!mesh) return;
    const type = mesh.userData.type;

    if (tier >= 1 && !mesh.userData.hasTier1Trim) {
      // Bright emissive trim — visible from across the planet. For channel/
      // gate flat structures, a thin glowing rim ring; for pumps a glowing
      // collar around the cylinder body.
      if (type === VOXEL.CHANNEL || type === VOXEL.GATE) {
        const trimGeo = new THREE.TorusGeometry(VS * 0.50, 0.04, 4, 16);
        const trimMat = new THREE.MeshBasicMaterial({
          color: 0xffcc44, transparent: true, opacity: 0.85,
        });
        const trim = new THREE.Mesh(trimGeo, trimMat);
        trim.rotation.x = Math.PI / 2;
        trim.position.y = VS * 0.05;
        trim.userData.tierTrim = true;
        mesh.add(trim);
      } else if (type === VOXEL.PUMP) {
        const collarGeo = new THREE.TorusGeometry(VS * 0.48, 0.06, 4, 16);
        const collarMat = new THREE.MeshBasicMaterial({
          color: 0xffcc44, transparent: true, opacity: 0.9,
        });
        const collar = new THREE.Mesh(collarGeo, collarMat);
        collar.rotation.x = Math.PI / 2;
        collar.position.y = -VS * 0.30;
        mesh.add(collar);
      }
      mesh.userData.hasTier1Trim = true;
    }

    if (tier >= 2 && !mesh.userData.hasTier2Crest) {
      // Premium tier: prominent crest. For channel/gate adds a second
      // pulsing ring + magenta tinted glow. For pump adds a second
      // counter-rotating ring at the top.
      if (type === VOXEL.CHANNEL) {
        const crestGeo = new THREE.TorusGeometry(VS * 0.55, 0.06, 4, 20);
        const crestMat = new THREE.MeshBasicMaterial({
          color: 0xff66ff, transparent: true, opacity: 0.65,
        });
        const crest = new THREE.Mesh(crestGeo, crestMat);
        crest.rotation.x = Math.PI / 2;
        crest.position.y = VS * 0.40;
        crest.userData.pulse = true;
        mesh.add(crest);
      } else if (type === VOXEL.GATE) {
        // Bigger pulsing magenta sphere at the gate center
        const apexGeo = new THREE.SphereGeometry(VS * 0.32, 12, 8);
        const apexMat = new THREE.MeshBasicMaterial({
          color: 0xff66ff, transparent: true, opacity: 0.7,
        });
        const apex = new THREE.Mesh(apexGeo, apexMat);
        apex.position.y = VS * 0.7;
        apex.userData.pulse = true;
        mesh.add(apex);
      } else if (type === VOXEL.PUMP) {
        const ring2Geo = new THREE.TorusGeometry(VS * 0.65, 0.07, 4, 18);
        const ring2Mat = new THREE.MeshBasicMaterial({
          color: 0xff66ff, transparent: true, opacity: 0.8,
        });
        const ring2 = new THREE.Mesh(ring2Geo, ring2Mat);
        ring2.rotation.x = Math.PI / 2;
        ring2.position.y = VS * 0.20;
        ring2.userData.spinRingReverse = true;
        mesh.add(ring2);
      }
      mesh.userData.hasTier2Crest = true;
    }
  }

  removeVoxel(gx, gy, gz) {
    this.setVoxel(gx, gy, gz, VOXEL.EMPTY);
  }

  // Get all colony positions for danger checking
  getColonyWorldPositions() {
    const positions = [];
    this.meshes.forEach((mesh, key) => {
      if (mesh.userData.type === VOXEL.COLONY) {
        positions.push({ pos: mesh.position.clone(), key, gx: mesh.userData.gx, gz: mesh.userData.gz });
      }
    });
    return positions;
  }

  countColonies() {
    let count = 0;
    this.data.forEach(v => { if (v === VOXEL.COLONY) count++; });
    return count;
  }
}
