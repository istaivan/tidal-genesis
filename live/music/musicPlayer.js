// live/music/musicPlayer.js — Harmonized Calm Soundtrack Player & Bottom #musicDisplay HUD
// Tidal Genesis v4.00 — 32 calm/ambient Douglas P. Stoothoff tracks (.opus desktop / .ogg+.mp3 web)
// + 6 Baroque Moog Synthesizer MIDIs (38 total).
// Default music volume is calibrated calm (0.22) with smooth SFX ducking (-4.5 dB) so game SFX
// always stand out clearly above the musical bed!

import { MUSIC_DB, MidiSynth } from './musicDb.js';

const DEFAULT_VOLUME = 0.22;   // Calm bed — SFX (0.88) always louder than music!

// World-to-opening-track pairing so each exo-world enters on its atmospheric signature piece
const WORLD_TRACK_KEYS = {
  cryo_ocean:      'bgm01', // Jökulhlaup Whisper at the Basalt Brink
  shard_world:     'bgm08', // The Crystal Castle
  archipelago:     'bgm02', // Spindrift
  lava_shelf:      'bgm27', // Embers Of A Broken Dawn
  dustlands:       'bgm14', // Footprints In The Fog
  jovian_ribbon:   'bgm03', // Zephyr Dawn
  neptunian_veil:  'bgm09', // Vortex Dirge
  chromatic_giant: 'bgm05', // Stratospheric Starkness
};

export class MusicPlayer {
  constructor() {
    this.tracks = MUSIC_DB;
    this.index = 0;
    this.volume = DEFAULT_VOLUME;
    this.muted = false;
    this.playing = false;
    this.shuffle = false;
    this._audio = null;
    this._midi = null;
    this._duckFactor = 1.0;
    this._duckTimer = null;
    this._hudEl = null;
    this._userStarted = false;
    this._isDesktop = typeof window !== 'undefined' && Boolean(window.dpsDesktop);
    this._buildHUD();
    this._attachKeys();
    this._renderHUD();
  }

  _resolveAudioUrls(track) {
    if (track.isMidi) return [track.url];
    const base = track.url.replace(/\.(mp3|ogg|opus)$/i, '');
    if (this._isDesktop) {
      return [`${base}.opus`, `${base}.ogg`, `${base}.mp3`];
    }
    return [`${base}.ogg`, `${base}.mp3`, `${base}.opus`];
  }

  _effectiveVol() {
    return this.muted ? 0 : Math.max(0, Math.min(1, this.volume * this._duckFactor));
  }

  // Gentle dynamic ducking so SFX (clicks, backlash cracks, deaths, syzygy horns) sit clearly on top
  duckForSfx(factor = 0.58, holdMs = 420) {
    this._duckFactor = Math.min(this._duckFactor, factor);
    this._applyVolume();
    clearTimeout(this._duckTimer);
    this._duckTimer = setTimeout(() => {
      this._duckFactor = 1.0;
      this._applyVolume();
    }, holdMs);
  }

  _applyVolume() {
    const v = this._effectiveVol();
    if (this._audio) this._audio.volume = v;
    if (this._midi) this._midi.setVolume(v * 0.85);
  }

  getCurrentTrack() {
    return this.tracks[this.index] || this.tracks[0];
  }

  startOnGesture() {
    if (this._userStarted) return;
    this._userStarted = true;
    if (!this.playing) this.playIndex(this.index);
  }

  playRole(role, worldId = null) {
    let key = 'titlebgm';
    if (role === 'hiscore') key = 'hi-entry-bgm';
    else if (role === 'world' && worldId && WORLD_TRACK_KEYS[worldId]) key = WORLD_TRACK_KEYS[worldId];
    else if (role === 'gameplay') key = 'bgm01';
    const idx = this.tracks.findIndex(t => t.key === key);
    if (idx >= 0) {
      this.index = idx;
      if (this._userStarted || this.playing) {
        this.playIndex(idx);
      } else {
        this._renderHUD();
      }
    }
  }

