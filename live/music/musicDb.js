// live/music/musicDb.js — Tidal Genesis (v4.00) — Calm Cosmic & Oceanic Soundtrack
// Rider-of-the-Nine-Planes Spec Music Database + 32 Douglas P. Stoothoff original soundtrack
// tracks (.opus desktop / .ogg web / .mp3 fallback) + 8 Baroque Counterpoint MIDIs (40 total)
// powered by a true polyphonic Wendy Carlos "Switched-On Bach" / "Well-Tempered Synthesizer"
// lookahead WebAudio Moog Modular synthesizer engine!

/**
 * Wendy Carlos Moog Modular Voice Presets:
 * - wave: 'moogSaw' | 'moogPulse25' | 'moogPulse12' | 'moogHollow' | 'triangle' | 'sine'
 * - detune: cents spread for dual-oscillator analog warmth (0 = single osc)
 * - sub: sub-octave triangle blend (0..0.6)
 * - fcPeak / fcSus: resonant Moog 904A lowpass cutoff multipliers relative to fundamental freq
 * - q: filter resonance
 * - atk / dec / sus / rel: ADSR envelope in seconds & sustain ratio
 * - fDec: filter envelope decay time (s)
 * - vibHz / vibCents: subtle analog pitch vibrato after onset
 * - pan: default stereo field position (-1..+1)
 * - gain: relative orchestration gain
 */
const MOOG_PATCHES = {
  // Switched-On Bach — BWV 29 Organo Obbligato (8' brilliant Moog harpsichord-organ lead!)
  moog_organo: {
    wave: 'moogPulse25', wave2: 'moogSaw', detune: 3.5, sub: 0.14,
    fcPeak: 6.2, fcSus: 2.5, q: 2.4, fDec: 0.085,
    atk: 0.004, dec: 0.10, sus: 0.62, rel: 0.075, gain: 0.92,
  },
  // BWV 29 16' sub-octave registration (warm supportive pipe foundation)
  moog_organo_sub: {
    wave: 'triangle', wave2: 'moogSaw', detune: 2.0, sub: 0.0,
    fcPeak: 2.8, fcSus: 1.8, q: 1.3, fDec: 0.12,
    atk: 0.008, dec: 0.12, sus: 0.65, rel: 0.09, gain: 0.36,
  },
  // BWV 29 4' piccolo overtone shimmer (delicate crystal harmonic sheen, never piercing!)
  moog_organo_picc: {
    wave: 'sine', wave2: 'triangle', detune: 1.5, sub: 0.0,
    fcPeak: 3.0, fcSus: 2.2, q: 0.9, fDec: 0.10,
    atk: 0.006, dec: 0.09, sus: 0.45, rel: 0.07, gain: 0.16,
  },
  // Switched-On Bach — Iconic Moog Baroque Trumpet Fanfare (Tromba I/II/III!)
  moog_brass: {
    wave: 'moogSaw', wave2: 'moogSaw', detune: 5.0, sub: 0.12,
    fcPeak: 1.9, fcSwell: 7.0, fcSus: 4.1, q: 2.2, fAtk: 0.048, fDec: 0.14,
    atk: 0.018, dec: 0.12, sus: 0.80, rel: 0.11, vibHz: 5.0, vibCents: 4.5, gain: 0.88,
  },
  // Switched-On Bach — Nasal Expressive Moog Oboe Reed
  moog_oboe: {
    wave: 'moogPulse25', wave2: null, detune: 0, sub: 0.0,
    fcPeak: 4.8, fcSus: 3.0, q: 3.1, fDec: 0.14,
    atk: 0.022, dec: 0.12, sus: 0.74, rel: 0.10, vibHz: 5.4, vibCents: 6.0, gain: 0.68,
  },
  // Warm Analog Moog String Ensemble (Violino I/II, Viola, Purcell Rondeau)
  moog_strings: {
    wave: 'moogSaw', wave2: 'moogSaw', detune: 6.5, sub: 0.08,
    fcPeak: 4.0, fcSus: 2.8, q: 1.25, fDec: 0.22,
    atk: 0.036, dec: 0.16, sus: 0.76, rel: 0.16, vibHz: 4.8, vibCents: 5.0, gain: 0.56,
  },
  // Switched-On Bach — Crisp Plucked Moog Harpsichord (BWV 29 Clave, BWV 793, Scarlatti)
  moog_harpsichord: {
    wave: 'moogPulse12', wave2: 'moogSaw', detune: 2.5, sub: 0.0,
    fcPeak: 7.8, fcSus: 1.8, q: 2.0, fDec: 0.15,
    atk: 0.003, dec: 0.26, sus: 0.28, rel: 0.065, gain: 0.78,
  },
  // Rich Woody Moog Bassoon / Cello Continuo Foundation
  moog_continuo: {
    wave: 'moogSaw', wave2: 'moogHollow', detune: 3.0, sub: 0.30,
    fcPeak: 3.6, fcSus: 1.6, q: 2.1, fDec: 0.16,
    atk: 0.010, dec: 0.14, sus: 0.68, rel: 0.10, gain: 0.78,
  },
  // Analog Moog Kettledrum / Timpani (BWV 29)
  moog_timpani: {
    isTimpani: true,
    wave: 'sine', wave2: 'triangle',
    atk: 0.004, dec: 0.65, sus: 0.02, rel: 0.22, gain: 1.10,
  },
  // Well-Tempered Synthesizer — Soprano Singing Pulse-Flute / Vocal Formant (BWV 1087 V1)
  moog_wts_lead: {
    wave: 'moogPulse25', wave2: 'triangle', detune: 3.0, sub: 0.0,
    fcPeak: 4.6, fcSus: 2.9, q: 2.3, fDec: 0.16,
    atk: 0.018, dec: 0.14, sus: 0.78, rel: 0.12, vibHz: 5.2, vibCents: 5.5, gain: 0.88,
  },
  // Well-Tempered Synthesizer — Alto Moog Clavinet-Harpsichord (BWV 1087 V2)
  moog_wts_clav: {
    wave: 'moogPulse12', wave2: 'moogPulse25', detune: 3.0, sub: 0.0,
    fcPeak: 6.8, fcSus: 2.1, q: 2.4, fDec: 0.14,
    atk: 0.004, dec: 0.22, sus: 0.42, rel: 0.08, gain: 0.80,
  },
  // Well-Tempered Synthesizer — Velvety Moog French Horn / Cello Ground (BWV 1087 V3)
  moog_wts_horn: {
    wave: 'moogSaw', wave2: 'triangle', detune: 4.0, sub: 0.18,
    fcPeak: 3.4, fcSus: 2.1, q: 1.9, fDec: 0.18,
    atk: 0.022, dec: 0.16, sus: 0.76, rel: 0.14, gain: 0.86,
  },
  // Well-Tempered Synthesizer — Woody Hollow Moog Clarinet / Bassoon (BWV 1087 V4)
  moog_wts_clarinet: {
    wave: 'moogHollow', wave2: 'triangle', detune: 2.5, sub: 0.16,
    fcPeak: 3.2, fcSus: 1.9, q: 2.0, fDec: 0.15,
    atk: 0.016, dec: 0.14, sus: 0.72, rel: 0.12, gain: 0.84,
  },
  // Well-Tempered Synthesizer — Shimmering Moog Celesta / Lute-Harp (BWV 1087 V5 & BWV 1000)
  moog_wts_lute: {
    wave: 'moogPulse25', wave2: 'triangle', detune: 2.0, sub: 0.0,
    fcPeak: 6.0, fcSus: 1.7, q: 1.8, fDec: 0.20,
    atk: 0.004, dec: 0.34, sus: 0.24, rel: 0.12, gain: 0.82,
  },
  // Well-Tempered Synthesizer — Deep Resonant Moog Pedal Sub-Bass (BWV 1087 V6)
  moog_wts_bass: {
    wave: 'moogSaw', wave2: 'triangle', detune: 3.5, sub: 0.40,
    fcPeak: 2.8, fcSus: 1.4, q: 2.2, fDec: 0.18,
    atk: 0.014, dec: 0.16, sus: 0.74, rel: 0.14, gain: 0.90,
  },
};

const _waveBankCache = new WeakMap();
const _reverbIrCache = new WeakMap();

