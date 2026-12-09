'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('OPIFEX_DESKTOP', {
  isElectron: true,
  minimize: () => ipcRenderer.send('win-minimize'),
  maximize: () => ipcRenderer.send('win-maximize'),
  toggleFullscreen: () => ipcRenderer.send('win-fullscreen'),
  close: () => ipcRenderer.send('win-close'),
});
