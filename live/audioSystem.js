// ========================
// TIDAL GENESIS — AudioSystem (v4.00 — 100% Offline Pure WebAudio + Polyasset IR & .doa Cues)
// Zero CDN dependency (no Tone.js esm.sh), zero Param-modulation RangeError risk!
// Master SFX gain (0.88) stays prominently above the calm music bed (0.22) with smooth ducking.
// ========================
import { polyasset } from './polyasset/loader.js';
import { musicPlayer } from './music/musicPlayer.js';

const NOTE_FREQ = {
  Db3: 138.59, D2: 73.42, A2: 110.0, E3: 164.81, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, Eb4: 311.13, E4: 329.63, G4: 392.0, B4: 493.88,
  C5: 523.25, E5: 659.25, 'F#5': 739.99, G5: 783.99, A5: 880.0, B5: 987.77,
  C6: 1046.5, D6: 1174.66,
};

export class AudioSystem {
  constructor() {
    this._started   = false;
    this._muted     = false;
    this._initDone  = false;
    this._ctx       = null;
    this._sfxMaster = null;
    this._dryBus    = null;
    this._wetBus    = null;
    this._convolver = null;
    this._tideGain  = null;
    this._tideOscA  = null;
    this._tideOscB  = null;
    this._tideFilt  = null;
    this._radOsc    = null;
    this._radGain   = null;
    this._chirpTimer = 0;
    this._panicTimer = 0;
    this._irLoaded   = false;
    this._padTimer   = null;
    this._padStep    = 0;
    this._lastTideDelta = 0;
  }

