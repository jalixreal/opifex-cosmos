'use strict';

const path = require('path');
const { app, BrowserWindow, ipcMain, session } = require('electron');
const { startServer, PORT } = require('../server');

let mainWindow = null;
let serverRef = null;

// Allow our local self-signed HTTPS certificate for localhost/127.0.0.1 only
app.on('certificate-error', (event, webContents, url, error, certificate, callback) => {
  if (url.startsWith(`https://localhost:${PORT}`) || url.startsWith(`https://127.0.0.1:${PORT}`)) {
    event.preventDefault();
    callback(true);
  } else {
    callback(false);
  }
});

async function createWindow() {
  try {
    const started = await startServer();
    serverRef = started.server;
  } catch (err) {
    // If port is already bound by an existing instance, still open the UI
    if (err.code !== 'EADDRINUSE') throw err;
  }

  // Grant camera/media permissions cleanly for local webcam fallback
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    if (permission === 'media' || permission === 'clipboard-read') {
      callback(true);
    } else {
      callback(false);
    }
  });

  mainWindow = new BrowserWindow({
    width: 1480,
    height: 920,
    minWidth: 1080,
    minHeight: 700,
    frame: false,
    backgroundColor: '#030308',
    icon: path.join(__dirname, '..', 'public', 'logo.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false,
    },
  });

  mainWindow.loadURL(`https://localhost:${PORT}/`);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.on('win-minimize', () => mainWindow?.minimize());
ipcMain.on('win-maximize', () => {
  if (!mainWindow) return;
  if (mainWindow.isMaximized()) mainWindow.unmaximize();
  else mainWindow.maximize();
});
ipcMain.on('win-fullscreen', () => {
  if (!mainWindow) return;
  mainWindow.setFullScreen(!mainWindow.isFullScreen());
});
ipcMain.on('win-close', () => mainWindow?.close());

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (serverRef) {
    try { serverRef.close(); } catch {}
  }
  app.quit();
});
