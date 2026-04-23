import { app, BrowserWindow, ipcMain, shell, globalShortcut } from 'electron';
import path from 'path';
import { initDb } from '../db/database';
import { registerProjectHandlers } from './ipc/projects';
import { registerNodeHandlers } from './ipc/nodes';
import { registerAssetHandlers } from './ipc/assets';
import { registerEngineHandlers, forceStop } from './ipc/engine';
import { registerCoordsHandlers } from './ipc/coords';
import { registerRecorderHandlers } from './ipc/recorder';
import { registerSettingsHandlers, loadSettings, type AppSettings } from './ipc/settings';
import { registerRegionHandlers } from './ipc/region';
import { registerScriptHandlers } from './ipc/scripts';

const isDev = process.env.NODE_ENV === 'development';

let mainWindow: BrowserWindow | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    backgroundColor: '#0f0f0f',
    titleBarStyle: 'hiddenInset',
    frame: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
    icon: path.join(app.getAppPath(), 'assets', 'icon.ico'),
  });

  if (isDev) {
    mainWindow.loadURL('http://localhost:3000');
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(app.getAppPath(), 'renderer', 'out', 'index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function registerHotkeys(s: AppSettings) {
  globalShortcut.unregisterAll();
  // Start still needs renderer (must know active project ID)
  if (s.startKey) {
    try { globalShortcut.register(s.startKey, () => mainWindow?.webContents.send('hotkey:start')); } catch {}
  }
  // Stop/Panic kill the engine directly — no renderer round-trip needed, works from any window
  if (s.stopKey) {
    try { globalShortcut.register(s.stopKey,  () => forceStop()); } catch {}
  }
  if (s.panicKey) {
    try { globalShortcut.register(s.panicKey, () => forceStop()); } catch {}
  }
}

app.whenReady().then(async () => {
  await initDb();

  registerProjectHandlers(ipcMain);
  registerNodeHandlers(ipcMain);
  registerAssetHandlers(ipcMain);
  registerEngineHandlers(ipcMain);
  registerCoordsHandlers(ipcMain);
  registerRecorderHandlers(ipcMain);
  registerRegionHandlers(ipcMain);
  registerScriptHandlers(ipcMain);
  registerSettingsHandlers(ipcMain, registerHotkeys);

  const settings = loadSettings();
  registerHotkeys(settings);

  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

app.on('will-quit', () => globalShortcut.unregisterAll());

// Window control IPC (for custom title bar)
ipcMain.on('window:minimize', () => mainWindow?.minimize());
ipcMain.on('window:maximize', () => {
  if (mainWindow?.isMaximized()) mainWindow.restore();
  else mainWindow?.maximize();
});
ipcMain.on('window:close', () => mainWindow?.close());
