// ========================
// TIDAL GENESIS — AudioSystem
// Procedural audio: ambient tide drone, critter panic, death sfx, round fanfares
// All synthesis via Tone.js — lazy-init after first user gesture
// ========================
import * as Tone from 'tone';

export class AudioSystem {
  constructor() {
    this._started  = false;
    this._muted    = false;
    this._initDone = false;

    // Per-frame state
    this._chirpTimer = 0;
    this._panicTimer = 0;
  }

  // ── Lazy init — called once after first user gesture ─────────────────────
  async start() {
    if (this._started) return;
    try {
      await Tone.start();
      this._started = true;
      try {
        this._buildNodes();
      } catch(buildErr) {
        console.warn('AudioSystem: _buildNodes failed — audio will be disabled:', buildErr);
        // Roll back start flag so update() bails on the first check
        this._initDone = false;
        this._started = false;
      }
    } catch(e) {
      console.warn('AudioSystem: Tone.js start failed:', e);
    }
  }

  _buildNodes() {
    if (this._initDone) return;
    this._initDone = true;

    // ── Master chain ──────────────────────────────────────
    this._masterGain   = new Tone.Gain(0.72).toDestination();
    this._masterReverb = new Tone.Reverb({ decay: 3.2, preDelay: 0.05, wet: 0.28 });
    this._masterReverb.connect(this._masterGain);

    // ── Tide ambient — deep morphing drone ────────────────
    this._tideGain   = new Tone.Gain(0);
    this._tideFilter = new Tone.Filter({ type: 'lowpass', frequency: 320, Q: 1.8 });
    this._tideLfo    = new Tone.LFO({ type: 'sine', frequency: 0.07, min: 280, max: 820 });
    this._tideOscA   = new Tone.Oscillator({ type: 'sine',     frequency: 48, volume: -22 });
    this._tideOscB   = new Tone.Oscillator({ type: 'triangle', frequency: 51.6, volume: -28 });
    this._tidePanner = new Tone.AutoPanner({ frequency: 0.04, depth: 0.35 }).start();

    this._tideLfo.connect(this._tideFilter.frequency);
    this._tideOscA.connect(this._tideFilter);
    this._tideOscB.connect(this._tideFilter);
    this._tideFilter.connect(this._tidePanner);
    this._tidePanner.connect(this._tideGain);
    this._tideGain.connect(this._masterReverb);

    this._tideOscA.start();
    this._tideOscB.start();
    this._tideLfo.start();

    // Fade in drone over 3 seconds
    this._tideGain.gain.rampTo(1, 3.0);

    // ── Space shimmer pad (background harmony) ────────────
    this._padSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine' },
      envelope: { attack: 2.0, decay: 0.5, sustain: 0.65, release: 4.5 },
      volume: -36,
    });
    this._padFilter = new Tone.Filter({ type: 'bandpass', frequency: 600, Q: 0.9 });
    this._padSynth.connect(this._padFilter);
    this._padFilter.connect(this._masterReverb);
    this._padNotes = ['D2','A2','E3','G3','B3'];
    this._schedulePadChord();

    // ── Critter calm chirps ───────────────────────────────
    this._chirpSynth = new Tone.Synth({
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.01, decay: 0.16, sustain: 0, release: 0.07 },
      volume: -26,
    });
    this._chirpFilter = new Tone.Filter({ type: 'highpass', frequency: 1100 });
    this._chirpSynth.connect(this._chirpFilter);
    this._chirpFilter.connect(this._masterReverb);

    // ── Critter panic stutter ─────────────────────────────
    this._panicSynth = new Tone.Synth({
      oscillator: { type: 'sawtooth' },
      envelope: { attack: 0.004, decay: 0.09, sustain: 0, release: 0.05 },
      volume: -30,
    });
    this._panicFilter = new Tone.Filter({ type: 'bandpass', frequency: 1700, Q: 3.5 });
    this._panicSynth.connect(this._panicFilter);
    this._panicFilter.connect(this._masterReverb);

    // ── Radiation buzz ────────────────────────────────────
    this._radBuzz    = new Tone.Oscillator({ type: 'square', frequency: 52, volume: -Infinity });
    this._radDistort = new Tone.Distortion({ distortion: 0.75, wet: 0.65 });
    this._radFilter  = new Tone.Filter({ type: 'bandpass', frequency: 190, Q: 4.5 });
    this._radBuzz.connect(this._radDistort);
    this._radDistort.connect(this._radFilter);
    this._radFilter.connect(this._masterReverb);
    this._radBuzz.start();

    // ── Voxel placement click ─────────────────────────────
    this._clickSynth = new Tone.MembraneSynth({
      pitchDecay: 0.035,
      octaves: 3.5,
      envelope: { attack: 0.001, decay: 0.22, sustain: 0, release: 0.08 },
      volume: -22,
    });
    this._clickSynth.connect(this._masterGain);

    // ── Fanfare synth ─────────────────────────────────────
    this._fanfareSynth = new Tone.Synth({
      oscillator: { type: 'triangle' },
      envelope: { attack: 0.02, decay: 0.28, sustain: 0.45, release: 0.85 },
      volume: -16,
    });
    this._fanfareSynth.connect(this._masterReverb);

    // ── Score chord synth ─────────────────────────────────
    this._scoreSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: { type: 'sine' },
      envelope: { attack: 0.04, decay: 0.4, sustain: 0.25, release: 1.4 },
      volume: -20,
    });
    this._scoreSynth.connect(this._masterReverb);
  }

  _schedulePadChord() {
    if (!this._started || !this._padSynth) return;
    if (!this._muted) {
      const note = this._padNotes[Math.floor(Math.random() * this._padNotes.length)];
      try { this._padSynth.triggerAttackRelease(note, '2n'); } catch(e){}
    }
    const delay = 6000 + Math.random() * 5000;
    this._padTimer = setTimeout(() => this._schedulePadChord(), delay);
  }

  // ── Per-frame update ──────────────────────────────────────────────────────
  update(dt, time, tideLevel, critters, radiationCount = 0) {
    if (!this._started || !this._initDone || this._muted) return;

    this._chirpTimer += dt;
    this._panicTimer += dt;

    // ── Tide drone morphs with tide extremity ─────────────
    const tideDelta = Math.abs(tideLevel - 0.5);       // 0 = calm, 0.5 = extreme
    this._tideOscA.frequency.rampTo(44 + tideDelta * 55, 1.0);
    this._tideOscB.frequency.rampTo(47 + tideDelta * 60, 1.0);
    // NOTE: _tideFilter.frequency is modulated by _tideLfo (which sweeps 280-820 Hz).
    // When a Param has a connected signal modulator, its own range is clamped to [0, 0]
    // by Tone.js, and ramping it throws RangeError. The LFO already provides the
    // dynamic filter sweep, so we leave the Param alone here. To express tide-extremity
    // through filter, we'd need to modulate the LFO's min/max or its frequency instead.
    // (Future: this._tideLfo.frequency.rampTo(0.07 + tideDelta * 0.25, 1.2);)
    this._tideLfo.frequency.rampTo(0.07 + tideDelta * 0.25, 1.2);
    this._tideGain.gain.rampTo(0.55 + tideDelta * 1.6, 0.7);

    // ── Count alive / fleeing critters ───────────────────
    let aliveCount   = 0;
    let fleeingCount = 0;
    if (critters) {
      for (const c of critters) {
        if (!c.alive) continue;
        aliveCount++;
        if (c.state === 'flee_burn' || c.state === 'flee_freeze' || c.state === 'flee_radiation') {
          fleeingCount++;
        }
      }
    }

    // ── Calm critter chirps ───────────────────────────────
    const chirpInterval = aliveCount > 0 ? Math.max(0.5, 2.8 - aliveCount * 0.04) : 999;
    if (fleeingCount === 0 && aliveCount > 0 && this._chirpTimer > chirpInterval) {
      this._chirpTimer = 0;
      const chirpNotes = ['E5','G5','A5','B5','D6','F#5'];
      const note = chirpNotes[Math.floor(Math.random() * chirpNotes.length)];
      try { this._chirpSynth.triggerAttackRelease(note, '32n'); } catch(e){}
    }

    // ── Panic chittering when critters are fleeing ────────
    const panicInterval = Math.max(0.065, 0.52 - fleeingCount * 0.013);
    if (fleeingCount > 0 && this._panicTimer > panicInterval) {
      this._panicTimer = 0;
      const freqs = [880, 1047, 1175, 1319, 1480, 1568];
      try {
        this._panicSynth.triggerAttackRelease(freqs[Math.floor(Math.random() * freqs.length)], '64n');
      } catch(e){}
    }

    // ── Radiation buzz scales with irradiated count ───────
    if (this._radBuzz) {
      if (radiationCount > 0) {
        const vol = -30 + Math.min(radiationCount, 12) * 2.2;
        this._radBuzz.volume.rampTo(vol, 0.4);
        this._radFilter.frequency.rampTo(140 + radiationCount * 25, 0.6);
      } else {
        this._radBuzz.volume.rampTo(-Infinity, 1.0);
      }
    }
  }

  // ── Critter death SFX ─────────────────────────────────────────────────────
  playDeath(cause) {
    if (!this._started || !this._initDone || this._muted) return;
    try {
      if (cause === 'burn') {
        // Sizzle-pop: noise burst
        const noise = new Tone.NoiseSynth({
          noise: { type: 'white' },
          envelope: { attack: 0.001, decay: 0.15, sustain: 0, release: 0.05 },
          volume: -20,
        });
        const filt = new Tone.Filter({ type: 'highpass', frequency: 2200 });
        noise.connect(filt);
        filt.connect(this._masterReverb);
        noise.triggerAttackRelease('16n');
        setTimeout(() => { try { noise.dispose(); filt.dispose(); } catch(e){} }, 800);

      } else if (cause === 'freeze') {
        // Crystal shatter: high descending chime
        const chime = new Tone.Synth({
          oscillator: { type: 'sine' },
          envelope: { attack: 0.001, decay: 0.4, sustain: 0, release: 0.18 },
          volume: -24,
        });
        chime.connect(this._masterReverb);
        chime.triggerAttackRelease('C6', '16n');
        setTimeout(() => {
          try { chime.frequency.rampTo(550, 0.25); } catch(e){}
        }, 30);
        setTimeout(() => { try { chime.dispose(); } catch(e){} }, 1200);

      } else if (cause === 'irradiated') {
        // Sickly descending zap + static crackle
        const zap = new Tone.Synth({
          oscillator: { type: 'sawtooth' },
          envelope: { attack: 0.001, decay: 0.5, sustain: 0, release: 0.12 },
          volume: -18,
        });
        const zapDist = new Tone.Distortion(0.85);
        const zapFilt = new Tone.Filter({ type: 'bandpass', frequency: 560, Q: 7 });
        zap.connect(zapDist);
        zapDist.connect(zapFilt);
        zapFilt.connect(this._masterReverb);
        zap.triggerAttackRelease('A3', '8n');
        setTimeout(() => { try { zap.frequency.rampTo(70, 0.4); } catch(e){} }, 0);
        setTimeout(() => { try { zap.dispose(); zapDist.dispose(); zapFilt.dispose(); } catch(e){} }, 1500);
      }
    } catch(e) { console.warn('AudioSystem playDeath:', e); }
  }

  // ── Voxel placement click ─────────────────────────────────────────────────
  playClick(toolType) {
    if (!this._started || !this._initDone || this._muted) return;
    try {
      const freqMap = {
        channel: 110, dam: 75, pump: 185, gate: 150, colony: 260, remove: 52,
      };
      this._clickSynth.triggerAttackRelease(freqMap[toolType] || 95, '16n');
    } catch(e){}
  }

  // ── Round fanfares (setTimeout-based, no Transport needed) ───────────────
  playRoundStart(roundNum) {
    if (!this._started || !this._initDone || this._muted) return;
    const notes = ['C4','E4','G4','C5'];
    notes.forEach((n, i) => {
      setTimeout(() => {
        if (!this._muted && this._fanfareSynth) {
          try { this._fanfareSynth.triggerAttackRelease(n, '8n'); } catch(e){}
        }
      }, i * 185);
    });
  }

  playRoundEnd(pct) {
    if (!this._started || !this._initDone || this._muted) return;
    try {
      if (pct >= 95) {
        // Perfect — triumphant ascending arpeggio
        ['C4','E4','G4','B4','E5'].forEach((n, i) => {
          setTimeout(() => {
            if (!this._muted && this._scoreSynth) {
              try { this._scoreSynth.triggerAttackRelease(n, '4n'); } catch(e){}
            }
          }, i * 135);
        });
      } else if (pct >= 70) {
        // Good — open major chord
        try { this._scoreSynth.triggerAttackRelease(['C4','E4','G4'], '2n'); } catch(e){}
      } else if (pct >= 50) {
        // Mediocre — minor chord
        try { this._scoreSynth.triggerAttackRelease(['C4','Eb4','G4'], '2n'); } catch(e){}
      } else {
        // Fail — descending tritone (ominous)
        ['G3','Db3'].forEach((n, i) => {
          setTimeout(() => {
            if (!this._muted && this._fanfareSynth) {
              try { this._fanfareSynth.triggerAttackRelease(n, '4n'); } catch(e){}
            }
          }, i * 270);
        });
      }
    } catch(e){}
  }

  // ── 10-second warning ─────────────────────────────────────────────────────
  playWarning() {
    if (!this._started || !this._initDone || this._muted) return;
    try {
      this._fanfareSynth.triggerAttackRelease('A3', '16n');
    } catch(e){}
  }

  // Triumphant rising trill for upgrade purchases (colony / network).
  // Three quick rising notes — a tiny fanfare.
  playUpgrade() {
    if (!this._started || !this._initDone || this._muted) return;
    try {
      const now = Tone.now();
      this._fanfareSynth.triggerAttackRelease('E5', '16n', now);
      this._fanfareSynth.triggerAttackRelease('A5', '16n', now + 0.07);
      this._fanfareSynth.triggerAttackRelease('C6', '8n',  now + 0.14);
    } catch(e){}
  }

  // ── Mute ──────────────────────────────────────────────────────────────────
  setMuted(muted) {
    this._muted = muted;
    if (!this._initDone || !this._masterGain) return;
    this._masterGain.gain.rampTo(muted ? 0 : 0.72, 0.35);
  }

  toggleMute() {
    this.setMuted(!this._muted);
    return this._muted;
  }

  isMuted()   { return this._muted; }
  isStarted() { return this._started; }

  // ── Cleanup ───────────────────────────────────────────────────────────────
  dispose() {
    clearTimeout(this._padTimer);
    if (!this._initDone) return;
    const nodes = [
      this._tideOscA, this._tideOscB, this._tideLfo, this._tidePanner,
      this._tideFilter, this._tideGain, this._padSynth, this._padFilter,
      this._chirpSynth, this._chirpFilter, this._panicSynth, this._panicFilter,
      this._radBuzz, this._radDistort, this._radFilter,
      this._clickSynth, this._fanfareSynth, this._scoreSynth,
      this._masterReverb, this._masterGain,
    ];
    for (const n of nodes) {
      try { if (n && n.dispose) n.dispose(); } catch(e){}
    }
  }
}
