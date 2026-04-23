import { IpcMain, BrowserWindow, app, screen } from 'electron';
import { spawn, ChildProcess } from 'child_process';
import path from 'path';

let recorderProcess: ChildProcess | null = null;
const collectedSteps: unknown[] = [];
let minimizedForRecording = false;
let indicatorWin: BrowserWindow | null = null;

function getMainWin() {
  return BrowserWindow.getAllWindows().find((w) => !w.isDestroyed() && !w.isAlwaysOnTop()) ?? null;
}

function showRecordingIndicator() {
  if (indicatorWin && !indicatorWin.isDestroyed()) return;
  const display = screen.getPrimaryDisplay();
  const { width, height } = display.workAreaSize;
  indicatorWin = new BrowserWindow({
    width: 270, height: 40,
    x: display.bounds.x + width - 280,
    y: display.bounds.y + height - 56,
    frame: false, transparent: true, alwaysOnTop: true,
    skipTaskbar: true, resizable: false, focusable: false, hasShadow: false,
    webPreferences: { nodeIntegration: false, contextIsolation: true },
  });
  indicatorWin.setIgnoreMouseEvents(true);
  indicatorWin.loadFile(path.join(app.getAppPath(), 'electron', 'recording-indicator.html'));
  indicatorWin.on('closed', () => { indicatorWin = null; });
}

function hideRecordingIndicator() {
  if (indicatorWin && !indicatorWin.isDestroyed()) indicatorWin.close();
  indicatorWin = null;
}

const python = () => process.platform === 'win32' ? 'python' : 'python3';
const engineDir = () => path.join(app.getAppPath(), 'engine');

function engineScript(name: string) {
  return path.join(engineDir(), name);
}

export function registerRecorderHandlers(ipcMain: IpcMain) {

  // ── List open windows ──────────────────────────────────────────────────
  ipcMain.handle('recorder:listWindows', () =>
    new Promise<unknown[]>((resolve) => {
      const proc = spawn(python(), [engineScript('windows_util.py')], {
        cwd: engineDir(),
        env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
      });
      let out = '';
      proc.stdout?.on('data', (d: Buffer) => { out += d.toString(); });
      proc.stderr?.on('data', (d: Buffer) => {
        console.error('[recorder:listWindows]', d.toString().trim());
      });
      proc.on('close', () => {
        try { resolve(JSON.parse(out)); }
        catch { resolve([]); }
      });
    })
  );

  // ── Start recording ────────────────────────────────────────────────────
  ipcMain.handle('recorder:start', (_e, win: {
    title: string; process: string; x: number; y: number; w: number; h: number;
  }) => {
    if (recorderProcess) return { status: 'already_recording' };

    collectedSteps.length = 0;

    // Minimize so g-clicker isn't in the way during recording
    const mainWin = getMainWin();
    if (mainWin && !mainWin.isMinimized()) {
      minimizedForRecording = true;
      mainWin.minimize();
    } else {
      minimizedForRecording = false;
    }

    recorderProcess = spawn(python(), [
      engineScript('recorder.py'),
      '--window-title',   win.title,
      '--window-process', win.process,
      '--window-x', String(win.x),
      '--window-y', String(win.y),
      '--window-w', String(win.w),
      '--window-h', String(win.h),
    ], {
      cwd: engineDir(),
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
    });

    let buf = '';
    recorderProcess.stdout?.on('data', (data: Buffer) => {
      buf += data.toString();
      const lines = buf.split('\n');
      buf = lines.pop() ?? '';          // keep any incomplete line

      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const step = JSON.parse(line);
          if (step.type === '__ready__') continue;
          if (step.type === '__stop__') {
            recorderProcess?.kill('SIGTERM');
            recorderProcess = null;
            hideRecordingIndicator();
            if (minimizedForRecording) {
              minimizedForRecording = false;
              const mainWin = getMainWin();
              if (mainWin?.isMinimized()) mainWin.restore();
            }
            getMainWin()
              ?.webContents.send('recorder:auto-stopped', [...collectedSteps]);
            return;
          }
          collectedSteps.push(step);
          getMainWin()
            ?.webContents.send('recorder:step', step);
        } catch {
          // ignore non-JSON stdout noise
        }
      }
    });

    recorderProcess.stderr?.on('data', (d: Buffer) => {
      console.error('[recorder]', d.toString().trim());
    });

    recorderProcess.on('exit', () => {
      recorderProcess = null;
      hideRecordingIndicator();
    });

    showRecordingIndicator();
    return { status: 'started' };
  });

  // ── Stop recording ─────────────────────────────────────────────────────
  ipcMain.handle('recorder:stop', () => {
    recorderProcess?.kill('SIGTERM');
    recorderProcess = null;
    hideRecordingIndicator();
    if (minimizedForRecording) {
      minimizedForRecording = false;
      const mainWin = getMainWin();
      if (mainWin?.isMinimized()) mainWin.restore();
    }
    return { status: 'stopped', steps: [...collectedSteps] };
  });

  // ── Status ─────────────────────────────────────────────────────────────
  ipcMain.handle('recorder:status', () => ({
    recording: recorderProcess !== null,
    stepCount: collectedSteps.length,
  }));

  // ── Test run ───────────────────────────────────────────────────────────
  ipcMain.handle('recorder:testRun', (_e, opts: {
    steps: unknown[];
    windowTitle: string;
    windowProcess: string;
    naturalTiming: boolean;
    delay: number;
  }) => {
    const args = [
      engineScript('executor.py'),
      '--test-run',
      '--steps',           JSON.stringify(opts.steps),
      '--window-title',    opts.windowTitle,
      '--window-process',  opts.windowProcess,
      '--delay',           String(opts.delay),
    ];
    if (opts.naturalTiming) args.push('--natural-timing');

    const proc = spawn(python(), args, {
      cwd: engineDir(),
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
    });

    const sender = getMainWin()?.webContents;
    proc.stdout?.on('data', (d: Buffer) => {
      sender?.send('engine:log', d.toString().trim());
    });
    proc.stderr?.on('data', (d: Buffer) => {
      sender?.send('engine:log', `[ERR] ${d.toString().trim()}`);
    });

    return { status: 'running' };
  });
}