function getMoogWaves(ctx) {
  let bank = _waveBankCache.get(ctx);
  if (bank) return bank;
  const make = (fn, n = 28) => {
    const real = new Float32Array(n + 1);
    const imag = new Float32Array(n + 1);
    for (let k = 1; k <= n; k++) {
      const [r, im] = fn(k, n);
      // Gentle Gibbs-free analog roll-off (authentic Moog VCO warmth!)
      const roll = Math.cos((Math.PI * 0.46 * (k - 1)) / n);
      real[k] = r * roll;
      imag[k] = im * roll;
    }
    return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  };
  bank = {
    moogSaw:     make((k) => [0, 1 / k], 28),
    moogPulse25: make((k) => [0, (2 / (k * Math.PI)) * Math.sin(k * Math.PI * 0.25)], 28),
    moogPulse12: make((k) => [0, (2 / (k * Math.PI)) * Math.sin(k * Math.PI * 0.13)], 32),
    moogHollow:  make((k) => [0, (k % 2 === 1) ? (1 / Math.pow(k, 1.08)) : (0.14 / (k * k))], 24),
  };
  _waveBankCache.set(ctx, bank);
  return bank;
}

function getAnalogReverbIR(ctx) {
  let ir = _reverbIrCache.get(ctx);
  if (ir) return ir;
  const sr = ctx.sampleRate || 44100;
  const dur = 1.45;
  const len = Math.floor(sr * dur);
  ir = ctx.createBuffer(2, len, sr);
  // Deterministic PRNG for warm studio EMT-140 plate/hall tail (Wendy Carlos 1968-69 studio reverb!)
  let seed = 0x517cc1b7;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return (seed / 0xffffffff) * 2 - 1;
  };
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      // Subtle 14ms pre-delay + smooth exponential decay + warm analog high-cut
      const env = t < 0.014 ? (t / 0.014) * 0.35 : Math.exp(-3.1 * (t - 0.014));
      const raw = rnd() * env;
      lp = lp * 0.72 + raw * 0.28;
      d[i] = lp * 0.45;
    }
  }
  _reverbIrCache.set(ctx, ir);
  return ir;
}

function resolveVoiceSpec(synthPreset, ev) {
  const name = (ev.trackName || '').toLowerCase();
  const note = ev.note;
  const trk = ev.track;

  // 1. Switched-On Bach — J.S. Bach Sinfonia in D major, BWV 29 ("Wir danken dir, Gott")
  if (synthPreset === 'switched_on_bach_29') {
    if (trk === 12 || name.includes('timpani') || ev.prog === 47) {
      return { patch: 'moog_timpani', pan: 0.0, scale: 1.05 };
    }
    if (trk === 13 || name.includes('tromba')) return { patch: 'moog_brass', pan: -0.56, scale: 0.92 };
    if (trk === 14 || name === 'sinfonia')     return { patch: 'moog_brass', pan:  0.00, scale: 0.86 };
    if (trk === 15 || name.includes('bwv 29')) return { patch: 'moog_brass', pan:  0.56, scale: 0.88 };
    if (trk === 3  || name.includes('organo')) return { patch: 'moog_organo', pan: -0.10, scale: 1.02 };
    if (trk === 2  || name.includes('olaso'))  return { patch: 'moog_organo_sub', pan: 0.12, scale: 0.85 };
    if (trk === 1)                             return { patch: 'moog_organo_picc', pan: -0.22, scale: 0.80 };
    if (trk === 5  || name.includes('clave'))  return { patch: 'moog_harpsichord', pan: 0.26, scale: 0.62 };
    if (trk === 4  || name.includes('manual')) return { patch: 'moog_continuo', pan: -0.14, scale: 0.72 };
    if (trk === 11 || name.includes('continuo')) return { patch: 'moog_continuo', pan: 0.10, scale: 0.82 };
    if (trk === 6  || name.includes('oboe i')) return { patch: 'moog_oboe', pan: -0.46, scale: 0.74 };
    if (trk === 7  || name.includes('oboe'))   return { patch: 'moog_oboe', pan:  0.46, scale: 0.72 };
    if (trk === 8)                             return { patch: 'moog_strings', pan: -0.34, scale: 0.42 };
    if (trk === 9)                             return { patch: 'moog_strings', pan:  0.34, scale: 0.42 };
    if (trk === 10 || name.includes('viola'))  return { patch: 'moog_strings', pan:  0.04, scale: 0.62 };
    return { patch: 'moog_strings', pan: 0.0, scale: 0.65 };
  }

  // 2. The Well-Tempered Synthesizer — J.S. Bach 14 Canons on the Goldberg Ground, BWV 1087 (6-Voice Polyphony!)
  if (synthPreset === 'well_tempered_1087') {
    const voices = [
      { patch: 'moog_wts_lead',     pan: -0.42, scale: 0.96 }, // trk 1 (ch 0) Soprano Canon
      { patch: 'moog_wts_clav',     pan:  0.42, scale: 0.90 }, // trk 2 (ch 1) Alto Canon
      { patch: 'moog_wts_horn',     pan: -0.18, scale: 0.96 }, // trk 3 (ch 2) Goldberg Ground Tenor/Bass
      { patch: 'moog_wts_clarinet', pan:  0.18, scale: 0.94 }, // trk 4 (ch 3) Counter-Canon
      { patch: 'moog_wts_lute',     pan: -0.58, scale: 0.92 }, // trk 5 (ch 4) 5th Canon Voice
      { patch: 'moog_wts_bass',     pan:  0.58, scale: 0.95 }, // trk 6 (ch 5) 6th Pedal Bass Canon
    ];
    return voices[ev.ch % voices.length];
  }

  // 3. Switched-On Bach — BWV 793 Sinfonia No. 7 in E minor (3-Part Invention — Register-Split Counterpoint!)
  if (synthPreset === 'switched_on_bach_793') {
    if (note >= 67) return { patch: 'moog_organo',   pan: -0.34, scale: 0.96 };
    if (note >= 54) return { patch: 'moog_wts_clav', pan:  0.34, scale: 0.90 };
    return                 { patch: 'moog_continuo', pan:  0.00, scale: 0.95 };
  }

  // 4. Well-Tempered Lute Fugue — BWV 1000 (4-Voice Polyphonic Lute/Moog Counterpoint!)
  if (synthPreset === 'wts_lute') {
    const voices = [
      { patch: 'moog_wts_lute',     pan: -0.38, scale: 0.96 },
      { patch: 'moog_wts_clav',     pan:  0.38, scale: 0.88 },
      { patch: 'moog_continuo',     pan: -0.16, scale: 0.92 },
      { patch: 'moog_wts_lead',     pan:  0.22, scale: 0.88 },
    ];
    return voices[ev.ch % voices.length];
  }

  // 5. Well-Tempered Strings & Brass — Purcell Abdelazer Rondeau, Z.570/2 (5-Voice Ensemble)
  if (synthPreset === 'well_tempered_strings') {
    if (name.includes('cello') || ev.ch === 3)     return { patch: 'moog_continuo', pan:  0.00, scale: 0.98 };
    if (name.includes('viola') || ev.ch === 2)     return { patch: 'moog_wts_horn', pan:  0.14, scale: 0.84 };
    if (name.includes('violin i') && !name.includes('ii')) return { patch: 'moog_brass', pan: -0.38, scale: 0.84 };
    if (name.includes('violin iii') || ev.ch === 4) return { patch: 'moog_strings', pan: -0.18, scale: 0.82 };
    return { patch: 'moog_strings', pan: 0.38, scale: 0.84 };
  }

  // 6. Switched-On Scarlatti — Register-Split Stereo Moog Harpsichord & Lute-Stop
  if (note >= 68) return { patch: 'moog_harpsichord', pan: -0.32, scale: 0.94 };
  if (note >= 52) return { patch: 'moog_wts_clav',    pan:  0.32, scale: 0.88 };
  return                 { patch: 'moog_continuo',    pan:  0.00, scale: 0.92 };
}

export class MidiSynth {
  static parseVarLen(buf, pos) {
    let val = 0, b = 0;
    let guard = 0;
    do {
      if (pos >= buf.length || guard++ > 5) break;
      b = buf[pos++];
      val = (val << 7) | (b & 0x7f);
    } while (b & 0x80);
    return { val, pos };
  }

