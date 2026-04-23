import { IpcMain, BrowserWindow, app } from 'electron';
import { spawn, ChildProcess } from 'child_process';
import path from 'path';

let engineProcess: ChildProcess | null = null;

/** Called directly from globalShortcut handlers — no renderer round-trip. */
export function forceStop(): void {
  if (engineProcess) {
    engineProcess.kill('SIGTERM');
    // Don't null here — on('exit') handles cleanup and sends engine:stopped
  }
}

export function registerEngineHandlers(ipcMain: IpcMain) {
  ipcMain.handle('engine:start', (_e, projectId: string) => {
    if (engineProcess) return { status: 'already_running' };

    const enginePath = path.join(app.getAppPath(), 'engine', 'main.py');
    const python = process.platform === 'win32' ? 'python' : 'python3';

    engineProcess = spawn(python, [enginePath, '--project', projectId], {
      cwd: path.join(app.getAppPath(), 'engine'),
      env: { ...process.env, GCLICKER_APP_PATH: app.getAppPath() },
    });

    engineProcess.stdout?.on('data', (data: Buffer) => {
      const msg = data.toString().trim();
      BrowserWindow.getAllWindows()[0]?.webContents.send('engine:log', msg);
    });

    engineProcess.stderr?.on('data', (data: Buffer) => {
      const msg = `[ERR] ${data.toString().trim()}`;
      BrowserWindow.getAllWindows()[0]?.webContents.send('engine:log', msg);
    });

    engineProcess.on('exit', (code) => {
      engineProcess = null;
      const win = BrowserWindow.getAllWindows()[0];
      win?.webContents.send('engine:log', `[engine] Exited (code ${code})`);
      win?.webContents.send('engine:stopped', projectId);
    });

    return { status: 'started', projectId };
  });

  ipcMain.handle('engine:stop', () => {
    if (engineProcess) {
      engineProcess.kill('SIGTERM');
      engineProcess = null;
      return { status: 'stopped' };
    }
    return { status: 'not_running' };
  });

  ipcMain.handle('engine:status', () => {
    return { running: engineProcess !== null, pid: engineProcess?.pid ?? null };
  });
}
