import type {
  Project, FlowNode, Asset, MacroStep, WindowInfo, AppSettings,
} from './index';

interface GClickerAPI {
  window: {
    minimize: () => void;
    maximize: () => void;
    close:    () => void;
  };
  projects: {
    list:      ()                                              => Promise<Project[]>;
    get:       (id: string)                                   => Promise<Project | null>;
    create:    (name: string)                                 => Promise<Project>;
    update:    (id: string, patch: Partial<Project>)          => Promise<boolean>;
    delete:    (id: string)                                   => Promise<boolean>;
    setActive: (id: string, active: boolean)                  => Promise<boolean>;
  };
  nodes: {
    listByProject:   (projectId: string)                                                           => Promise<FlowNode[]>;
    upsert:          (node: Partial<FlowNode>)                                                     => Promise<string>;
    delete:          (id: string)                                                                  => Promise<boolean>;
    deleteByProject: (projectId: string)                                                           => Promise<boolean>;
    saveFlow: (
      projectId: string,
      nodeRows: { id: string; type: string; configJson: string }[],
      edgesJson: string,
    ) => Promise<boolean>;
  };
  assets: {
    listByProject: (projectId: string)                                          => Promise<Asset[]>;
    save:          (projectId: string, buffer: Buffer, filename: string)        => Promise<{ id: string; filePath: string }>;
    delete:        (id: string)                                                 => Promise<boolean>;
  };
  engine: {
    start:    (projectId: string)                             => Promise<{ status: string; projectId?: string }>;
    stop:     ()                                              => Promise<{ status: string }>;
    status:   ()                                              => Promise<{ running: boolean; pid: number | null }>;
    onLog:     (cb: (msg: string) => void)                         => () => void;
    onStopped: (cb: (projectId: string) => void)                   => () => void;
    onHotkey:  (cb: (event: 'start' | 'stop' | 'panic') => void)  => () => void;
  };
  recorder: {
    listWindows: ()                  => Promise<WindowInfo[]>;
    start:       (win: WindowInfo)   => Promise<{ status: string }>;
    stop:        ()                  => Promise<{ status: string; steps: MacroStep[] }>;
    status:      ()                  => Promise<{ recording: boolean; stepCount: number }>;
    testRun:     (opts: {
      steps: MacroStep[];
      windowTitle: string;
      windowProcess: string;
      naturalTiming: boolean;
      delay: number;
    })                               => Promise<{ status: string }>;
    onStep:        (cb: (step: MacroStep) => void)     => () => void;
    onAutoStopped: (cb: (steps: MacroStep[]) => void)  => () => void;
  };
  coords: {
    pick: () => Promise<{ x: number; y: number } | null>;
  };
  region: {
    pick: () => Promise<{ x: number; y: number; w: number; h: number } | null>;
  };
  settings: {
    get: ()                               => Promise<AppSettings>;
    set: (patch: Partial<AppSettings>)   => Promise<AppSettings>;
  };
  scripts: {
    export:         (projectId: string)  => Promise<string | null>;
    exportToFile:   (projectId: string)  => Promise<string | null>;
    importFromFile: ()                   => Promise<string | null>;
    import:         (json: string)       => Promise<string | null>;
    duplicate:      (projectId: string)  => Promise<string | null>;
  };
}

declare global {
  interface Window {
    gclicker: GClickerAPI;
  }
}

export {};