  async start() {
    musicPlayer.startOnGesture();
    if (this._started) {
      if (this._ctx && this._ctx.state === 'suspended') {
        this._ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this._ctx = new AC();
      if (this._ctx.state === 'suspended') {
        await this._ctx.resume().catch(() => {});
      }
      this._started = true;
      this._buildGraph();
      this._loadSpatialIR();
    } catch (e) {
      console.warn('AudioSystem start failed:', e);
      this._started = false;
      this._initDone = false;
    }
  }

  _buildGraph() {
    if (this._initDone || !this._ctx) return;
    this._initDone = true;
    const ctx = this._ctx;

    // Master SFX chain: loud, clean, dynamic compressor so SFX always sit above calm music
    this._sfxMaster = ctx.createGain();
    this._sfxMaster.gain.value = this._muted ? 0 : 0.88;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -10;
    comp.knee.value = 10;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.003;
    comp.release.value = 0.12;

    this._dryBus = ctx.createGain();
    this._dryBus.gain.value = 0.85;

    this._wetBus = ctx.createGain();
    this._wetBus.gain.value = 0.30;

    this._convolver = ctx.createConvolver();
    this._convolver.buffer = this._makeFallbackIR(ctx);

    this._dryBus.connect(comp);
    this._convolver.connect(this._wetBus);
    this._wetBus.connect(comp);
    comp.connect(this._sfxMaster);
    this._sfxMaster.connect(ctx.destination);

    // Subtle deep sub-glacial tidal ambience bed (kept gentle so music & SFX both breathe)
    this._tideGain = ctx.createGain();
    this._tideGain.gain.value = 0.0;
    this._tideFilt = ctx.createBiquadFilter();
    this._tideFilt.type = 'lowpass';
    this._tideFilt.frequency.value = 220;
    this._tideFilt.Q.value = 1.6;

    this._tideOscA = ctx.createOscillator();
    this._tideOscA.type = 'sine';
    this._tideOscA.frequency.value = 48;

    this._tideOscB = ctx.createOscillator();
    this._tideOscB.type = 'triangle';
    this._tideOscB.frequency.value = 51.6;
    const gB = ctx.createGain();
    gB.gain.value = 0.4;

    this._tideOscA.connect(this._tideFilt);
    this._tideOscB.connect(gB);
    gB.connect(this._tideFilt);
    this._tideFilt.connect(this._tideGain);
    this._tideGain.connect(this._wetBus);

    const now = ctx.currentTime;
    this._tideOscA.start(now);
    this._tideOscB.start(now);
    this._tideGain.gain.setTargetAtTime(0.06, now, 1.2);

    // Radiation hum (gas giants)
    this._radOsc = ctx.createOscillator();
    this._radOsc.type = 'sawtooth';
    this._radOsc.frequency.value = 56;
    const radFilt = ctx.createBiquadFilter();
    radFilt.type = 'bandpass';
    radFilt.frequency.value = 210;
    radFilt.Q.value = 4.5;
    this._radGain = ctx.createGain();
    this._radGain.gain.value = 0.0;
    this._radOsc.connect(radFilt);
    radFilt.connect(this._radGain);
    this._radGain.connect(this._dryBus);
    this._radOsc.start(now);

    // Restored from v2.60: soft evolving harmonic ambient pad chords recessed gently beneath calm soundtrack
    this._schedulePadChord();
  }

  _schedulePadChord() {
    if (!this._started || !this._initDone) return;
    if (!this._muted && this._ctx) {
      const calmChords  = [['D2', 'A2', 'E3'], ['A2', 'E3', 'B3'], ['G3', 'B3', 'E4'], ['E3', 'G3', 'B3']];
      const tenseChords = [['D2', 'Db3', 'G3'], ['A2', 'Eb4', 'G3']];
      const bank = this._lastTideDelta > 0.24 ? tenseChords : calmChords;
      const chord = bank[this._padStep++ % bank.length];
      chord.forEach((n, idx) => {
        const f = NOTE_FREQ[n] || 110;
        this._playTone(f, 3.6, { type: 'sine', gain: 0.032, delay: idx * 0.14, wet: true });
      });
    }
    const nextMs = 7500 + ((this._padStep * 1733) % 4500);
    this._padTimer = setTimeout(() => this._schedulePadChord(), nextMs);
  }

  _makeFallbackIR(ctx) {
    const sr = ctx.sampleRate || 44100;
    const len = Math.floor(sr * 1.1);
    const buf = ctx.createBuffer(2, len, sr);
    let seed = 0x517cc1b7;
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const env = Math.exp(-3.6 * (i / sr));
        d[i] = ((seed / 0xffffffff) * 2 - 1) * env * 0.35;
      }
    }
    return buf;
  }

  async _loadSpatialIR() {
    if (!this._ctx || !this._convolver || this._irLoaded) return;
    try {
      const res = await fetch(polyasset.irUrl);
      if (!res.ok) return;
      const ab = await res.arrayBuffer();
      const decoded = await this._ctx.decodeAudioData(ab);
      if (decoded && this._convolver) {
        this._convolver.buffer = decoded;
        this._irLoaded = true;
      }
    } catch (_) {}
  }

  _playTone(freq, dur, { type = 'triangle', gain = 0.28, delay = 0, endFreq = null, wet = true, filterHz = 0 } = {}) {
    if (!this._started || !this._initDone || this._muted || !this._ctx) return;
    const ctx = this._ctx;
    const t0 = ctx.currentTime + Math.max(0.002, delay);
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(25, freq), t0);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), t0 + Math.max(0.03, dur));
    }
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(gain, t0 + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.max(0.04, dur));

    let out = osc;
    if (filterHz > 0) {
      const flt = ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(filterHz, t0);
      flt.Q.value = 2.5;
      osc.connect(flt);
      out = flt;
    }
    out.connect(env);
    env.connect(this._dryBus);
    if (wet && this._convolver) env.connect(this._convolver);
    osc.start(t0);
    osc.stop(t0 + dur + 0.04);
  }

  _playNoise(dur, { gain = 0.25, highpass = 1800, delay = 0 } = {}) {
    if (!this._started || !this._initDone || this._muted || !this._ctx) return;
    const ctx = this._ctx;
    const sr = ctx.sampleRate || 44100;
    const len = Math.max(256, Math.floor(sr * dur));
    const buf = ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'highpass';
    flt.frequency.value = highpass;
    const env = ctx.createGain();
    const t0 = ctx.currentTime + delay;
    env.gain.setValueAtTime(gain, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(flt);
    flt.connect(env);
    env.connect(this._dryBus);
    if (this._convolver) env.connect(this._convolver);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  // Per-frame ambient coupling (tide + .ndc resonance + critter chirps/panic + radiation)
  update(dt, time, tideLevel, critters, radiationCount = 0, resonance = 1.0) {
    if (!this._started || !this._initDone || this._muted || !this._ctx) return;

    this._chirpTimer += dt;
    this._panicTimer += dt;

    const now = this._ctx.currentTime;
    const tideDelta = Math.abs(tideLevel - 0.5);
    this._lastTideDelta = tideDelta;
    const resScale = Math.max(0.7, Math.min(1.8, resonance || 1.0));
    this._tideOscA.frequency.setTargetAtTime(44 + tideDelta * 48 * resScale, now, 0.45);
    this._tideOscB.frequency.setTargetAtTime(47 + tideDelta * 54 * resScale, now, 0.45);
    this._tideFilt.frequency.setTargetAtTime(190 + (Math.sin(time * 0.5) * 0.5 + 0.5) * 260 + tideDelta * 220, now, 0.3);
    this._tideGain.gain.setTargetAtTime(0.045 + tideDelta * 0.07, now, 0.4);

    let aliveCount = 0, fleeingCount = 0;
    if (critters) {
      for (const c of critters) {
        if (!c.alive) continue;
        aliveCount++;
        if (c.state === 'flee_burn' || c.state === 'flee_freeze' || c.state === 'flee_radiation') {
          fleeingCount++;
        }
      }
    }

    // Calm bioluminescent critter chirps (crisp, audible above music!)
    const chirpInterval = aliveCount > 0 ? Math.max(0.7, 3.0 - aliveCount * 0.035) : 999;
    if (fleeingCount === 0 && aliveCount > 0 && this._chirpTimer > chirpInterval) {
      this._chirpTimer = 0;
      const notes = ['E5', 'G5', 'A5', 'B5', 'D6', 'F#5'];
      const n = notes[Math.floor((time * 13) % notes.length)];
      this._playTone(NOTE_FREQ[n] || 784, 0.14, { type: 'sine', gain: 0.16, endFreq: (NOTE_FREQ[n] || 784) * 1.08 });
    }

    // Panic chittering
    const panicInterval = Math.max(0.11, 0.55 - fleeingCount * 0.012);
    if (fleeingCount > 0 && this._panicTimer > panicInterval) {
      this._panicTimer = 0;
      const freqs = [880, 1047, 1175, 1319, 1480];
      const f = freqs[Math.floor((time * 29) % freqs.length)];
      this._playTone(f, 0.08, { type: 'sawtooth', gain: 0.14, filterHz: 1600 });
    }

    // Radiation hum
    if (this._radGain) {
      const targetRad = radiationCount > 0 ? Math.min(0.24, 0.05 + radiationCount * 0.025) : 0.0;
      this._radGain.gain.setTargetAtTime(targetRad, now, 0.2);
    }
  }

  playDeath(cause) {
    if (!this._started || !this._initDone || this._muted) return;
    musicPlayer.duckForSfx(0.60, 380);
    if (cause === 'burn') {
      this._playNoise(0.20, { gain: 0.34, highpass: 2100 });
      this._playTone(260, 0.18, { type: 'sawtooth', gain: 0.24, endFreq: 90 });
    } else if (cause === 'freeze') {
      this._playTone(1180, 0.35, { type: 'sine', gain: 0.28, endFreq: 520 });
      this._playTone(1760, 0.22, { type: 'triangle', gain: 0.18, delay: 0.04, endFreq: 880 });
    } else {
      this._playTone(440, 0.42, { type: 'sawtooth', gain: 0.30, endFreq: 68, filterHz: 520 });
      this._playNoise(0.16, { gain: 0.22, highpass: 900, delay: 0.05 });
    }
  }

  playClick(toolType) {
    if (!this._started || !this._initDone || this._muted) return;
    musicPlayer.duckForSfx(0.72, 220);
    const freqMap = { channel: 180, dam: 115, pump: 260, gate: 320, colony: 420, remove: 90 };
    const f = freqMap[toolType] || 180;
    this._playTone(f * 1.4, 0.11, { type: 'triangle', gain: 0.38, endFreq: f * 0.65 });
    this._playTone(f * 2.2, 0.06, { type: 'sine', gain: 0.20, delay: 0.015 });
  }

  playVoxelBreak() {
    if (!this._started || !this._initDone || this._muted) return;
    musicPlayer.duckForSfx(0.50, 520);
    this._playTone(110, 0.18, { type: 'sawtooth', gain: 0.45, endFreq: 42 });
    this._playTone(72,  0.26, { type: 'triangle', gain: 0.42, delay: 0.09, endFreq: 30 });
    this._playNoise(0.18, { gain: 0.30, highpass: 650, delay: 0.03 });
  }

  playRoundStart() {
    if (!this._started || !this._initDone || this._muted) return;
    musicPlayer.duckForSfx(0.55, 750);
    ['C4', 'E4', 'G4', 'C5'].forEach((n, i) => {
      this._playTone(NOTE_FREQ[n], 0.32, { type: 'triangle', gain: 0.32, delay: i * 0.14 });
    });
  }

  playRoundEnd(pct) {
    if (!this._started || !this._initDone || this._muted) return;
    musicPlayer.duckForSfx(0.48, 950);
    if (pct >= 95) {
      ['C4', 'E4', 'G4', 'B4', 'E5'].forEach((n, i) => {
        this._playTone(NOTE_FREQ[n], 0.48, { type: 'sine', gain: 0.34, delay: i * 0.12 });
      });
    } else if (pct >= 70) {
      ['C4', 'E4', 'G4'].forEach((n) => this._playTone(NOTE_FREQ[n], 0.65, { type: 'sine', gain: 0.26 }));
    } else if (pct >= 50) {
      ['C4', 'Eb4', 'G4'].forEach((n) => this._playTone(NOTE_FREQ[n], 0.65, { type: 'triangle', gain: 0.24 }));
    } else {
      ['G3', 'Db3'].forEach((n, i) => this._playTone(NOTE_FREQ[n], 0.55, { type: 'sawtooth', gain: 0.28, delay: i * 0.24, filterHz: 420 }));
    }
  }

  playWarning() {
    if (!this._started || !this._initDone || this._muted) return;
    musicPlayer.duckForSfx(0.60, 350);
    this._playTone(NOTE_FREQ.A3, 0.22, { type: 'triangle', gain: 0.36 });
  }

  playUpgrade() {
    if (!this._started || !this._initDone || this._muted) return;
    musicPlayer.duckForSfx(0.55, 500);
    ['E5', 'A5', 'C6'].forEach((n, i) => {
      this._playTone(NOTE_FREQ[n], 0.24, { type: 'triangle', gain: 0.34, delay: i * 0.075 });
    });
  }

  // Play decoded .doa binary ornament cue from polyasset/tidal_chimes.doa!
  playOrnament(cueName) {
    if (!this._started || !this._initDone || this._muted) return;
    const notes = polyasset.getOrnamentCue(cueName);
    if (!notes || !notes.length) {
      this.playUpgrade();
      return;
    }
    musicPlayer.duckForSfx(0.52, 750);
    for (const n of notes) {
      this._playTone(n.freq, n.dur, { type: 'triangle', gain: Math.min(0.45, n.gain * 0.9), delay: n.delay });
    }
  }

  setMuted(muted) {
    this._muted = Boolean(muted);
    musicPlayer.setMuted(this._muted);
    if (this._sfxMaster && this._ctx) {
      this._sfxMaster.gain.setTargetAtTime(this._muted ? 0 : 0.88, this._ctx.currentTime, 0.08);
    }
  }

  toggleMute() {
    this.setMuted(!this._muted);
    return this._muted;
  }

  isMuted()   { return this._muted; }
  isStarted() { return this._started; }

  dispose() {
    if (this._padTimer) { clearTimeout(this._padTimer); this._padTimer = null; }
    if (this._ctx) {
      try { this._ctx.close(); } catch (_) {}
      this._ctx = null;
    }
  }
}
