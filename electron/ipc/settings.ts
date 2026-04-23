import { IpcMain, app } from 'electron';
import path from 'path';
import fs from 'fs';

export interface AppSettings {
  pythonPath: string;
  scanIntervalMs: number;
  startKey: string;
  stopKey: string;
  panicKey: string;
}

const DEFAULTS: AppSettings = {
  pythonPath: 'python',
  scanIntervalMs: 100,
  startKey: 'F5',
  stopKey: 'F6',
  panicKey: 'F7',
};

function settingsPath() {
  return path.join(app.getAppPath(), 'settings.json');
}

export function loadSettings(): AppSettings {
  try {
    const raw = fs.readFileSync(settingsPath(), 'utf-8');
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveSettings(s: AppSettings): void {
  fs.writeFileSync(settingsPath(), JSON.stringify(s, null, 2), 'utf-8');
}

export function registerSettingsHandlers(ipcMain: IpcMain, onHotkeyChange: (s: AppSettings) => void) {
  ipcMain.handle('settings:get', () => loadSettings());

  ipcMain.handle('settings:set', (_e, patch: Partial<AppSettings>) => {
    const updated = { ...loadSettings(), ...patch };
    saveSettings(updated);
    if (patch.startKey !== undefined || patch.stopKey !== undefined || patch.panicKey !== undefined) {
      onHotkeyChange(updated);
    }
    return updated;
  });
}