  /**
   * Standard MIDI File (SMF 0 & SMF 1) Parser:
   * - Strictly preserves Running Status across meta (0xFF) & sysex (0xF0/0xF7) events!
   * - Builds an exact piecewise-linear multi-track Tempo Map!
   * - Pre-pairs NoteOn/NoteOff per (track, channel, note) so overlapping channels NEVER kill each other!
   * - Trims leading silence down to 0.08s so every piece begins immediately!
   */
  static parseMidi(buf, tempoScale = 1.0, trackMode = 'merge', canonIdx = 0) {
    const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
    if (u8.length < 14) return null;
    const u16 = (p) => (u8[p] << 8) | u8[p + 1];
    const u32 = (p) => ((u8[p] << 24) | (u8[p + 1] << 16) | (u8[p + 2] << 8) | u8[p + 3]) >>> 0;
    if (u32(0) !== 0x4d546864) return null;

    const format = u16(8);
    const numTracks = u16(10);
    const rawDiv = u16(12);
    const isSmpte = (rawDiv & 0x8000) !== 0;
    const division = isSmpte ? 480 : Math.max(1, rawDiv);
    const tempoEvents = [];
    const parsedTracks = [];

    let pos = 14;
    for (let t = 0; t < numTracks; t++) {
      if (pos + 8 > u8.length) break;
      if (u32(pos) !== 0x4d54726b) {
        // Skip unknown chunk safely
        const skipLen = u32(pos + 4);
        pos += 8 + skipLen;
        continue;
      }
      const len = u32(pos + 4);
      pos += 8;
      const end = Math.min(u8.length, pos + len);
      const events = [];
      let absTick = 0;
      let runStatus = 0;
      let trackName = '';
      const chProg = new Int16Array(16);

      while (pos < end) {
        const dt = MidiSynth.parseVarLen(u8, pos);
        pos = dt.pos;
        absTick += dt.val;
        if (pos >= end) break;

        let st = u8[pos];
        if (st & 0x80) {
          pos++;
          if (st < 0xf0) runStatus = st; // CRITICAL SMF SPEC: only channel voice messages set running status!
        } else {
          st = runStatus;
        }
        if (st === 0) { pos++; continue; }

        const hi = st & 0xf0;
        const ch = st & 0x0f;
        if (hi === 0x80 || hi === 0x90) {
          if (pos + 2 > end) break;
          const note = u8[pos++];
          const vel = u8[pos++];
          events.push({
            tick: absTick,
            type: (hi === 0x90 && vel > 0) ? 'noteOn' : 'noteOff',
            track: t,
            ch,
            note,
            vel,
            prog: chProg[ch],
          });
        } else if (hi === 0xa0 || hi === 0xb0 || hi === 0xe0) {
          pos += 2;
        } else if (hi === 0xc0) {
          if (pos < end) chProg[ch] = u8[pos++];
        } else if (hi === 0xd0) {
          pos += 1;
        } else if (st === 0xff) {
          if (pos >= end) break;
          const meta = u8[pos++];
          const ml = MidiSynth.parseVarLen(u8, pos);
          pos = ml.pos;
          if (meta === 0x51 && ml.val === 3 && pos + 3 <= end) {
            const uspb = (u8[pos] << 16) | (u8[pos + 1] << 8) | u8[pos + 2];
            if (uspb > 50000 && uspb < 5000000) tempoEvents.push({ tick: absTick, uspb });
          } else if (meta === 0x03 && ml.val > 0 && !trackName) {
            let s = '';
            const lim = Math.min(end, pos + ml.val);
            for (let k = pos; k < lim; k++) s += String.fromCharCode(u8[k]);
            trackName = s.trim();
          }
          pos += ml.val;
        } else if (st === 0xf0 || st === 0xf7) {
          const sl = MidiSynth.parseVarLen(u8, pos);
          pos = sl.pos + sl.val;
        } else {
          pos++;
        }
      }
      parsedTracks.push({ index: t, name: trackName, events });
      pos = end;
    }

    // Build exact piecewise-linear Tempo Map
    tempoEvents.sort((a, b) => a.tick - b.tick);
    const tMap = [];
    let accSec = 0;
    let prevTick = 0;
    let curUspb = (tempoEvents.length && tempoEvents[0].tick === 0) ? tempoEvents[0].uspb : 500000;
    const scale = Math.max(0.25, Number(tempoScale) || 1.0);
    tMap.push({ tick: 0, sec: 0, secPerTick: (curUspb / 1e6 / division) / scale });
    for (const te of tempoEvents) {
      if (te.tick > prevTick) {
        accSec += (te.tick - prevTick) * ((curUspb / 1e6 / division) / scale);
        prevTick = te.tick;
      }
      curUspb = te.uspb;
      const spt = (curUspb / 1e6 / division) / scale;
      if (tMap[tMap.length - 1].tick === te.tick) {
        tMap[tMap.length - 1].sec = accSec;
        tMap[tMap.length - 1].secPerTick = spt;
      } else {
        tMap.push({ tick: te.tick, sec: accSec, secPerTick: spt });
      }
    }

    const tickToSec = (tk) => {
      let lo = 0, hi = tMap.length - 1;
      while (lo < hi) {
        const mid = (lo + hi + 1) >> 1;
        if (tMap[mid].tick <= tk) lo = mid; else hi = mid - 1;
      }
      const seg = tMap[lo];
      return seg.sec + (tk - seg.tick) * seg.secPerTick;
    };

    // Select tracks (default: 'merge' ALL tracks for full polyphony!)
    let selectedTracks = parsedTracks;
    if (trackMode === 'sequential') {
      const nt = parsedTracks.filter((tr) => tr.events.some((e) => e.type === 'noteOn'));
      if (nt.length) selectedTracks = [nt[canonIdx % nt.length]];
    }

    // Pair NoteOn / NoteOff strictly per (track, ch, note) to prevent channel collisions & hung notes
    const notes = [];
    for (const tr of selectedTracks) {
      const open = new Map();
      for (const ev of tr.events) {
        if (ev.ch === 9) continue; // skip GM percussion channel if unused
        const sec = tickToSec(ev.tick);
        const k = `${ev.ch}_${ev.note}`;
        if (ev.type === 'noteOn') {
          if (open.has(k)) {
            const prev = open.get(k);
            prev.dur = Math.max(0.045, Math.min(5.0, sec - prev.start));
            notes.push(prev);
          }
          open.set(k, {
            start: sec,
            dur: 0.45,
            track: tr.index,
            trackName: tr.name,
            ch: ev.ch,
            note: ev.note,
            vel: ev.vel,
            prog: ev.prog,
          });
        } else if (ev.type === 'noteOff') {
          if (open.has(k)) {
            const prev = open.get(k);
            prev.dur = Math.max(0.045, Math.min(5.5, sec - prev.start));
            notes.push(prev);
            open.delete(k);
          }
        }
      }
      for (const rem of open.values()) {
        rem.dur = Math.max(0.12, Math.min(1.8, rem.dur));
        notes.push(rem);
      }
    }

    notes.sort((a, b) => a.start - b.start || a.track - b.track || a.note - b.note);

    // Trim leading silence cleanly down to 0.08s so music begins immediately!
    let trimSec = 0;
    if (notes.length > 0 && notes[0].start > 0.12) {
      trimSec = notes[0].start - 0.08;
      for (const n of notes) n.start = Math.max(0.02, n.start - trimSec);
    }

    let duration = 0;
    for (const n of notes) {
      const endT = n.start + n.dur;
      if (endT > duration) duration = endT;
    }

    return {
      format,
      division,
      trackCount: parsedTracks.length,
      noteTrackCount: parsedTracks.filter((tr) => tr.events.some((e) => e.type === 'noteOn')).length,
      tempoCount: tMap.length,
      trimSec,
      duration,
      notes,
    };
  }

  static midiFreq(note) { return 440 * Math.pow(2, (note - 69) / 12); }
  static _canonCursors = {};
  static _parsedCache = new Map();

  constructor(key, url, volume = 0.34, tempoScale = 1.0, trackMode = 'merge', canonNames = null, synthPreset = 'switched_on_harpsichord', sharedCtxProvider = null) {
    this.key = key;
    this.url = url;
    this.volume = volume;
    this.tempoScale = tempoScale;
    this.trackMode = trackMode || 'merge';
    this.canonNames = canonNames;
    this.synthPreset = synthPreset || 'switched_on_harpsichord';
    this._sharedCtxProvider = sharedCtxProvider;
    this._canonIdx = MidiSynth._canonCursors[key] || 0;

    this._ctx = null;
    this._ownsCtx = false;
    this._masterGain = null;
    this._dryBus = null;
    this._wetBus = null;
    this._reverb = null;
    this._comp = null;
    this._active = false;
    this._schedTimer = null;
    this._parsed = null;
    this._cursor = 0;
    this._songStartCtxTime = 0;
    this._liveVoices = new Set();
    this._unlockHandler = null;
  }

