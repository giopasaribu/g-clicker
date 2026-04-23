'use client';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
  X, RefreshCw, Monitor, Circle, Square, Play, Trash2,
  ChevronUp, ChevronDown, Plus, MousePointer2, Keyboard,
  Clock, Loader2, SquareDashed, Crop, Type, Search,
} from 'lucide-react';
import type { ActionConfig, ActionType, MacroStep, TargetWindow, WindowInfo, SearchRegion } from '@/types';

interface Props {
  nodeId: string;
  config: ActionConfig;
  onConfigChange: (nodeId: string, config: ActionConfig) => void;
  onClose: () => void;
}

function stepIcon(type: MacroStep['type']) {
  if (['click','rightclick','middleclick','doubleclick'].includes(type)) return <MousePointer2 className="h-3 w-3 shrink-0" />;
  if (['keydown','keyup','type'].includes(type)) return <Keyboard className="h-3 w-3 shrink-0" />;
  if (type === 'scroll') return <ChevronUp className="h-3 w-3 shrink-0" />;
  return <Clock className="h-3 w-3 shrink-0" />;
}

function stepLabel(step: MacroStep): string {
  const pct = (v?: number) => v != null ? `${Math.round(v * 100)}%` : '?';
  switch (step.type) {
    case 'click':       return `Click (${pct(step.relX)}, ${pct(step.relY)})`;
    case 'rightclick':  return `Right-click (${pct(step.relX)}, ${pct(step.relY)})`;
    case 'middleclick': return `Mid-click (${pct(step.relX)}, ${pct(step.relY)})`;
    case 'doubleclick': return `Dbl-click (${pct(step.relX)}, ${pct(step.relY)})`;
    case 'scroll':      return `Scroll ${(step.dy ?? 0) > 0 ? '▲' : '▼'} (${pct(step.relX)}, ${pct(step.relY)})`;
    case 'keydown':     return `↓ ${step.key}`;
    case 'keyup':       return `↑ ${step.key}`;
    case 'type':        return `Type "${step.text}"`;
    case 'wait':        return `Wait ${step.duration ?? 500}ms`;
    default:            return step.type;
  }
}

function fmtTs(ms?: number) {
  if (ms == null) return '';
  return ms < 1000 ? `+${ms}ms` : `+${(ms / 1000).toFixed(1)}s`;
}

const ACTION_TYPES: { value: ActionType; label: string; icon: React.ReactNode }[] = [
  { value: 'macro',        label: 'Execute Macro',  icon: <MousePointer2 className="h-3.5 w-3.5" /> },
  { value: 'findAndClick', label: 'Find & Click',   icon: <Search className="h-3.5 w-3.5" /> },
  { value: 'waitForText',  label: 'Wait for Text',  icon: <Type className="h-3.5 w-3.5" /> },
];

