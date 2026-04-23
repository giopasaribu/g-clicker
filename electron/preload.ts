import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('gclicker', {
  window: {
    minimize: () => ipcRenderer.send('window:minimize'),
    maximize: () => ipcRenderer.send('window:maximize'),
    close:    () => ipcRenderer.send('window:close'),
  },

  projects: {
    list:      ()                                                       => ipcRenderer.invoke('projects:list'),
    get:       (id: string)                                             => ipcRenderer.invoke('projects:get', id),
    create:    (name: string)                                           => ipcRenderer.invoke('projects:create', name),
    update:    (id: string, patch: Record<string, unknown>)             => ipcRenderer.invoke('projects:update', id, patch),
    delete:    (id: string)                                             => ipcRenderer.invoke('projects:delete', id),
    setActive: (id: string, active: boolean)                            => ipcRenderer.invoke('projects:setActive', id, active),
  },

  nodes: {
    listByProject:  (projectId: string)              => ipcRenderer.invoke('nodes:listByProject', projectId),
    upsert:         (node: unknown)                   => ipcRenderer.invoke('nodes:upsert', node),
    delete:         (id: string)                      => ipcRenderer.invoke('nodes:delete', id),
    deleteByProject:(projectId: string)               => ipcRenderer.invoke('nodes:deleteByProject', projectId),
    saveFlow: (
      projectId: string,
      nodeRows: unknown[],
      edgesJson: string,
    ) => ipcRenderer.invoke('nodes:saveFlow', projectId, nodeRows, edgesJson),
  },

  assets: {
    listByProject: (projectId: string)                                        => ipcRenderer.invoke('assets:listByProject', projectId),
    save:          (projectId: string, buffer: Buffer, filename: string)      => ipcRenderer.invoke('assets:save', projectId, buffer, filename),
    delete:        (id: string)                                               => ipcRenderer.invoke('assets:delete', id),
  },

  recorder: {
    listWindows: ()                 => ipcRenderer.invoke('recorder:listWindows'),
    start:  (win: unknown)          => ipcRenderer.invoke('recorder:start', win),
    stop:   ()                      => ipcRenderer.invoke('recorder:stop'),
    status: ()                      => ipcRenderer.invoke('recorder:status'),
    testRun:(opts: unknown)         => ipcRenderer.invoke('recorder:testRun', opts),
    onStep: (cb: (step: unknown) => void) => {
      ipcRenderer.on('recorder:step', (_e, step) => cb(step));
      return () => ipcRenderer.removeAllListeners('recorder:step');
    },
    onAutoStopped: (cb: (steps: unknown[]) => void) => {
      const handler = (_e: Electron.IpcRendererEvent, steps: unknown[]) => cb(steps);
      ipcRenderer.on('recorder:auto-stopped', handler);
      return () => ipcRenderer.removeListener('recorder:auto-stopped', handler);
    },
  },

  coords: {
    pick: () => ipcRenderer.invoke('coords:pick'),
  },

  region: {
    pick: () => ipcRenderer.invoke('region:pick'),
  },

  engine: {
    start:  (projectId: string)     => ipcRenderer.invoke('engine:start', projectId),
    stop:   ()                      => ipcRenderer.invoke('engine:stop'),
    status: ()                      => ipcRenderer.invoke('engine:status'),
    onLog:  (cb: (msg: string) => void) => {
      ipcRenderer.on('engine:log', (_e, msg) => cb(msg));
      return () => ipcRenderer.removeAllListeners('engine:log');
    },
    onStopped: (cb: (projectId: string) => void) => {
      const handler = (_e: Electron.IpcRendererEvent, pid: string) => cb(pid);
      ipcRenderer.on('engine:stopped', handler);
      return () => ipcRenderer.removeListener('engine:stopped', handler);
    },
    onHotkey: (cb: (event: 'start' | 'stop' | 'panic') => void) => {
      const handler = (_e: Electron.IpcRendererEvent, evt: 'start' | 'stop' | 'panic') => cb(evt);
      ipcRenderer.on('hotkey:start', (_e) => cb('start'));
      ipcRenderer.on('hotkey:stop',  (_e) => cb('stop'));
      ipcRenderer.on('hotkey:panic', (_e) => cb('panic'));
      return () => {
        ipcRenderer.removeAllListeners('hotkey:start');
        ipcRenderer.removeAllListeners('hotkey:stop');
        ipcRenderer.removeAllListeners('hotkey:panic');
      };
    },
  },

  settings: {
    get: ()                               => ipcRenderer.invoke('settings:get'),
    set: (patch: Record<string, unknown>) => ipcRenderer.invoke('settings:set', patch),
  },

  scripts: {
    export:         (projectId: string)  => ipcRenderer.invoke('scripts:export', projectId),
    exportToFile:   (projectId: string)  => ipcRenderer.invoke('scripts:exportToFile', projectId),
    importFromFile: ()                   => ipcRenderer.invoke('scripts:importFromFile'),
    import:         (json: string)       => ipcRenderer.invoke('scripts:import', json),
    duplicate:      (projectId: string)  => ipcRenderer.invoke('scripts:duplicate', projectId),
  },
});
