// desktop/main.js — Electron Desktop Shell for Tidal Genesis (v4.00)
const { app, BrowserWindow, protocol, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');

const LIVE_ROOT = path.join(__dirname, '..', 'live');
const UNPACKED_LIVE = LIVE_ROOT.replace('app.asar', 'app.asar.unpacked');
const SAVE_FILE = path.join(app.getPath('userData'), 'tidal_genesis_archive_v4.json');
const PROBE_MODE = process.env.TG_PROBE === '1';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ogg': 'audio/ogg',
  '.opus': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.mid': 'audio/midi',
  '.doi': 'application/octet-stream',
  '.doa': 'application/octet-stream',
  '.geo': 'application/octet-stream',
  '.ndc': 'application/octet-stream',
  '.dxf': 'text/plain; charset=utf-8',
};

protocol.registerSchemesAsPrivileged([
  { scheme: 'tidal', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } },
]);

function resolveAsset(rel) {
  const clean = decodeURIComponent(rel).replace(/^\/+/, '');
  if (clean.includes('..')) return null;
  const pUnpacked = path.join(UNPACKED_LIVE, clean);
  if (fs.existsSync(pUnpacked) && fs.statSync(pUnpacked).isFile()) return pUnpacked;
  const pMain = path.join(LIVE_ROOT, clean);
  if (fs.existsSync(pMain) && fs.statSync(pMain).isFile()) return pMain;
  return null;
}

ipcMain.on('tg-save-sync', (ev, payload) => {
  try {
    fs.writeFileSync(SAVE_FILE, String(payload || '{}'), 'utf8');
    ev.returnValue = true;
  } catch (_) {
    ev.returnValue = false;
  }
});

ipcMain.on('tg-load-sync', (ev) => {
  try {
    ev.returnValue = fs.existsSync(SAVE_FILE) ? fs.readFileSync(SAVE_FILE, 'utf8') : null;
  } catch (_) {
    ev.returnValue = null;
  }
});

ipcMain.on('tg-quit', () => { app.quit(); });
ipcMain.on('tg-open-url', (_ev, url) => {
  if (typeof url === 'string' && /^https?:\/\//i.test(url)) shell.openExternal(url);
});

app.whenReady().then(() => {
  protocol.handle('tidal', (request) => {
    const u = new URL(request.url);
    const rel = (u.pathname === '/' || !u.pathname) ? 'index.html' : u.pathname;
    const fp = resolveAsset(rel);
    if (!fp) return new Response('Not Found', { status: 404 });
    const ext = path.extname(fp).toLowerCase();
    const buf = fs.readFileSync(fp);
    return new Response(buf, { status: 200, headers: { 'Content-Type': MIME[ext] || 'application/octet-stream' } });
  });

  const win = new BrowserWindow({
    width: 1280,
    height: 760,
    backgroundColor: '#000010',
    title: 'Tidal Genesis v4.00',
    icon: path.join(__dirname, 'icon.png'),
    show: !PROBE_MODE,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  win.setMenuBarVisibility(false);
  if (PROBE_MODE) win.webContents.setAudioMuted(true);
  win.loadURL('tidal://app/index.html');

  if (PROBE_MODE) {
    const start = Date.now();
    const poll = setInterval(async () => {
      try {
        const res = await win.webContents.executeJavaScript(`(() => {
          if (!window.TG_GAME) return null;
          const st = window.TG_GAME.getState();
          if (!st.wasmReady || !st.polyasset.geo) return null;
          return {
            origin: location.origin,
            game: st.version,
            screen: st.screen,
            wasm: st.wasm,
            polyasset: st.polyasset,
            musicTrack: st.musicTrack,
            musicVol: st.musicVolume,
            desk: Boolean(window.dpsDesktop),
          };
        })()`);
        if (res) {
          clearInterval(poll);
          console.log('PROBE ' + JSON.stringify({ version: app.getVersion(), ...res }));
          app.quit();
        } else if (Date.now() - start > 45000) {
          clearInterval(poll);
          console.error('PROBE TIMEOUT');
          app.exit(1);
        }
      } catch (_) {}
    }, 300);
  }
});

app.on('window-all-closed', () => app.quit());