export default function ActionConfigPanel({ nodeId, config, onConfigChange, onClose }: Props) {
  const [windows, setWindows]           = useState<WindowInfo[]>([]);
  const [loadingWins, setLoadingWins]   = useState(false);
  const [recording, setRecording]       = useState(false);
  const [testRunning, setTestRunning]   = useState(false);
  const [pickingRegion, setPickingRegion] = useState(false);
  const [liveSteps, setLiveSteps]       = useState<MacroStep[]>(config.macro ?? []);

  const isElectron    = typeof window !== 'undefined' && 'gclicker' in window;
  const unsubRef      = useRef<(() => void) | null>(null);
  const autoStopRef   = useRef<(() => void) | null>(null);
  const configRef     = useRef(config);
  useEffect(() => { configRef.current = config; }, [config]);

  const actionType = config.actionType ?? 'macro';

  useEffect(() => { setLiveSteps(config.macro ?? []); }, [config.macro]);

  function update(patch: Partial<ActionConfig>) {
    onConfigChange(nodeId, { ...config, ...patch });
  }

  async function refreshWindows() {
    if (!isElectron) return;
    setLoadingWins(true);
    try {
      const list = await window.gclicker.recorder.listWindows();
      setWindows(list.filter(w => w.w > 100 && w.h > 100));
    } finally { setLoadingWins(false); }
  }

  function selectWindow(win: WindowInfo) {
    const tw: TargetWindow = {
      title: win.title, process: win.process,
      snapshotX: win.x, snapshotY: win.y, snapshotW: win.w, snapshotH: win.h,
    };
    update({ targetWindow: tw });
  }

  async function startRecording() {
    if (!isElectron || !config.targetWindow) return;
    const tw = config.targetWindow;
    const win: WindowInfo = { hwnd: 0, title: tw.title, process: tw.process, x: tw.snapshotX, y: tw.snapshotY, w: tw.snapshotW, h: tw.snapshotH };
    await window.gclicker.recorder.start(win);
    setRecording(true);
    setLiveSteps([]);
    unsubRef.current = window.gclicker.recorder.onStep((step) => {
      setLiveSteps(prev => [...prev, step as MacroStep]);
    });
    // F9 auto-stop: recorder exits on its own, update state without IPC call
    autoStopRef.current = window.gclicker.recorder.onAutoStopped((steps) => {
      unsubRef.current?.();
      unsubRef.current = null;
      autoStopRef.current = null;
      setRecording(false);
      setLiveSteps(steps);
      onConfigChange(nodeId, { ...configRef.current, macro: steps });
    });
  }

  async function stopRecording() {
    if (!isElectron) return;
    unsubRef.current?.();
    unsubRef.current = null;
    autoStopRef.current?.();
    autoStopRef.current = null;
    const result = await window.gclicker.recorder.stop();
    setRecording(false);
    const steps = result.steps ?? liveSteps;
    setLiveSteps(steps);
    update({ macro: steps });
  }

  function deleteStep(i: number) {
    const next = liveSteps.filter((_, idx) => idx !== i);
    setLiveSteps(next); update({ macro: next });
  }

  function moveStep(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= liveSteps.length) return;
    const next = [...liveSteps];
    [next[i], next[j]] = [next[j], next[i]];
    setLiveSteps(next); update({ macro: next });
  }

  function insertWait(afterIndex: number) {
    const next = [...liveSteps];
    next.splice(afterIndex + 1, 0, { type: 'wait', duration: 500, timestamp: 0 });
    setLiveSteps(next); update({ macro: next });
  }

  function updateWaitDuration(i: number, ms: number) {
    const next = liveSteps.map((s, idx) => idx === i && s.type === 'wait' ? { ...s, duration: ms } : s);
    setLiveSteps(next); update({ macro: next });
  }

  async function testRun() {
    if (!isElectron || !config.targetWindow || liveSteps.length === 0) return;
    setTestRunning(true);
    await window.gclicker.recorder.testRun({
      steps: liveSteps, windowTitle: config.targetWindow.title,
      windowProcess: config.targetWindow.process, naturalTiming: config.useNaturalTiming, delay: config.delay,
    });
    setTimeout(() => setTestRunning(false), 1500);
  }

  async function pickSearchRegion() {
    if (!isElectron || !config.targetWindow) return;
    setPickingRegion(true);
    try {
      const rect = await window.gclicker.region.pick();
      if (rect) {
        const tw = config.targetWindow;
        const sr: SearchRegion = {
          relX: parseFloat(Math.max(0, (rect.x - tw.snapshotX) / tw.snapshotW).toFixed(4)),
          relY: parseFloat(Math.max(0, (rect.y - tw.snapshotY) / tw.snapshotH).toFixed(4)),
          relW: parseFloat(Math.min(1, rect.w / tw.snapshotW).toFixed(4)),
          relH: parseFloat(Math.min(1, rect.h / tw.snapshotH).toFixed(4)),
        };
        update({ searchRegion: sr });
      }
    } finally { setPickingRegion(false); }
  }

  return (
    <div className="flex w-80 shrink-0 flex-col border-l border-border/50 bg-card/80 backdrop-blur-sm">
      <div className="flex h-10 items-center justify-between border-b border-border/50 px-3">
        <span className="text-sm font-medium text-green-300">Action Config</span>
        <button onClick={onClose} className="rounded p-1 hover:bg-muted text-muted-foreground hover:text-foreground">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        <div className="space-y-5 p-4">

          <div className="space-y-1.5">
            <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Label</label>
            <Input value={config.label} onChange={e => update({ label: e.target.value })} placeholder="Action name" className="h-8 text-sm" />
          </div>

          {/* Action type selector */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Action Type</label>
            <div className="grid grid-cols-3 gap-1">
              {ACTION_TYPES.map(({ value, label, icon }) => (
                <button
                  key={value}
                  onClick={() => update({ actionType: value })}
                  className={cn(
                    'flex flex-col items-center gap-1 rounded-md border px-2 py-2 text-[10px] transition-colors',
                    actionType === value
                      ? 'border-green-500/50 bg-green-500/10 text-green-300'
                      : 'border-border/50 text-muted-foreground hover:bg-muted/50',
                  )}
                >
                  {icon}<span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Target Window */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Target Window</label>
              <button onClick={refreshWindows} disabled={loadingWins}
                className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground disabled:opacity-40">
                <RefreshCw className={cn('h-3 w-3', loadingWins && 'animate-spin')} />Refresh
              </button>
            </div>

            {config.targetWindow ? (
              <div className="flex items-start gap-2 rounded-md border border-green-500/30 bg-green-950/20 px-3 py-2">
                <Monitor className="mt-0.5 h-4 w-4 shrink-0 text-green-400" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-medium text-green-300">{config.targetWindow.title}</p>
                  <p className="text-[10px] text-muted-foreground">{config.targetWindow.process} · {config.targetWindow.snapshotW}×{config.targetWindow.snapshotH}</p>
                </div>
                <button onClick={() => update({ targetWindow: undefined })} className="text-muted-foreground hover:text-destructive">
                  <X className="h-3 w-3" />
                </button>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">No window selected. Refresh and pick one below.</p>
            )}

            {windows.length > 0 && (
              <div className="max-h-36 overflow-y-auto rounded-md border border-border/50">
                {windows.map(w => (
                  <button key={w.hwnd} onClick={() => selectWindow(w)}
                    className={cn('flex w-full items-center gap-2 px-2.5 py-1.5 text-left text-xs transition-colors hover:bg-muted',
                      config.targetWindow?.title === w.title && 'bg-green-500/10 text-green-300')}>
                    <Monitor className="h-3 w-3 shrink-0 text-muted-foreground" />
                    <span className="min-w-0 flex-1 truncate">{w.title}</span>
                    <span className="shrink-0 text-[10px] text-muted-foreground">{w.w}×{w.h}</span>
                  </button>
                ))}
              </div>
            )}
            {windows.length === 0 && !loadingWins && (
              <Button size="sm" variant="outline" className="w-full gap-1.5" onClick={refreshWindows}>
                <RefreshCw className="h-3.5 w-3.5" /> Load Windows
              </Button>
            )}
          </div>

          {/* ── Macro action ── */}
          {actionType === 'macro' && (
            <>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Recording</label>
                  {recording && <span className="text-[10px] text-muted-foreground">Press <kbd className="rounded bg-muted px-1 py-0.5 font-mono">F9</kbd> to stop</span>}
                </div>
                <div className="flex items-center gap-2">
                  {recording ? (
                    <Button size="sm" variant="destructive" className="flex-1 gap-1.5" onClick={stopRecording}>
                      <Square className="h-3.5 w-3.5" /> Stop Recording
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline"
                      className="flex-1 gap-1.5 border-red-500/30 text-red-400 hover:bg-red-500/10"
                      disabled={!config.targetWindow || !isElectron} onClick={startRecording}>
                      <Circle className="h-3 w-3 fill-red-500 text-red-500" /> Start Recording
                    </Button>
                  )}
                  {recording && (
                    <div className="flex items-center gap-1.5 text-xs text-red-400">
                      <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-red-500" />
                      {liveSteps.length} steps
                    </div>
                  )}
                </div>
                {!config.targetWindow && <p className="text-[10px] text-muted-foreground">Select a target window first</p>}
              </div>

              {liveSteps.length > 0 && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Steps ({liveSteps.length})</label>
                    <button onClick={() => { setLiveSteps([]); update({ macro: [] }); }}
                      className="text-[10px] text-muted-foreground hover:text-destructive">Clear all</button>
                  </div>
                  <div className="max-h-48 space-y-0.5 overflow-y-auto rounded-md border border-border/50 p-1">
                    {liveSteps.map((step, i) => (
                      <div key={i}>
                        <div className={cn('flex items-center gap-1.5 rounded px-1.5 py-1 text-xs',
                          recording ? 'text-muted-foreground' : 'text-foreground/80 hover:bg-muted/50')}>
                          <span className="text-muted-foreground">{stepIcon(step.type)}</span>
                          <span className="flex-1 truncate font-mono text-[11px]">{stepLabel(step)}</span>
                          {step.timestamp != null && (
                            <span className="shrink-0 text-[10px] text-muted-foreground/60">{fmtTs(step.timestamp)}</span>
                          )}
                          {!recording && (
                            <div className="flex shrink-0 items-center gap-0.5">
                              <button onClick={() => moveStep(i, -1)} disabled={i === 0} className="rounded p-0.5 hover:bg-muted disabled:opacity-20"><ChevronUp className="h-3 w-3" /></button>
                              <button onClick={() => moveStep(i, 1)} disabled={i === liveSteps.length - 1} className="rounded p-0.5 hover:bg-muted disabled:opacity-20"><ChevronDown className="h-3 w-3" /></button>
                              <button onClick={() => deleteStep(i)} className="rounded p-0.5 hover:bg-destructive/20 text-muted-foreground hover:text-destructive"><Trash2 className="h-3 w-3" /></button>
                            </div>
                          )}
                        </div>
                        {step.type === 'wait' && !recording && (
                          <div className="ml-6 mb-0.5 flex items-center gap-2">
                            <input type="number" min="50" max="30000" step="50" value={step.duration ?? 500}
                              onChange={e => updateWaitDuration(i, parseInt(e.target.value) || 500)}
                              className="h-6 w-20 rounded border border-border/50 bg-transparent px-1.5 text-[11px] font-mono" />
                            <span className="text-[10px] text-muted-foreground">ms</span>
                          </div>
                        )}
                        {!recording && i < liveSteps.length - 1 && (
                          <button onClick={() => insertWait(i)}
                            className="ml-5 flex items-center gap-1 py-0.5 text-[10px] text-muted-foreground/40 hover:text-muted-foreground">
                            <Plus className="h-2.5 w-2.5" /> insert wait
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Playback</label>
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Delay before start</span>
                    <span>{config.delay}ms</span>
                  </div>
                  <input type="range" min="0" max="5000" step="100" value={config.delay}
                    onChange={e => update({ delay: parseInt(e.target.value) })}
                    className="w-full accent-green-500" />
                </div>
                <label className="flex cursor-pointer items-center justify-between">
                  <span className="text-xs text-muted-foreground">Natural timing</span>
                  <div onClick={() => update({ useNaturalTiming: !config.useNaturalTiming })}
                    className={cn('relative h-5 w-9 rounded-full transition-colors', config.useNaturalTiming ? 'bg-green-500' : 'bg-muted')}>
                    <span className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform',
                      config.useNaturalTiming ? 'translate-x-4' : 'translate-x-0.5')} />
                  </div>
                </label>
              </div>
            </>
          )}

          {/* ── Text search actions ── */}
          {(actionType === 'findAndClick' || actionType === 'waitForText') && (
            <>
              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Search Text</label>
                <Input value={config.searchText ?? ''} onChange={e => update({ searchText: e.target.value })}
                  placeholder={actionType === 'findAndClick' ? 'Button label, e.g. "Claim"' : 'Text to wait for'}
                  className="h-8 text-sm" />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Match Mode</label>
                <div className="flex rounded-md border border-border overflow-hidden">
                  {(['contains', 'startsWith', 'exact'] as const).map((m, i) => (
                    <button key={m} onClick={() => update({ textMatchMode: m })}
                      className={cn('flex flex-1 items-center justify-center py-1.5 text-xs transition-colors',
                        i > 0 && 'border-l border-border',
                        config.textMatchMode === m ? 'bg-green-500/20 text-green-300' : 'text-muted-foreground hover:bg-muted/50')}>
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              {actionType === 'waitForText' && (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Timeout</label>
                    <span className="text-xs text-green-300">{(config.textTimeout ?? 5000) / 1000}s</span>
                  </div>
                  <input type="range" min="1000" max="30000" step="1000" value={config.textTimeout ?? 5000}
                    onChange={e => update({ textTimeout: parseInt(e.target.value) })}
                    className="w-full accent-green-500" />
                  <div className="flex justify-between text-[10px] text-muted-foreground">
                    <span>1s</span><span>30s</span>
                  </div>
                </div>
              )}

              {/* Target area (search region) */}
              <div className="space-y-2">
                <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground flex items-center gap-1.5">
                  <SquareDashed className="h-3.5 w-3.5" />Target Area
                </label>
                <p className="text-[10px] text-muted-foreground">Limit text search to a specific region of the window.</p>

                {config.searchRegion ? (
                  <div className="flex items-center gap-2 rounded-md border border-green-500/30 bg-green-950/20 px-3 py-2">
                    <Crop className="h-4 w-4 text-green-400 shrink-0" />
                    <div className="flex-1 font-mono text-[11px] text-green-300">
                      {Math.round(config.searchRegion.relX * 100)}%, {Math.round(config.searchRegion.relY * 100)}%
                      {' '}{Math.round(config.searchRegion.relW * 100)}×{Math.round(config.searchRegion.relH * 100)}%
                    </div>
                    <button onClick={() => update({ searchRegion: undefined })} className="text-muted-foreground hover:text-foreground">
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ) : null}

                <Button size="sm" variant="outline" className="w-full gap-2"
                  disabled={pickingRegion || !isElectron || !config.targetWindow}
                  onClick={pickSearchRegion}
                  title={!config.targetWindow ? 'Select a target window first' : undefined}>
                  {pickingRegion
                    ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Drawing…</>
                    : <><SquareDashed className="h-3.5 w-3.5" /> {config.searchRegion ? 'Redraw Area' : 'Draw Target Area'}</>}
                </Button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="border-t border-border/50 p-3">
        {actionType === 'macro' && (
          <Button className="w-full gap-2" size="sm"
            disabled={liveSteps.length === 0 || !config.targetWindow || recording || testRunning || !isElectron}
            onClick={testRun}>
            {testRunning
              ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Running…</>
              : <><Play className="h-3.5 w-3.5" /> Test Run</>}
          </Button>
        )}
        {(actionType === 'findAndClick' || actionType === 'waitForText') && (
          <p className="text-center text-[10px] text-muted-foreground">
            {actionType === 'findAndClick' ? 'Engine finds matching UI text and clicks it' : 'Engine waits until text appears, then continues'}
          </p>
        )}
      </div>
    </div>
  );
}
