import { IpcMain, BrowserWindow, ipcMain as globalIpcMain, screen, app } from 'electron';
import path from 'path';

let regionWin: BrowserWindow | null = null;

function getMainWin() {
  return BrowserWindow.getAllWindows().find((w) => !w.isDestroyed() && !w.isAlwaysOnTop()) ?? null;
}

export function registerRegionHandlers(ipcMain: IpcMain) {
  ipcMain.handle('region:pick', () => {
    return new Promise<{ x: number; y: number; w: number; h: number } | null>((resolve) => {
      if (regionWin) { resolve(null); return; }

      const mainWin = getMainWin();
      const alreadyMinimized = mainWin?.isMinimized() ?? true;

      if (!alreadyMinimized) mainWin?.minimize();

      setTimeout(() => {
        const display = screen.getPrimaryDisplay();
        const { width, height } = display.bounds;

        regionWin = new BrowserWindow({
          width,
          height,
          x: display.bounds.x,
          y: display.bounds.y,
          transparent: true,
          frame: false,
          alwaysOnTop: true,
          skipTaskbar: true,
          hasShadow: false,
          webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
          },
        });

        regionWin.loadFile(path.join(app.getAppPath(), 'electron', 'region-overlay.html'));
        regionWin.setIgnoreMouseEvents(false);

        let finished = false;
        function finish(rect: { x: number; y: number; w: number; h: number } | null) {
          if (finished) return;
          finished = true;
          globalIpcMain.removeListener('region:pick-result', onResult);
          globalIpcMain.removeListener('region:cancel', onCancel);
          regionWin?.close();
          regionWin = null;
          if (!alreadyMinimized) mainWin?.restore();
          resolve(rect);
        }

        function onResult(_e: Electron.IpcMainEvent, rect: { x: number; y: number; w: number; h: number }) {
          finish(rect);
        }
        function onCancel() { finish(null); }

        globalIpcMain.once('region:pick-result', onResult);
        globalIpcMain.once('region:cancel', onCancel);

        regionWin.on('closed', () => {
          globalIpcMain.removeListener('region:pick-result', onResult);
          globalIpcMain.removeListener('region:cancel', onCancel);
          regionWin = null;
          if (!alreadyMinimized) mainWin?.restore();
          resolve(null);
        });
      }, 300);
    });
  });
}