  _buildAudioGraph(ctx, masterVol) {
    const master = ctx.createGain();
    master.gain.value = Math.max(0, Math.min(1.2, masterVol));

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 12;
    comp.ratio.value = 4.2;
    comp.attack.value = 0.004;
    comp.release.value = 0.14;

    const dry = ctx.createGain();
    dry.gain.value = 0.86;

    const wet = ctx.createGain();
    wet.gain.value = 0.24;

    const reverb = ctx.createConvolver();
    reverb.buffer = getAnalogReverbIR(ctx);

    dry.connect(comp);
    reverb.connect(wet);
    wet.connect(comp);
    comp.connect(master);
    master.connect(ctx.destination);

    return { master, comp, dry, wet, reverb };
  }

  _triggerMoogVoice(ctx, bus, ev, startTime, voicePool = null) {
    const spec = resolveVoiceSpec(this.synthPreset, ev);
    const patch = MOOG_PATCHES[spec.patch] || MOOG_PATCHES.moog_harpsichord;
    const freq = MidiSynth.midiFreq(ev.note);
    if (!Number.isFinite(freq) || freq < 20 || freq > 14000) return;

    const velNorm = Math.pow(Math.max(0.18, Math.min(1, (ev.vel || 96) / 127)), 0.72);
    // Gentle pitch-register loudness compensation (keeps high register sweet & bass warm)
    const regComp = ev.note > 84 ? Math.max(0.55, 1 - (ev.note - 84) * 0.032) : (ev.note < 46 ? 1.12 : 1.0);
    const amp = 0.155 * velNorm * regComp * (patch.gain || 0.8) * (spec.scale || 1.0);
    const dur = Math.max(0.045, Math.min(4.8, ev.dur));
    const t0 = Math.max(ctx.currentTime + 0.002, startTime);
    const tOff = t0 + dur;
    const rel = patch.rel || 0.09;
    const tEnd = tOff + rel + 0.04;

    const nodes = [];
    const env = ctx.createGain();
    nodes.push(env);

    // Stereo panning (Wendy Carlos classic wide multi-track stereo imaging!)
    let outNode = env;
    if (typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-0.85, Math.min(0.85, spec.pan || 0)), t0);
      env.connect(panner);
      outNode = panner;
      nodes.push(panner);
    }
    outNode.connect(bus.dry);
    outNode.connect(bus.reverb);

    // Special path: Analog Moog Kettledrum / Timpani!
    if (patch.isTimpani) {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      o1.type = 'sine';
      o2.type = 'triangle';
      o1.frequency.setValueAtTime(freq * 1.15, t0);
      o1.frequency.exponentialRampToValueAtTime(freq, t0 + 0.032);
      o2.frequency.setValueAtTime(freq * 1.50, t0);
      o2.frequency.exponentialRampToValueAtTime(freq * 1.48, t0 + 0.06);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(freq * 5.2, t0);
      flt.frequency.exponentialRampToValueAtTime(Math.max(90, freq * 1.6), t0 + 0.28);
      flt.Q.value = 1.4;
      const g2 = ctx.createGain();
      g2.gain.value = 0.35;
      o1.connect(flt); o2.connect(g2); g2.connect(flt); flt.connect(env);

      const tStop = t0 + 0.85;
      env.gain.setValueAtTime(0.0001, t0);
      env.gain.linearRampToValueAtTime(amp * 1.35, t0 + 0.005);
      env.gain.exponentialRampToValueAtTime(0.0001, tStop);
      o1.start(t0); o2.start(t0);
      o1.stop(tStop + 0.02); o2.stop(tStop + 0.02);
      nodes.push(o1, o2, flt, g2);
      if (voicePool) {
        const entry = { tEnd: tStop + 0.02, stop: () => { try { o1.stop(); o2.stop(); env.disconnect(); } catch (_) {} } };
        voicePool.add(entry);
        o1.onended = () => { voicePool.delete(entry); try { nodes.forEach((n) => n.disconnect()); } catch (_) {} };
      }
      return;
    }

    const waves = getMoogWaves(ctx);
    const applyWave = (osc, wName) => {
      if (waves[wName]) osc.setPeriodicWave(waves[wName]);
      else osc.type = wName || 'sawtooth';
    };

    // Resonant Moog 904A-style 24dB/oct Lowpass Filter with Filter Envelope!
    const flt = ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.Q.value = patch.q || 1.8;
    const clampHz = (hz) => Math.max(95, Math.min(13500, hz));
    if (patch.fcSwell) {
      // Brass filter swell (classic Switched-On Bach trumpet attack!)
      flt.frequency.setValueAtTime(clampHz(freq * patch.fcPeak), t0);
      flt.frequency.exponentialRampToValueAtTime(clampHz(freq * patch.fcSwell), t0 + (patch.fAtk || 0.045));
      flt.frequency.exponentialRampToValueAtTime(clampHz(freq * patch.fcSus), t0 + (patch.fAtk || 0.045) + (patch.fDec || 0.14));
    } else {
      flt.frequency.setValueAtTime(clampHz(freq * (patch.fcPeak || 5.0)), t0);
      flt.frequency.exponentialRampToValueAtTime(clampHz(freq * (patch.fcSus || 2.0)), t0 + (patch.fDec || 0.14));
    }
    flt.connect(env);
    nodes.push(flt);

    const oscs = [];
    const o1 = ctx.createOscillator();
    applyWave(o1, patch.wave);
    o1.frequency.setValueAtTime(freq, t0);
    if (patch.detune) o1.detune.setValueAtTime(-patch.detune, t0);
    o1.connect(flt);
    oscs.push(o1);
    nodes.push(o1);

    if (patch.wave2) {
      const o2 = ctx.createOscillator();
      applyWave(o2, patch.wave2);
      o2.frequency.setValueAtTime(freq, t0);
      if (patch.detune) o2.detune.setValueAtTime(patch.detune, t0);
      const g2 = ctx.createGain();
      g2.gain.value = 0.62;
      o2.connect(g2);
      g2.connect(flt);
      oscs.push(o2);
      nodes.push(o2, g2);
    }

    if (patch.sub && patch.sub > 0 && freq > 75) {
      const oSub = ctx.createOscillator();
      oSub.type = 'triangle';
      oSub.frequency.setValueAtTime(freq * 0.5, t0);
      const gSub = ctx.createGain();
      gSub.gain.value = patch.sub;
      oSub.connect(gSub);
      gSub.connect(flt);
      oscs.push(oSub);
      nodes.push(oSub, gSub);
    }

    // Subtle analog pitch vibrato on sustained brass/oboe/string/lead notes
    if (patch.vibHz && patch.vibCents && dur >= 0.24) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(patch.vibHz, t0);
      lfoGain.gain.setValueAtTime(0.001, t0);
      lfoGain.gain.linearRampToValueAtTime(patch.vibCents, t0 + Math.min(0.18, dur * 0.45));
      lfo.connect(lfoGain);
      oscs.forEach((o) => lfoGain.connect(o.detune));
      lfo.start(t0);
      lfo.stop(tEnd);
      nodes.push(lfo, lfoGain);
    }

    // Crisp Analog ADSR Amplitude Envelope
    const atk = Math.min(patch.atk || 0.008, dur * 0.35);
    const dec = patch.dec || 0.12;
    const susAmp = Math.max(0.0002, amp * (patch.sus ?? 0.65));
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(amp, t0 + atk);
    if (t0 + atk + dec < tOff) {
      env.gain.exponentialRampToValueAtTime(susAmp, t0 + atk + dec);
      env.gain.setValueAtTime(susAmp, tOff);
    } else {
      env.gain.exponentialRampToValueAtTime(Math.max(susAmp, amp * 0.5), tOff);
    }
    env.gain.exponentialRampToValueAtTime(0.0001, tOff + rel);

    oscs.forEach((o) => { o.start(t0); o.stop(tEnd); });

    if (voicePool) {
      const entry = {
        tEnd,
        stop: () => {
          try {
            const now = ctx.currentTime;
            env.gain.cancelScheduledValues(now);
            env.gain.setTargetAtTime(0.0001, now, 0.015);
            oscs.forEach((o) => { try { o.stop(now + 0.05); } catch (_) {} });
          } catch (_) {}
        },
      };
      voicePool.add(entry);
      o1.onended = () => {
        voicePool.delete(entry);
        try { nodes.forEach((n) => n.disconnect()); } catch (_) {}
      };
    }
  }

  /**
   * Offline WebAudio PCM Renderer (for live browser E2E verification & audio diagnostics):
   * Renders [offsetSec .. offsetSec + renderSec] into real float PCM and reports RMS, peak, and polyphony!
   */
  static async renderOfflineSegment(buf, opts = {}) {
    const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
    if (!OfflineCtx) throw new Error('OfflineAudioContext unavailable');
    const parsed = MidiSynth.parseMidi(buf, opts.tempoScale || 1.0, opts.trackMode || 'merge', 0);
    if (!parsed || !parsed.notes.length) throw new Error('MIDI parse yielded 0 notes');

    const offsetSec = opts.offsetSec || 0;
    const renderSec = opts.renderSec || 3.5;
    const sampleRate = opts.sampleRate || 22050;
    const octx = new OfflineCtx(2, Math.ceil(sampleRate * renderSec), sampleRate);
    const synth = new MidiSynth(opts.key || 'test', '', opts.volume ?? 0.42, opts.tempoScale || 1.0, opts.trackMode || 'merge', null, opts.synthPreset || 'switched_on_bach_29');
    const bus = synth._buildAudioGraph(octx, opts.volume ?? 0.42);

    const winNotes = parsed.notes.filter((n) => n.start + n.dur > offsetSec && n.start < offsetSec + renderSec);
    // Compute exact peak simultaneous polyphony across the rendered window
    const edges = [];
    for (const n of winNotes) {
      const s = Math.max(0, n.start - offsetSec);
      const e = Math.min(renderSec, (n.start + n.dur) - offsetSec);
      edges.push([s, 1], [e, -1]);
      if (n.start >= offsetSec - 0.02) {
        synth._triggerMoogVoice(octx, bus, n, Math.max(0.005, n.start - offsetSec), null);
      }
    }
    edges.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    let curPoly = 0, maxPoly = 0;
    for (const [, d] of edges) { curPoly += d; if (curPoly > maxPoly) maxPoly = curPoly; }

    const rendered = await octx.startRendering();
    const L = rendered.getChannelData(0);
    const R = rendered.getChannelData(1);
    let sumSq = 0, peak = 0;
    for (let i = 0; i < L.length; i++) {
      const vL = L[i], vR = R[i];
      sumSq += 0.5 * (vL * vL + vR * vR);
      const p = Math.max(Math.abs(vL), Math.abs(vR));
      if (p > peak) peak = p;
    }
    const rms = Math.sqrt(sumSq / Math.max(1, L.length));
    return {
      totalNotes: parsed.notes.length,
      noteTrackCount: parsed.noteTrackCount,
      firstNoteSec: parsed.notes[0].start,
      durationSec: parsed.duration,
      windowNotes: winNotes.length,
      maxPolyphony: maxPoly,
      rms: Number(rms.toFixed(5)),
      peak: Number(peak.toFixed(5)),
    };
  }

  _scheduleAhead() {
    if (!this._active || !this._ctx || !this._parsed || !this._dryBus) return;
    if (this._ctx.state === 'suspended') {
      this._ctx.resume().catch(() => {});
      // Keep songStart aligned while suspended so we start cleanly from beat 1 on unlock!
      if (this._cursor === 0) this._songStartCtxTime = this._ctx.currentTime + 0.06;
      return;
    }

    const now = this._ctx.currentTime;
    const lookahead = 0.32;
    const notes = this._parsed.notes;
    const bus = { dry: this._dryBus, reverb: this._reverb };

    // Clean stale voice references and cap active polyphony to 40 for smooth CPU headroom
    while (this._cursor < notes.length) {
      const ev = notes[this._cursor];
      const evTime = this._songStartCtxTime + ev.start;
      if (evTime > now + lookahead) break;
      this._cursor++;
      // Skip notes far in the past (e.g., if browser tab was backgrounded)
      if (evTime + ev.dur < now - 0.05) continue;

      if (this._liveVoices.size >= 40) {
        const oldest = this._liveVoices.values().next().value;
        if (oldest) { oldest.stop(); this._liveVoices.delete(oldest); }
      }
      this._triggerMoogVoice(this._ctx, bus, ev, Math.max(now + 0.005, evTime), this._liveVoices);
    }

    // Seamless loop after piece completes
    if (this._cursor >= notes.length && now > this._songStartCtxTime + this._parsed.duration + 1.4) {
      this._cursor = 0;
      this._songStartCtxTime = now + 0.15;
    }
  }

  play() {
    if (this._active) return;
    this._active = true;

    const loadBuf = MidiSynth._parsedCache.has(this.url)
      ? Promise.resolve(MidiSynth._parsedCache.get(this.url))
      : fetch(this.url).then((r) => {
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          return r.arrayBuffer();
        }).then((buf) => {
          MidiSynth._parsedCache.set(this.url, buf);
          return buf;
        });

    loadBuf.then((buf) => {
      if (!this._active) return;
      const parsed = MidiSynth.parseMidi(buf, this.tempoScale, this.trackMode, this._canonIdx);
      if (!parsed || !parsed.notes.length) return;
      this._parsed = parsed;

      let ctx = this._sharedCtxProvider ? this._sharedCtxProvider() : null;
      if (ctx) {
        this._ownsCtx = false;
      } else {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return;
        ctx = new Ctx();
        this._ownsCtx = true;
      }
      this._ctx = ctx;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
        // Guarantee instant resume on next user interaction if autoplay was blocked
        if (typeof document !== 'undefined' && !this._unlockHandler) {
          this._unlockHandler = () => {
            if (this._ctx && this._ctx.state === 'suspended') this._ctx.resume().catch(() => {});
          };
          document.addEventListener('pointerdown', this._unlockHandler, { passive: true });
          document.addEventListener('keydown', this._unlockHandler, { passive: true });
        }
      }

      const graph = this._buildAudioGraph(ctx, this.volume);
      this._masterGain = graph.master;
      this._comp = graph.comp;
      this._dryBus = graph.dry;
      this._wetBus = graph.wet;
      this._reverb = graph.reverb;

      this._cursor = 0;
      this._songStartCtxTime = ctx.currentTime + 0.06;
      this._scheduleAhead();
      this._schedTimer = setInterval(() => this._scheduleAhead(), 40);
    }).catch(() => {});
  }

  stop() {
    this._active = false;
    if (this._schedTimer) { clearInterval(this._schedTimer); this._schedTimer = null; }
    if (this._unlockHandler && typeof document !== 'undefined') {
      document.removeEventListener('pointerdown', this._unlockHandler);
      document.removeEventListener('keydown', this._unlockHandler);
      this._unlockHandler = null;
    }
    for (const v of this._liveVoices) v.stop();
    this._liveVoices.clear();
    if (this._masterGain && this._ctx) {
      try {
        const now = this._ctx.currentTime;
        this._masterGain.gain.cancelScheduledValues(now);
        this._masterGain.gain.setTargetAtTime(0.0001, now, 0.02);
        const mg = this._masterGain, cp = this._comp, dr = this._dryBus, wt = this._wetBus, rv = this._reverb;
        setTimeout(() => {
          try { mg.disconnect(); cp.disconnect(); dr.disconnect(); wt.disconnect(); rv.disconnect(); } catch (_) {}
        }, 90);
      } catch (_) {}
    }
    this._masterGain = null; this._comp = null; this._dryBus = null; this._wetBus = null; this._reverb = null;
    if (this._ownsCtx && this._ctx) {
      try { this._ctx.close(); } catch (_) {}
    }
    this._ctx = null;
    this._ownsCtx = false;
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1.2, v));
    if (this._masterGain && this._ctx) {
      this._masterGain.gain.setTargetAtTime(this.volume, this._ctx.currentTime, 0.04);
    }
  }
}

