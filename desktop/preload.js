// desktop/preload.js — Context-Isolated Desktop Bridge for Tidal Genesis v4.00
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('dpsDesktop', {
  isDesktop: true,
  saveSync: (jsonStr) => ipcRenderer.sendSync('tg-save-sync', jsonStr),
  loadSync: () => ipcRenderer.sendSync('tg-load-sync'),
  quit: () => ipcRenderer.send('tg-quit'),
  openUrl: (url) => ipcRenderer.send('tg-open-url', url),
  openExternal: (url) => ipcRenderer.send('tg-open-url', url),
});
