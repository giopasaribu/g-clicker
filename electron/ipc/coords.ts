import { IpcMain, BrowserWindow, screen, app } from 'electron';
import path from 'path';

function getMainWin() {
  return BrowserWindow.getAllWindows().find((w) => !w.isDestroyed() && !w.isAlwaysOnTop()) ?? null;
}

export function registerCoordsHandlers(ipcMain: IpcMain) {
  ipcMain.handle('coords:pick', () => {
    return new Promise<{ x: number; y: number } | null>((resolve) => {
      const mainWin = getMainWin();
      const alreadyMinimized = mainWin?.isMinimized() ?? true;

      // Minimize first, then show overlay once animation settles
      if (!alreadyMinimized) mainWin?.minimize();

      setTimeout(() => {
        const { width, height } = screen.getPrimaryDisplay().bounds;
        const display = screen.getPrimaryDisplay();

        const overlay = new BrowserWindow({
          width,
          height,
          x: display.bounds.x,
          y: display.bounds.y,
          frame: false,
          transparent: true,
          alwaysOnTop: true,
          skipTaskbar: true,
          resizable: false,
          movable: false,
          fullscreen: false,
          hasShadow: false,
          webPreferences: {
            nodeIntegration: true,
            contextIsolation: false,
          },
        });

        overlay.setIgnoreMouseEvents(false);
        overlay.loadFile(path.join(app.getAppPath(), 'electron', 'overlay.html'));

        overlay.webContents.on('did-fail-load', () => {
          overlay.loadFile(
            path.join(process.resourcesPath ?? app.getAppPath(), 'electron', 'overlay.html')
          );
        });

        let finished = false;
        function finish(coords: { x: number; y: number } | null) {
          if (finished) return;
          finished = true;
          overlay.close();
          if (!alreadyMinimized) mainWin?.restore();
          resolve(coords);
        }

        overlay.webContents.ipc.on('overlay:pick', (_e, coords: { x: number; y: number }) => finish(coords));
        overlay.webContents.ipc.on('overlay:cancel', () => finish(null));
        overlay.on('closed', () => finish(null));

      }, 300); // wait for minimize animation
    });
  });
}