export const MUSIC_DB = [
  {"key": "titlebgm", "url": "assets/music/titlebgm.mp3", "serial": "0983", "remaster": "", "release_no": 413, "release_number": "CDXIII", "title_label": "Gloomtide Abyssal", "album": "Тврьдо / Tvrido", "spotify": "https://open.spotify.com/track/0S9VWRdzGPyZxlWq2mmFzK", "soundcloud": "https://soundcloud.com/doug-stoothoff/gloomtide-abyssal", "tidal": "http://www.tidal.com/track/435167261", "amazon": "https://www.amazon.com/dp/B0F88J1TQ3?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/gloomtide-abyssal-submission-for-weekly-note-composing/1813691819?i=1813691820&app=music&ls=1"},
  {"key": "hi-entry-bgm", "url": "assets/music/hi-entry-bgm.mp3", "serial": "0961", "remaster": "", "release_no": 391, "release_number": "CCCXCI", "title_label": "Halcyon Serenity", "album": "SamāššEšrā", "spotify": "https://open.spotify.com/track/28SBb88auGLqAlPyGvnDAg", "soundcloud": "https://soundcloud.com/doug-stoothoff/palimpsest-of-fallen-hegemony-02-halcyon-serenity", "tidal": "http://www.tidal.com/track/422826732", "amazon": "https://music.amazon.com/albums/B0DZVZVB6T/?trackAsin=B0DZVZ39YF&do=play&ref=dm_ff_amazonmusic_3p", "apple": "https://geo.music.apple.com/us/album/palimpsest-of-fallen-hegemony-halcyon-serenity/1805368293?i=1805368296&app=music&ls=1"},
  {"key": "bgm01", "url": "assets/music/bgm01.mp3", "serial": "1014", "remaster": "", "release_no": 444, "release_number": "CDXLIV", "title_label": "Jökulhlaup Whisper at the Basalt Brink", "album": "Weekly Note Composing Jam #29", "spotify": "https://open.spotify.com/track/6Bi1z16LxMNjOXjPpJ1WVw", "soundcloud": "https://soundcloud.com/doug-stoothoff/jokulhlaup-whisper-at-the-basalt-brink-submission-for-weekly-note-composing-jam-29-hosted-by-emscottish-for-itchio-august-2025", "tidal": "http://www.tidal.com/track/457552307", "amazon": "https://www.amazon.com/dp/B0FPCZ8PSN?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/j%C3%B6kulhlaup-whisper-at-the-basalt-brink-submission-for/1837115483?i=1837115491&app=music&ls=1"},
  {"key": "bgm02", "url": "assets/music/bgm02.mp3", "serial": "0918", "remaster": "", "release_no": 348, "release_number": "CCCXLVIII", "title_label": "Spindrift", "album": "ŠalāšEšrā", "spotify": "https://open.spotify.com/track/6FFjG41WTyRgO4S8WKsY3c", "soundcloud": "https://soundcloud.com/doug-stoothoff/spindrift-first-bhsa-music-jam-hosted-by-skittobhsa-for-itchio", "tidal": "http://www.tidal.com/track/395160704", "amazon": "https://www.amazon.com/dp/B0DKPC1XC6?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/spindrift-first-bhsa-music-jam-hosted-by-skitto-bhsa/1775876973?i=1775876974&app=music&ls=1"},
  {"key": "bgm03", "url": "assets/music/bgm03.mp3", "serial": "0960", "remaster": "", "release_no": 390, "release_number": "CCCXC", "title_label": "Zephyr Dawn", "album": "SamāššEšrā", "spotify": "https://open.spotify.com/track/7ow4V3QfKM1tFDcTtbRDEw", "soundcloud": "https://soundcloud.com/doug-stoothoff/palimpsest-of-fallen-hegemony-01-zephyr-dawn", "tidal": "http://www.tidal.com/track/422820494", "amazon": "https://www.amazon.com/dp/B0DZVYC9VS?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/palimpsest-of-fallen-hegemony-01-zephyr-dawn/1875657429?i=1875657430&app=music&ls=1"},
  {"key": "bgm04", "url": "assets/music/bgm04.mp3", "serial": "0795", "remaster": "", "release_no": 224, "release_number": "CCXXIV", "title_label": "Liquid Metallic Hydrogen", "album": "QuattuorDeka", "spotify": "https://open.spotify.com/track/1JDgDvRtUO4yVBv8rILm7h", "soundcloud": "https://soundcloud.com/doug-stoothoff/liquid-metallic-hydrogen", "tidal": "http://www.tidal.com/track/339993018", "amazon": "https://music.amazon.com/albums/B0CSBHJC5H/?trackAsin=B0CSBG6T2Y&do=play&ref=dm_ff_featurefm", "apple": "https://geo.music.apple.com/us/album/liquid-metallic-hydrogen/1725927785?i=1725927786&app=music&ls=1"},
  {"key": "bgm05", "url": "assets/music/bgm05.mp3", "serial": "1091", "remaster": "", "release_no": 522, "release_number": "DXXII", "title_label": "Stratospheric Starkness", "album": "Milostivъ / Milostivŭ", "spotify": "https://open.spotify.com/track/1JQdKr52lmtlDBDWjwnMPt", "soundcloud": "https://soundcloud.com/doug-stoothoff/mirror-fall-ost-06-stratospheric-starkness", "tidal": "http://www.tidal.com/track/492594992", "amazon": "https://music.amazon.com/tracks/B0GK17XN51/?ref=dm_ff_amazonmusic_3p", "apple": "https://geo.music.apple.com/us/album/mirror-fall-official-original-soundtrack-06-stratospheric/1871886173?i=1871886174&app=music&ls=1"},
  {"key": "bgm06", "url": "assets/music/bgm06.mp3", "serial": "1089", "remaster": "", "release_no": 520, "release_number": "DXX", "title_label": "Procession Of The Luminaries", "album": "Milostivъ / Milostivŭ", "spotify": "https://open.spotify.com/track/3So9yqTyhftNXjTxUQM2Dz", "soundcloud": "https://soundcloud.com/doug-stoothoff/mirror-fall-ost-04-procession-of-the-luminaries", "tidal": "http://www.tidal.com/track/492595000", "amazon": "https://music.amazon.com/tracks/B0GJZYDPZJ/?ref=dm_ff_amazonmusic_3p", "apple": "https://geo.music.apple.com/us/album/mirror-fall-official-original-soundtrack-04-procession/1871886164?i=1871886165&app=music&ls=1"},
  {"key": "bgm07", "url": "assets/music/bgm07.mp3", "serial": "0937", "remaster": "", "release_no": 367, "release_number": "CCCLXVII", "title_label": "Umbral Solstice", "album": "Ḫamišešrā", "spotify": "https://open.spotify.com/track/3f84GQdqYUyA9NffIkZL7n", "soundcloud": "https://soundcloud.com/doug-stoothoff/umbral-solstice", "tidal": "http://www.tidal.com/track/408783699", "amazon": "https://www.amazon.com/dp/B0DS1461CF?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/umbral-solstice/1788539625?i=1788539627&app=music&ls=1"},
  {"key": "bgm08", "url": "assets/music/bgm08.mp3", "serial": "0949", "remaster": "", "release_no": 379, "release_number": "CCCLXXIX", "title_label": "The Crystal Castle", "album": "SebēšEšrā", "spotify": "https://open.spotify.com/track/7IF6p3Ct3fWG7J9BcTIynU", "soundcloud": "https://soundcloud.com/doug-stoothoff/exedexes1-wncj4-crystal-castle-v2", "tidal": "http://www.tidal.com/track/416399865", "amazon": "https://www.amazon.com/dp/B0DWDY4SQT?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/the-crystal-castle-submission-for-weekly-note/1795462300?i=1795462301&app=music&ls=1"},
  {"key": "bgm09", "url": "assets/music/bgm09.mp3", "serial": "0963", "remaster": "", "release_no": 393, "release_number": "CCCXCIII", "title_label": "Vortex Dirge", "album": "SamāššEšrā", "spotify": "https://open.spotify.com/track/1ShUWFPmuqlXr9VxR9oI7V", "soundcloud": "https://soundcloud.com/doug-stoothoff/palimpsest-of-fallen-hegemony-04-vortex-dirge", "tidal": "http://www.tidal.com/track/427057790", "amazon": "https://www.amazon.com/dp/B0DZVZRLV1?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/palimpsest-of-fallen-hegemony-vortex-dirge/1801083491?i=1801083492&app=music&ls=1"},
  {"key": "bgm10", "url": "assets/music/bgm10.mp3", "serial": "0964", "remaster": "", "release_no": 394, "release_number": "CCCXCIV", "title_label": "Reliquary Void", "album": "SamāššEšrā", "spotify": "https://open.spotify.com/track/6Adyrse47Bor9NWt85ejAt", "soundcloud": "https://soundcloud.com/doug-stoothoff/palimpsest-of-fallen-hegemony-05-reliquary-void", "tidal": "http://www.tidal.com/track/422826728", "amazon": "https://www.amazon.com/dp/B0DZW1SMJQ?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/palimpsest-of-fallen-hegemony-reliquary-void/1801061741?i=1801061742&app=music&ls=1"},
  {"key": "bgm11", "url": "assets/music/bgm11.mp3", "serial": "0967", "remaster": "", "release_no": 397, "release_number": "CCCXCVII", "title_label": "Copsean Murmur Shade", "album": "SamāššEšrā", "spotify": "https://open.spotify.com/track/7ClZCpi6SS7h2pevmHlfqA", "soundcloud": "https://soundcloud.com/doug-stoothoff/copsean-murmur-shade-plasmator-games-music-composer-jam-1", "tidal": "http://www.tidal.com/track/427057794", "amazon": "https://www.amazon.com/dp/B0F21KLZXQ?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/copsean-murmur-shade-sub-for-music-composer-jam-1-hosted/1803333372?i=1803333373&app=music&ls=1"},
  {"key": "bgm12", "url": "assets/music/bgm12.mp3", "serial": "0979", "remaster": "", "release_no": 409, "release_number": "CDIX", "title_label": "Sylvan Beard-Wisp Serenade", "album": "Tišēešrā", "spotify": "https://open.spotify.com/track/4eLasuvgY5VSjC6T0Ie1bW", "soundcloud": "https://soundcloud.com/doug-stoothoff/sylvan-beard-wisp-serenade-submission-for-broken-telephone-6-jam-hosted-by-cjee246-for-itchio-april-2025", "tidal": "http://www.tidal.com/track/433955318", "amazon": "https://www.amazon.com/dp/B0F6YBCDSF?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/sylvan-beard-wisp-serenade-submission-for-broken-telephone/1811630978?i=1811630979&app=music&ls=1"},
  {"key": "bgm13", "url": "assets/music/bgm13.mp3", "serial": "1030", "remaster": "", "release_no": 460, "release_number": "CDLX", "title_label": "Squall's Serenade", "album": "Směrěnъ", "spotify": "https://open.spotify.com/track/0BkZTIglJcxD6m2Cki6Hlp", "soundcloud": "https://soundcloud.com/doug-stoothoff/age-treachery-squalls-serenade", "tidal": "http://www.tidal.com/track/464694592", "amazon": "https://www.amazon.com/dp/B0FQ3YF8VQ?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/age-treachery-squalls-serenade/1838470366?i=1838470367&app=music&ls=1"},
  {"key": "bgm14", "url": "assets/music/bgm14.mp3", "serial": "1031", "remaster": "", "release_no": 461, "release_number": "CDLXI", "title_label": "Footprints In The Fog", "album": "Směrěnъ", "spotify": "https://open.spotify.com/track/4MsxUIOn0yx8jxzzRg5Gev", "soundcloud": "https://soundcloud.com/doug-stoothoff/age-treachery-footprints-in-the-fog", "tidal": "http://www.tidal.com/track/459119992", "amazon": "https://www.amazon.com/dp/B0FQ3WGZ83?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/age-treachery-footprints-in-the-fog/1838590666?i=1838590669&app=music&ls=1"},
  {"key": "bgm15", "url": "assets/music/bgm15.mp3", "serial": "1053", "remaster": "", "release_no": 483, "release_number": "CDLXXXIII", "title_label": "Eternal Canticle Of The Guardians", "album": "Naděžnъ", "spotify": "https://open.spotify.com/track/78nunkCkRUcp5dnpra8QTR", "soundcloud": "https://soundcloud.com/doug-stoothoff/eternal-canticle-of-the-guardians", "tidal": "https://tidal.com/album/467952455/track/467952456", "amazon": "https://www.amazon.com/dp/B0FX1NQCNJ?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/smells-like-terran-spirit-v-eternal-canticle-of/1848194427?i=1848194433&app=music&ls=1"},
  {"key": "bgm16", "url": "assets/music/bgm16.mp3", "serial": "1116", "remaster": "", "release_no": 547, "release_number": "DXLVII", "title_label": "Liminal Apricity Weave", "album": "Minë", "spotify": "https://open.spotify.com/track/21zMrSLx0dpnHGZqJxjPwb", "soundcloud": "https://soundcloud.com/doug-stoothoff/liminal-apricity-weave", "tidal": "http://www.tidal.com/track/509283581", "amazon": "https://music.amazon.com/tracks/B0GTK6QFJC/?ref=dm_ff_amazonmusic_3p", "apple": "https://geo.music.apple.com/us/album/liminal-apricity-weave/1887148346?i=1887148347&app=music&ls=1"},
  {"key": "bgm17", "url": "assets/music/bgm17.mp3", "serial": "0758", "remaster": "", "release_no": 187, "release_number": "CLXXXVII", "title_label": "November Mandelbrot", "album": "HenDeka", "spotify": "https://open.spotify.com/track/5ARUZjuDxmdimHu8CtXPBC", "soundcloud": "https://soundcloud.com/doug-stoothoff/november-mandelbrot", "tidal": "http://www.tidal.com/track/332582416", "amazon": "https://www.amazon.com/dp/B0CPB3YC2M?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/november-mandelbrot/1718069494?i=1718069495&app=music&ls=1"},
  {"key": "bgm18", "url": "assets/music/bgm18.mp3", "serial": "0780", "remaster": "", "release_no": 209, "release_number": "CCIX", "title_label": "Flow State Ramble", "album": "TreDeka", "spotify": "https://open.spotify.com/track/31rr83GNha4dXls0uZ4eQd", "soundcloud": "https://soundcloud.com/doug-stoothoff/flow-state-ramble", "tidal": "http://www.tidal.com/track/336884779", "amazon": "https://music.amazon.com/albums/B0CQVVR7F5/?trackAsin=B0CQVVBTYP&do=play&ref=dm_ff_featurefm", "apple": "https://geo.music.apple.com/us/album/flow-state-ramble/1722919736?i=1722919737&app=music&ls=1"},
  {"key": "bgm19", "url": "assets/music/bgm19.mp3", "serial": "0590", "remaster": "", "release_no": 17, "release_number": "XVII", "title_label": "Nite Prowl", "album": "OctoDeka & Earlier", "spotify": "https://open.spotify.com/track/5gS6pU8hlueF3XNJyZXQEZ", "soundcloud": "https://soundcloud.com/doug-stoothoff/nite-prowl", "tidal": "http://www.tidal.com/track/294365740", "amazon": "https://www.amazon.com/dp/B0CFJ1HDC3?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/nite-prowl/1687453181?i=1687453182&app=music&ls=1"},
  {"key": "bgm20", "url": "assets/music/bgm20.mp3", "serial": "0645", "remaster": "", "release_no": 73, "release_number": "LXXIII", "title_label": "Ode To The Archomental Of Smoke", "album": "Penta", "spotify": "https://open.spotify.com/track/3Ap6QILgjeTlzynRonkDXj", "soundcloud": "https://soundcloud.com/doug-stoothoff/ode-to-the-archomental-of-smoke", "tidal": "http://www.tidal.com/track/305143304", "amazon": "https://www.amazon.com/dp/B0CC12DB7N?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/ode-to-the-archomental-of-smoke/1711100408?i=1711100730&app=music&ls=1"},
  {"key": "bgm21", "url": "assets/music/bgm21.mp3", "serial": "0832", "remaster": "", "release_no": 262, "release_number": "CCLXII", "title_label": "Weekend Mountain Rains", "album": "SexDeka", "spotify": "https://open.spotify.com/track/3fTalhZi83FeNUyE2G7ZLw", "soundcloud": "https://soundcloud.com/doug-stoothoff/weekend-mountain-rains", "tidal": "http://www.tidal.com/track/351036540", "amazon": "https://www.amazon.com/dp/B0CXPQC86Z?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/weekend-mountain-rains/1735254324?i=1735254325&app=music&ls=1"},
  {"key": "bgm22", "url": "assets/music/bgm22.mp3", "serial": "0821", "remaster": "", "release_no": 251, "release_number": "CCLI", "title_label": "Radiant Reverie", "album": "QuinDeka", "spotify": "https://open.spotify.com/track/0sQWWAvPs89M6xjXXjOpLT", "soundcloud": "https://soundcloud.com/doug-stoothoff/radiant-reverie", "tidal": "http://www.tidal.com/track/349120398", "amazon": "https://music.amazon.com/albums/B0CWJVP8D1/?trackAsin=B0CWJZ44Z5&do=play&ref=dm_ff_featurefm", "apple": "https://geo.music.apple.com/us/album/radiant-reverie/1733144894?i=1733144896&app=music&ls=1"},
  {"key": "bgm23", "url": "assets/music/bgm23.mp3", "serial": "0813", "remaster": "A", "release_no": 242, "release_number": "CCXLII", "title_label": "Just Your Little Hypnagogia", "album": "QuinDeka", "spotify": "https://open.spotify.com/track/36sX11ErnXBc5bcouKhwYm", "soundcloud": "https://soundcloud.com/doug-stoothoff/just-your-little-hypnagogia-alpha", "tidal": "http://www.tidal.com/track/433955322", "amazon": "https://www.amazon.com/dp/B0F7G2KW27?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/just-your-little-hypnagogia-alpha-remaster/1812628122?i=1812628289&app=music&ls=1"},
  {"key": "bgm24", "url": "assets/music/bgm24.mp3", "serial": "0812", "remaster": "", "release_no": 241, "release_number": "CCXLI", "title_label": "Dark Forest Walk", "album": "QuinDeka", "spotify": "https://open.spotify.com/track/17N89677hpLxqm8fUk9RWf", "soundcloud": "https://soundcloud.com/doug-stoothoff/dark-forest-walk", "tidal": "http://www.tidal.com/track/345184633", "amazon": "https://music.amazon.com/albums/B0CVDXHW71/?trackAsin=B0CVDX2YPP&do=play&ref=dm_ff_featurefm", "apple": "https://geo.music.apple.com/us/album/dark-forest-walk/1730862445?i=1730862446&app=music&ls=1"},
  {"key": "bgm25", "url": "assets/music/bgm25.mp3", "serial": "0893", "remaster": "", "release_no": 323, "release_number": "CCCXXIII", "title_label": "High-Dimensional Space", "album": "Ištešrā", "spotify": "https://open.spotify.com/track/5E9yyfcJ2d4tdsA9tZWn2u", "soundcloud": "https://soundcloud.com/doug-stoothoff/high-dimensional-space", "tidal": "http://www.tidal.com/track/379310887", "amazon": "https://www.amazon.com/dp/B0DC6CTX54?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/high-dimensional-space/1767665612?i=1767665617&app=music&ls=1"},
  {"key": "bgm26", "url": "assets/music/bgm26.mp3", "serial": "0957", "remaster": "", "release_no": 387, "release_number": "CCCLXXXVII", "title_label": "Gentle Dragon", "album": "Broken Telephone II", "spotify": "https://open.spotify.com/track/7rqYlDUtFb6bg7bvKCNxuD", "soundcloud": "https://soundcloud.com/doug-stoothoff/gentle-dragon-submission-for-broken-telephone-2-jam-hosted-by-cjee246-for-itchio-february-2025", "tidal": "http://www.tidal.com/track/420388837", "amazon": "https://www.amazon.com/dp/B0DYJHBB7H?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/gentle-dragon-submission-for-broken-telephone-2-jam/1799930443?i=1799930791&app=music&ls=1"},
  {"key": "bgm27", "url": "assets/music/bgm27.mp3", "serial": "0955", "remaster": "", "release_no": 385, "release_number": "CCCLXXXV", "title_label": "Embers Of A Broken Dawn", "album": "SebēšEšrā", "spotify": "https://open.spotify.com/track/52elYdwFhUNzepdT8ftYec", "soundcloud": "https://soundcloud.com/doug-stoothoff/embers-of-a-broken-dawn", "tidal": "http://www.tidal.com/track/419159408", "amazon": "https://www.amazon.com/dp/B0DXV5MS4V?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/embers-of-a-broken-dawn/1798014245?i=1798014246&app=music&ls=1"},
  {"key": "bgm28", "url": "assets/music/bgm28.mp3", "serial": "0987", "remaster": "", "release_no": 417, "release_number": "CDXVII", "title_label": "Quagmire’s Gnomic Rivulet", "album": "Тврьдо", "spotify": "https://open.spotify.com/track/2GCXC578Um4OIFgMJtu1kP", "soundcloud": "https://soundcloud.com/doug-stoothoff/quagmires-gnomic-rivulet", "tidal": "http://www.tidal.com/track/437846988", "amazon": "https://www.amazon.com/dp/B0F9T69K84?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/quagmires-gnomic-rivulet-submission-for-weekly-note/1818264785?i=1818265065&app=music&ls=1"},
  {"key": "bgm29", "url": "assets/music/bgm29.mp3", "serial": "1039", "remaster": "", "release_no": 469, "release_number": "CDLXIX", "title_label": "The Frother You Are From Me, The More Ristretto I Get", "album": "Směrěnъ", "spotify": "https://open.spotify.com/track/5ZLZlP1oh0ID2W1NhDCo07", "soundcloud": "https://soundcloud.com/doug-stoothoff/the-frother-you-are-from-me-the-more-ristretto-i-get", "tidal": "http://www.tidal.com/track/463304272", "amazon": "https://www.amazon.com/dp/B0FSX3PWM7?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/the-frother-you-are-from-me-the-more-ristretto-i-get/1842733422?i=1842733423&app=music&ls=1"},
  {"key": "bgm30", "url": "assets/music/bgm30.mp3", "serial": "0577", "remaster": "A", "release_no": 4, "release_number": "IV", "title_label": "Whimsy Number 1 (Alpha Remaster)", "album": "ŠalāšEšrā", "spotify": "https://open.spotify.com/track/4y5wZn3tbNiSdqWMhpHTQq", "soundcloud": "https://soundcloud.com/doug-stoothoff/whimsy-number-1-alpha", "tidal": "http://www.tidal.com/track/399233538", "amazon": "https://www.amazon.com/dp/B0DMCNPMQG?linkCode=osi&th=1&psc=1", "apple": "https://geo.music.apple.com/us/album/whimsy-number-1-alpha-remaster/1778793454?i=1778793455&app=music&ls=1"},
  {"key": "midi-bwv1087", "url": "assets/music/bwv1087.mid", "title_label": "14 Canons on the Goldberg Ground, BWV 1087 (Well-Tempered Moog)", "release_number": "BWV 1087", "composer": "Johann Sebastian Bach (1685–1750)", "album": "Baroque Moog Synthesizer Archive", "isMidi": true, "tempoScale": 1.0, "trackMode": "merge", "synthPreset": "well_tempered_1087"},
  {"key": "midi-bwv1000", "url": "assets/music/bwv1000.mid", "title_label": "Fugue in G minor for Lute, BWV 1000", "release_number": "BWV 1000", "composer": "Johann Sebastian Bach (1685–1750)", "album": "Baroque Moog Synthesizer Archive", "isMidi": true, "tempoScale": 1.0, "trackMode": "merge", "synthPreset": "wts_lute"},
  {"key": "midi-bwv793", "url": "assets/music/bwv793.mid", "title_label": "Sinfonia No. 7 in E minor, BWV 793", "release_number": "BWV 793", "composer": "Johann Sebastian Bach (1685–1750)", "album": "Baroque Moog Synthesizer Archive", "isMidi": true, "tempoScale": 1.0, "trackMode": "merge", "synthPreset": "switched_on_bach_793"},
  {"key": "midi-bwv29", "url": "assets/music/bach sinfonia 29.mid", "title_label": "Sinfonia in D major, BWV 29 (Switched-On Moog)", "release_number": "BWV 29", "composer": "Johann Sebastian Bach (1685–1750)", "album": "Baroque Moog Synthesizer Archive", "isMidi": true, "tempoScale": 1.0, "trackMode": "merge", "synthPreset": "switched_on_bach_29"},
  {"key": "midi-purcell-rondeau", "url": "assets/music/henry purcell rondeau abdelazer.mid", "title_label": "Rondeau — Abdelazer, Z.570/2", "release_number": "Z.570/2", "composer": "Henry Purcell (1659–1695)", "album": "Baroque Moog Synthesizer Archive", "isMidi": true, "tempoScale": 1.0, "trackMode": "merge", "synthPreset": "well_tempered_strings"},
  {"key": "midi-scarlatti-k96", "url": "assets/music/scarlatti Sonata in D K.96, Allegrissimo.mid", "title_label": "Sonata in D major, K.96 (Allegrissimo)", "release_number": "K.96 / L.465", "composer": "Domenico Scarlatti (1685–1757)", "album": "Baroque Moog Synthesizer Archive", "isMidi": true, "tempoScale": 1.0, "trackMode": "merge", "synthPreset": "switched_on_harpsichord"},
];
