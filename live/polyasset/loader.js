// live/polyasset/loader.js — Live Gameplay Polyasset House-Format Decoder (Tidal Genesis v4.00)
// Decodes and serves all 6 active house formats:
//   .geo  (tidal_bathymetry.geo)  -> spherical thermal-vent & trench scalar field
//   .ndc  (orbital_resonance.ndc) -> 4D [worldCat x solar x tidePhase x syzygy] coupling cube
//   .dxf  (astrolabe_plates.dxf)  -> AutoCAD R12 vector orbital blueprints for live canvas render
//   .doi  (genesis_seals.doi)     -> 12 compact indexed-palette achievement/mastery badge icons
//   .doa  (tidal_chimes.doa)      -> 6 binary harmonic audio ornament cues
//   .wav  (abyssal_hall_ir.wav)   -> stereo sub-glacial acoustic impulse response URL

class PolyassetRuntime {
  constructor() {
    this.loaded = false;
    this.geo = null;
    this.ndc = null;
    this.dxfEntities = [];
    this.seals = [];          // array of 12 dataURL PNGs decoded from .doi
    this.ornaments = new Map();
    this.irUrl = 'assets/polyasset/abyssal_hall_ir.wav';
    this.stats = { geo: false, ndc: false, dxf: 0, doi: 0, doa: 0, ir: true };
  }

  async init() {
    if (this.loaded) return this.stats;
    await Promise.all([
      this._loadGeo('assets/polyasset/tidal_bathymetry.geo'),
      this._loadNdc('assets/polyasset/orbital_resonance.ndc'),
      this._loadDxf('assets/polyasset/astrolabe_plates.dxf'),
      this._loadDoi('assets/polyasset/genesis_seals.doi'),
      this._loadDoa('assets/polyasset/tidal_chimes.doa'),
    ]);
    this.loaded = true;
    return this.stats;
  }

  async _loadGeo(url) {
    try {
      const res = await fetch(url);
      if (!res.ok) return;
      const buf = await res.arrayBuffer();
      const dv = new DataView(buf);
      const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
      if (magic !== 'GEO1') return;
      const width = dv.getUint16(4, true);
      const height = dv.getUint16(6, true);
      const minVal = dv.getFloat32(8, true);
      const maxVal = dv.getFloat32(12, true);
      const data = new Float32Array(buf, 16, width * height);
      this.geo = { width, height, minVal, maxVal, data };
      this.stats.geo = true;
    } catch (_) {}
  }

  async _loadNdc(url) {
    try {
      const res = await fetch(url);
      if (!res.ok) return;
      const buf = await res.arrayBuffer();
      const dv = new DataView(buf);
      const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
      if (magic !== 'NDC1') return;
      const dims = [dv.getUint8(5), dv.getUint8(6), dv.getUint8(7), dv.getUint8(8)];
      const total = dims[0] * dims[1] * dims[2] * dims[3];
      const data = new Float32Array(buf, 12, total);
      this.ndc = { dims, data };
      this.stats.ndc = true;
    } catch (_) {}
  }

  async _loadDxf(url) {
    try {
      const res = await fetch(url);
      if (!res.ok) return;
      const lines = (await res.text()).split(/\r?\n/).map(s => s.trim());
      const entities = [];
      let i = 0;
      while (i < lines.length - 1) {
        if (lines[i] === '0' && (lines[i + 1] === 'CIRCLE' || lines[i + 1] === 'LINE')) {
          const type = lines[i + 1];
          const ent = { type, layer: '0', x1: 0, y1: 0, x2: 0, y2: 0, r: 0 };
          i += 2;
          while (i < lines.length - 1 && lines[i] !== '0') {
            const code = lines[i], val = lines[i + 1];
            if (code === '8') ent.layer = val;
            else if (code === '10') ent.x1 = parseFloat(val);
            else if (code === '20') ent.y1 = parseFloat(val);
            else if (code === '11') ent.x2 = parseFloat(val);
            else if (code === '21') ent.y2 = parseFloat(val);
            else if (code === '40') ent.r = parseFloat(val);
            i += 2;
          }
          entities.push(ent);
        } else {
          i++;
        }
      }
      this.dxfEntities = entities;
      this.stats.dxf = entities.length;
    } catch (_) {}
  }

  async _loadDoi(url) {
    try {
      const res = await fetch(url);
      if (!res.ok) return;
      const buf = await res.arrayBuffer();
      const dv = new DataView(buf);
      const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
      if (magic !== 'DOI1') return;
      const count = dv.getUint16(4, true);
      const w = dv.getUint8(6), h = dv.getUint8(7);
      let off = 8;
      const urls = [];
      const canvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
      if (canvas) { canvas.width = w; canvas.height = h; }
      const ctx = canvas ? canvas.getContext('2d') : null;
      for (let k = 0; k < count; k++) {
        const pal = [];
        for (let p = 0; p < 4; p++) {
          pal.push([dv.getUint8(off), dv.getUint8(off + 1), dv.getUint8(off + 2)]);
          off += 3;
        }
        const packedLen = (w * h) >> 2;
        if (ctx) {
          const img = ctx.createImageData(w, h);
          let pix = 0;
          for (let b = 0; b < packedLen; b++) {
            const byte = dv.getUint8(off + b);
            for (let sh = 0; sh < 8; sh += 2) {
              const ci = (byte >> sh) & 3;
              const [r, g, bl] = pal[ci];
              img.data[pix * 4] = r;
              img.data[pix * 4 + 1] = g;
              img.data[pix * 4 + 2] = bl;
              img.data[pix * 4 + 3] = ci === 0 ? 0 : 255;
              pix++;
            }
          }
          ctx.putImageData(img, 0, 0);
          urls.push(canvas.toDataURL('image/png'));
        } else {
          urls.push('');
        }
        off += packedLen;
      }
      this.seals = urls;
      this.stats.doi = urls.length;
    } catch (_) {}
  }