  playIndex(idx) {
    this.index = ((idx % this.tracks.length) + this.tracks.length) % this.tracks.length;
    this._stopPlayback();
    const track = this.getCurrentTrack();
    this.playing = true;
    this._renderHUD();

    if (track.isMidi) {
      this._midi = new MidiSynth(
        track.key,
        track.url,
        this._effectiveVol() * 0.85,
        track.tempoScale || 1.0,
        track.trackMode || 'merge',
        track.canonNames || null,
        track.synthPreset || 'well_tempered_1087'
      );
      this._midi.play();
      return;
    }

    const candidates = this._resolveAudioUrls(track);
    let candIdx = 0;
    const audio = new Audio();
    audio.preload = 'auto';
    audio.volume = this._effectiveVol();
    this._audio = audio;

    const tryNext = () => {
      if (this._audio !== audio) return;
      if (candIdx >= candidates.length) return;
      audio.src = candidates[candIdx++];
      audio.play().catch(() => {});
    };

    audio.addEventListener('error', tryNext);
    audio.addEventListener('ended', () => {
      if (this._audio !== audio) return;
      this.next();
    });
    tryNext();
  }

  _stopPlayback() {
    if (this._audio) {
      try {
        this._audio.pause();
        this._audio.src = '';
      } catch (_) {}
      this._audio = null;
    }
    if (this._midi) {
      try { this._midi.stop(); } catch (_) {}
      this._midi = null;
    }
  }

  togglePlay() {
    this._userStarted = true;
    if (this.playing) {
      if (this._audio) this._audio.pause();
      if (this._midi) this._midi.stop();
      this.playing = false;
    } else {
      this.playIndex(this.index);
    }
    this._renderHUD();
  }

  next() {
    this._userStarted = true;
    if (this.shuffle) {
      const n = Math.floor(Math.random() * this.tracks.length);
      this.playIndex(n === this.index ? (n + 1) % this.tracks.length : n);
    } else {
      this.playIndex(this.index + 1);
    }
  }

