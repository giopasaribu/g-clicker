export type NodeType = 'TRIGGER' | 'ACTION' | 'CONDITION';

export interface Project {
  id: string;
  name: string;
  isActive: boolean;
  createdAt: string;
  flowEdgesJson?: string;
}

export interface FlowNode {
  id: string;
  projectId: string;
  type: NodeType;
  configJson: string;
}

export interface Asset {
  id: string;
  projectId: string;
  filePath: string;
}

export interface SearchRegion {
  relX: number;  // 0.0–1.0 of target window width
  relY: number;
  relW: number;
  relH: number;
}

// Config shapes stored in configJson
export interface TriggerConfig {
  label: string;
  mode: 'image' | 'coordinate' | 'manual';
  // shared
  targetWindow?: TargetWindow;
  // image mode
  assetId?: string;
  assetFilePath?: string;
  matchThreshold: number;
  scaleMin: number;
  scaleMax: number;
  ocrText?: string;
  searchRegion?: SearchRegion;
  // coordinate mode
  coordinate?: { relX: number; relY: number };
  coordinateTolerance?: number;
  // manual / loop mode
  loopMode?: 'infinite' | 'limited' | 'stopKey';
  maxLoops?: number;
  stopKey?: string;
}

export interface TargetWindow {
  title: string;
  process: string;
  snapshotX: number;
  snapshotY: number;
  snapshotW: number;
  snapshotH: number;
}

export interface WindowInfo {
  hwnd: number;
  title: string;
  process: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export type ActionType = 'macro' | 'findAndClick' | 'waitForText';

export interface ActionConfig {
  label: string;
  actionType?: ActionType;
  targetWindow?: TargetWindow;
  // Macro action
  macro: MacroStep[];
  delay: number;
  useNaturalTiming: boolean;
  // Text search actions
  searchText?: string;
  searchRegion?: SearchRegion;
  textMatchMode?: 'contains' | 'exact' | 'startsWith';
  textTimeout?: number;
}

export interface ConditionConfig {
  label: string;
  expression: string;
}

export interface MacroStep {
  type: 'click' | 'rightclick' | 'middleclick' | 'doubleclick' | 'move' | 'scroll' | 'keydown' | 'keyup' | 'type' | 'wait';
  relX?: number;
  relY?: number;
  absX?: number;
  absY?: number;
  key?: string;
  text?: string;
  dx?: number;
  dy?: number;
  duration?: number;
  timestamp?: number;
}

export interface AppSettings {
  pythonPath: string;
  scanIntervalMs: number;
  startKey: string;
  stopKey: string;
  panicKey: string;
}

// React Flow node data wrappers
export interface GClickerNodeData {
  label: string;
  nodeType: NodeType;
  config: TriggerConfig | ActionConfig | ConditionConfig;
  projectId: string;
}