  async _loadDoa(url) {
    try {
      const res = await fetch(url);
      if (!res.ok) return;
      const buf = await res.arrayBuffer();
      const dv = new DataView(buf);
      const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
      if (magic !== 'DOA1') return;
      const cueCount = dv.getUint8(4);
      let off = 8;
      for (let c = 0; c < cueCount; c++) {
        let name = '';
        for (let j = 0; j < 16; j++) {
          const ch = dv.getUint8(off + j);
          if (ch) name += String.fromCharCode(ch);
        }
        off += 16;
        const nCount = dv.getUint8(off);
        off += 4;
        const notes = [];
        for (let n = 0; n < nCount; n++) {
          notes.push({
            freq:  dv.getFloat32(off, true),
            dur:   dv.getFloat32(off + 4, true),
            delay: dv.getFloat32(off + 8, true),
            gain:  dv.getFloat32(off + 12, true),
          });
          off += 16;
        }
        this.ornaments.set(name, notes);
      }
      this.stats.doa = this.ornaments.size;
    } catch (_) {}
  }

  // Bilinear spherical sample of tidal_bathymetry.geo at (lon, lat) -> [0..1]
  sampleBathymetry(lon, lat) {
    if (!this.geo) {
      return 0.5 + 0.2 * Math.cos(2 * lon) * Math.cos(lat);
    }
    const { width, height, data } = this.geo;
    const u = ((((lon % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2)) * width;
    const v = Math.max(0, Math.min(1, (lat / Math.PI) + 0.5)) * (height - 1);
    const x0 = Math.floor(u) % width;
    const x1 = (x0 + 1) % width;
    const y0 = Math.min(height - 1, Math.floor(v));
    const y1 = Math.min(height - 1, y0 + 1);
    const fx = u - Math.floor(u);
    const fy = v - Math.floor(v);
    const a = data[y0 * width + x0], b = data[y0 * width + x1];
    const c = data[y1 * width + x0], d = data[y1 * width + x1];
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
  }

  // 4D lookup in orbital_resonance.ndc -> coupling scalar (~0.6..2.8)
  sampleResonance(worldCatIdx, solarIdx, tide01, syzygyLevel) {
    if (!this.ndc) return 1.0 + syzygyLevel * 0.2;
    const [d0, d1, d2, d3] = this.ndc.dims;
    const i0 = Math.max(0, Math.min(d0 - 1, worldCatIdx | 0));
    const i1 = Math.max(0, Math.min(d1 - 1, solarIdx | 0));
    const i2 = Math.max(0, Math.min(d2 - 1, Math.floor(Math.max(0, Math.min(0.999, tide01)) * d2)));
    const i3 = Math.max(0, Math.min(d3 - 1, syzygyLevel | 0));
    const flat = (((i0 * d1 + i1) * d2 + i2) * d3) + i3;
    return this.ndc.data[flat] || 1.0;
  }

  getSealDataUrl(index) {
    if (!this.seals.length) return '';
    return this.seals[Math.abs(index | 0) % this.seals.length] || '';
  }

  getOrnamentCue(name) {
    return this.ornaments.get(name) || null;
  }

  // Render live AutoCAD R12 .dxf astrolabe plate onto a 2D canvas with optional live moon/tide overlay
  drawAstrolabe(canvas, opts = {}) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = opts.bg || 'rgba(0,10,28,0.92)';
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.52, cy = h * 0.5;
    const scale = Math.min(w, h) / 148;
    const colors = {
      PLANET_SHELL:    '#00eeff',
      LIQUID_OCEAN:    '#aa66ff',
      CORE:            '#442266',
      SYZYGY_AXIS:     'rgba(255,170,40,0.45)',
      TERMINATOR_AXIS: 'rgba(0,255,160,0.55)',
      ASTROLABE_TICKS: 'rgba(0,220,255,0.45)',
    };

    const ents = this.dxfEntities.length ? this.dxfEntities : [
      { type: 'CIRCLE', layer: 'PLANET_SHELL', x1: 0, y1: 0, r: 18 },
      { type: 'CIRCLE', layer: 'ORBIT_M1', x1: -3, y1: 0, r: 28 },
      { type: 'CIRCLE', layer: 'ORBIT_M2', x1: -8, y1: 0, r: 42 },
      { type: 'LINE',   layer: 'SYZYGY_AXIS', x1: -65, y1: 0, x2: 65, y2: 0 },
      { type: 'LINE',   layer: 'TERMINATOR_AXIS', x1: 0, y1: -55, x2: 0, y2: 55 },
    ];

    for (const e of ents) {
      ctx.save();
      const isOrbit = e.layer.startsWith('ORBIT_');
      ctx.strokeStyle = colors[e.layer] || (isOrbit ? 'rgba(130,170,255,0.28)' : 'rgba(0,220,255,0.35)');
      ctx.lineWidth = e.layer === 'PLANET_SHELL' ? 1.8 : isOrbit ? 1.0 : 1.1;
      if (e.layer === 'SYZYGY_AXIS' || e.layer === 'TERMINATOR_AXIS') ctx.setLineDash([4, 4]);
      ctx.beginPath();
      if (e.type === 'CIRCLE') {
        ctx.arc(cx + e.x1 * scale, cy - e.y1 * scale, e.r * scale, 0, Math.PI * 2);
      } else if (e.type === 'LINE') {
        ctx.moveTo(cx + e.x1 * scale, cy - e.y1 * scale);
        ctx.lineTo(cx + e.x2 * scale, cy - e.y2 * scale);
      }
      ctx.stroke();
      ctx.restore();
    }

    // ── Live Synchronized Orbital Telemetry Overlay (v4.50) ────────────────
    // 1. Live Tide Envelope Halo around Planet Shell
    const tide01 = typeof opts.tide === 'number' ? Math.max(0.05, Math.min(0.95, opts.tide)) : 0.5;
    const isSyzygy = Boolean(opts.syzygy);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, (18 + (tide01 - 0.5) * 9) * scale, 0, Math.PI * 2);
    ctx.strokeStyle = isSyzygy ? 'rgba(255,190,60,0.85)' : 'rgba(0,255,180,0.65)';
    ctx.lineWidth = isSyzygy ? 2.4 : 1.5;
    ctx.stroke();

    // 2. Syzygy Alignment Beam when 2+ moons align with star
    if (isSyzygy) {
      ctx.beginPath();
      ctx.moveTo(cx - 66 * scale, cy);
      ctx.lineTo(cx + 66 * scale, cy);
      ctx.strokeStyle = 'rgba(255,200,60,0.75)';
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }

    // 3. Synchronized Moon Azimuth Markers & Orbital Spokes
    const moonAngles = Array.isArray(opts.moons) && opts.moons.length
      ? opts.moons
      : [0.45, 2.15, 4.35];
    const moonColors = Array.isArray(opts.moonColors) && opts.moonColors.length
      ? opts.moonColors
      : ['#cc88ff', '#ffaa44', '#44ffcc', '#ff4488', '#aaffaa', '#ff8833'];
    moonAngles.forEach((ang, idx) => {
      const orbR = (27 + idx * 7.2) * scale;
      const mx = cx + Math.cos(ang) * orbR;
      const my = cy - Math.sin(ang) * orbR;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(mx, my);
      ctx.strokeStyle = 'rgba(140,180,255,0.22)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(mx, my, 3.6, 0, Math.PI * 2);
      ctx.fillStyle = moonColors[idx % moonColors.length];
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    });

    // 4. Net Gravitational Tidal Pull Vector Arrow (from MoonSystem.getTidalDirection!)
    if (opts.tidalDir && (Math.abs(opts.tidalDir.x) > 0.001 || Math.abs(opts.tidalDir.z) > 0.001)) {
      const tAng = Math.atan2(opts.tidalDir.z, opts.tidalDir.x);
      const ax = cx + Math.cos(tAng) * 34 * scale;
      const ay = cy - Math.sin(tAng) * 34 * scale;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ax, ay);
      ctx.strokeStyle = isSyzygy ? '#ffcc44' : '#00eeff';
      ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ax, ay, 2.8, 0, Math.PI * 2);
      ctx.fillStyle = isSyzygy ? '#ffcc44' : '#00eeff';
      ctx.fill();
    }
    ctx.restore();

    // Label key zones
    ctx.font = 'bold 9px Orbitron, sans-serif';
    ctx.fillStyle = '#ff6633';
    ctx.textAlign = 'right';
    ctx.fillText(opts.isGasGiant ? 'HIGH PRESS ☀' : 'BURN ZONE ☀', w - 8, cy - 6);
    ctx.fillStyle = '#4499ff';
    ctx.textAlign = 'left';
    ctx.fillText(opts.isGasGiant ? '❄ LOW PRESS' : '❄ FREEZE ZONE', 8, cy - 6);
    ctx.fillStyle = '#00ffcc';
    ctx.textAlign = 'center';
    ctx.fillText(isSyzygy ? '⚡ SYZYGY SURGE' : 'SAFE TERMINATOR', cx, 13);
    if (opts.caption) {
      ctx.fillStyle = 'rgba(136,187,221,0.75)';
      ctx.font = '8px Orbitron, sans-serif';
      ctx.fillText(opts.caption, cx, h - 6);
    }
  }
}

export const polyasset = new PolyassetRuntime();
if (typeof window !== 'undefined') window.TIDAL_POLYASSET = polyasset;