  prev() {
    this._userStarted = true;
    this.playIndex(this.index - 1);
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, Number(v)));
    this._applyVolume();
    this._renderHUD();
  }

  setMuted(m) {
    this.muted = Boolean(m);
    this._applyVolume();
    this._renderHUD();
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  _openLink(url) {
    if (!url) return;
    if (window.dpsDesktop && typeof window.dpsDesktop.openUrl === 'function') {
      window.dpsDesktop.openUrl(url);
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  }

  _attachKeys() {
    document.addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.code === 'BracketLeft')  { e.preventDefault(); this.prev(); }
      if (e.code === 'BracketRight') { e.preventDefault(); this.next(); }
    });
  }

  _buildHUD() {
    if (typeof document === 'undefined') return;
    if (document.getElementById('musicDisplay')) return;

    if (!document.getElementById('tg-music-style')) {
      const s = document.createElement('style');
      s.id = 'tg-music-style';
      s.textContent = `
        #musicDisplay {
          position: fixed;
          left: 0; right: 0; bottom: 0;
          height: 30px;
          z-index: 420;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 0 12px;
          background: linear-gradient(90deg, rgba(0,10,28,0.94), rgba(8,14,42,0.94), rgba(0,10,28,0.94));
          border-top: 1px solid rgba(0,220,255,0.38);
          box-shadow: 0 -2px 14px rgba(0,180,255,0.16);
          font-family: 'Orbitron', 'Segoe UI', system-ui, sans-serif;
          font-size: 9px;
          color: #aaddff;
          pointer-events: all;
          user-select: none;
        }
        #musicDisplay .md-controls { display:flex; align-items:center; gap:5px; flex-shrink:0; }
        #musicDisplay .md-btn {
          background: rgba(0,35,70,0.85);
          border: 1px solid rgba(0,200,255,0.35);
          border-radius: 4px;
          color: #00eeff;
          font-family: inherit;
          font-size: 9px;
          padding: 2px 6px;
          cursor: pointer;
          line-height: 1.2;
          transition: background 0.12s, border-color 0.12s;
        }
        #musicDisplay .md-btn:hover { background: rgba(0,85,150,0.95); border-color: #00ffcc; color:#fff; }
        #musicDisplay .md-btn.on { border-color:#aa77ff; color:#ddbbff; background:rgba(70,30,120,0.75); }
        #musicDisplay .md-meta {
          display: flex; align-items: center; gap: 8px; min-width: 0; flex: 1;
          overflow: hidden; white-space: nowrap;
        }
        #musicDisplay #track-title {
          color: #00ffcc; font-weight: 700; font-size: 9.5px; letter-spacing: 0.06em;
          text-shadow: 0 0 8px rgba(0,255,204,0.45);
          overflow: hidden; text-overflow: ellipsis;
        }
        #musicDisplay .md-album {
          color: #ffbb55; font-size: 8.5px; letter-spacing: 0.05em; flex-shrink: 0;
        }
        #musicDisplay .md-rel {
          color: #aa88ff; font-size: 8px; padding: 1px 5px;
          border: 1px solid rgba(170,120,255,0.35); border-radius: 3px; flex-shrink: 0;
        }
        #musicDisplay .md-idx { color: #557799; font-size: 8px; flex-shrink: 0; }
        #musicDisplay .md-links { display:flex; align-items:center; gap:4px; flex-shrink:0; }
        #musicDisplay .md-link {
          display: inline-block; padding: 2px 5px; border-radius: 3px;
          font-size: 7.5px; font-weight: 700; letter-spacing: 0.05em;
          text-decoration: none; cursor: pointer; border: 1px solid transparent;
          background: rgba(0,25,55,0.75); color: #88ccff;
          transition: transform 0.1s, filter 0.12s;
        }
        #musicDisplay .md-link:hover { filter: brightness(1.3); transform: translateY(-1px); }
        #musicDisplay .md-link.sp { border-color: #1db95466; color: #44dd77; }
        #musicDisplay .md-link.sc { border-color: #ff550066; color: #ff8844; }
        #musicDisplay .md-link.td { border-color: #00eeff66; color: #00eeff; }
        #musicDisplay .md-link.am { border-color: #ffaa2266; color: #ffcc55; }
        #musicDisplay .md-link.ap { border-color: #ff559966; color: #ff88bb; }
        #musicDisplay .md-vol {
          display: flex; align-items: center; gap: 4px; flex-shrink: 0; color: #6699bb; font-size: 8px;
        }
        #musicDisplay input[type=range] { width: 54px; accent-color: #00eeff; cursor: pointer; height: 4px; }
        @media (max-width: 780px) {
          #musicDisplay .md-album, #musicDisplay .md-links { display: none; }
        }
      `;
      document.head.appendChild(s);
    }

    const bar = document.createElement('div');
    bar.id = 'musicDisplay';
    bar.setAttribute('role', 'region');
    bar.setAttribute('aria-label', 'Soundtrack Player');
    bar.innerHTML = `
      <div class="md-controls">
        <button class="md-btn" id="md-prev" title="Previous track ([)">◀</button>
        <button class="md-btn" id="md-play" title="Play / Pause">▶</button>
        <button class="md-btn" id="md-next" title="Next track (])">▶|</button>
        <button class="md-btn" id="md-shuf" title="Shuffle">🔀</button>
      </div>
      <div class="md-meta">
        <span style="color:#6688aa;flex-shrink:0;">♫</span>
        <span id="track-title">Gloomtide Abyssal</span>
        <span class="md-album" id="md-album"></span>
        <span class="md-rel" id="md-rel"></span>
        <span class="md-idx" id="md-idx">1/38</span>
      </div>
      <div class="md-links" id="md-links"></div>
      <div class="md-vol">
        <span id="md-vol-lbl">MUS 22%</span>
        <input type="range" id="md-vol-slider" min="0" max="100" value="22" aria-label="Music volume">
      </div>
    `;
    document.body.appendChild(bar);
    this._hudEl = bar;

    bar.querySelector('#md-prev').addEventListener('click', (e) => { e.stopPropagation(); this.prev(); });
    bar.querySelector('#md-play').addEventListener('click', (e) => { e.stopPropagation(); this.togglePlay(); });
    bar.querySelector('#md-next').addEventListener('click', (e) => { e.stopPropagation(); this.next(); });
    bar.querySelector('#md-shuf').addEventListener('click', (e) => {
      e.stopPropagation();
      this.shuffle = !this.shuffle;
      this._renderHUD();
    });
    const slider = bar.querySelector('#md-vol-slider');
    slider.addEventListener('input', (e) => {
      e.stopPropagation();
      this.setVolume(parseInt(slider.value, 10) / 100);
    });
  }

  _renderHUD() {
    if (!this._hudEl) return;
    const t = this.getCurrentTrack();
    const titleEl = this._hudEl.querySelector('#track-title');
    const albumEl = this._hudEl.querySelector('#md-album');
    const relEl   = this._hudEl.querySelector('#md-rel');
    const idxEl   = this._hudEl.querySelector('#md-idx');
    const playBtn = this._hudEl.querySelector('#md-play');
    const shufBtn = this._hudEl.querySelector('#md-shuf');
    const linksEl = this._hudEl.querySelector('#md-links');
    const volLbl  = this._hudEl.querySelector('#md-vol-lbl');
    const slider  = this._hudEl.querySelector('#md-vol-slider');

    const artist = t.isMidi ? (t.composer || 'Baroque Moog') : 'Douglas P. Stoothoff';
    if (titleEl) titleEl.textContent = `${t.title_label} — ${artist}`;
    if (albumEl) albumEl.textContent = t.album ? `[${t.album}]` : '';
    if (relEl) {
      relEl.textContent = t.release_number ? (t.isMidi ? t.release_number : `Rel. ${t.release_number}`) : '';
      relEl.style.display = t.release_number ? 'inline-block' : 'none';
    }
    if (idxEl) idxEl.textContent = `${this.index + 1}/${this.tracks.length}`;
    if (playBtn) playBtn.textContent = this.playing ? '⏸' : '▶';
    if (shufBtn) shufBtn.classList.toggle('on', this.shuffle);
    if (volLbl) volLbl.textContent = this.muted ? 'MUTE' : `MUS ${Math.round(this.volume * 100)}%`;
    if (slider) slider.value = String(Math.round(this.volume * 100));

    if (linksEl) {
      linksEl.innerHTML = '';
      if (t.isMidi) {
        const tag = document.createElement('span');
        tag.style.cssText = 'color:#aa88ff;font-size:8px;letter-spacing:0.06em;';
        tag.textContent = 'MOOG SYNTH MIDI';
        linksEl.appendChild(tag);
      } else {
        const defs = [
          ['SP', 'sp', t.spotify,    'Listen on Spotify'],
          ['SC', 'sc', t.soundcloud, 'Listen on SoundCloud'],
          ['TD', 'td', t.tidal,      'Listen on Tidal'],
          ['AM', 'am', t.amazon,     'Listen on Amazon Music'],
          ['AP', 'ap', t.apple,      'Listen on Apple Music'],
        ];
        for (const [label, cls, url, tip] of defs) {
          if (!url) continue;
          const a = document.createElement('button');
          a.type = 'button';
          a.className = `md-link ${cls}`;
          a.textContent = label;
          a.title = tip;
          a.addEventListener('click', (e) => {
            e.stopPropagation();
            this._openLink(url);
          });
          linksEl.appendChild(a);
        }
      }
    }
  }
}

export const musicPlayer = new MusicPlayer();
if (typeof window !== 'undefined') window._musicPlayer = musicPlayer;
