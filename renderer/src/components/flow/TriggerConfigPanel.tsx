'use client';
import { useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
  X, Upload, Crosshair, ImageIcon, MapPin, Loader2, Monitor, RefreshCw,
  Crop, SquareDashed, Repeat2, Keyboard,
} from 'lucide-react';
import type { TriggerConfig, WindowInfo, TargetWindow, SearchRegion } from '@/types';

interface TriggerConfigPanelProps {
  nodeId: string;
  config: TriggerConfig;
  projectId: string;
  onConfigChange: (nodeId: string, config: TriggerConfig) => void;
  onClose: () => void;
}

function LoopModeSelector({ config, update }: {
  config: TriggerConfig;
  update: (p: Partial<TriggerConfig>) => void;
}) {
  const [listening, setListening] = useState(false);
  const mode = config.loopMode ?? 'infinite';

  function handleKeyDown(e: React.KeyboardEvent) {
    e.preventDefault();
    if (e.key === 'Escape') { setListening(false); return; }
    const parts: string[] = [];
    if (e.ctrlKey)  parts.push('Ctrl');
    if (e.altKey)   parts.push('Alt');
    if (e.shiftKey) parts.push('Shift');
    const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    if (!['Control', 'Alt', 'Shift', 'Meta'].includes(k)) parts.push(k);
    const combo = parts.join('+');
    if (combo) update({ stopKey: combo });
    setListening(false);
  }

  return (
    <div className="space-y-2">
      <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Loop Mode</label>
      <div className="flex rounded-md border border-border overflow-hidden">
        {([
          { value: 'infinite' as const, label: '∞ Infinite' },
          { value: 'limited'  as const, label: '# Limited'  },
          { value: 'stopKey'  as const, label: '⌨ Stop Key' },
        ]).map(({ value, label }, i) => (
          <button
            key={value}
            onClick={() => update({ loopMode: value })}
            className={cn(
              'flex flex-1 items-center justify-center py-1.5 text-xs transition-colors',
              i > 0 && 'border-l border-border',
              mode === value ? 'bg-blue-500/20 text-blue-300' : 'text-muted-foreground hover:bg-muted/50',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === 'limited' && (
        <div className="flex items-center gap-2">
          <label className="text-[11px] text-muted-foreground whitespace-nowrap">Loop count:</label>
          <Input
            type="number"
            min="1"
            value={config.maxLoops ?? 1}
            onChange={(e) => update({ maxLoops: Math.max(1, parseInt(e.target.value) || 1) })}
            className="h-7 text-sm"
          />
        </div>
      )}

      {mode === 'stopKey' && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5">
            <Keyboard className="h-3.5 w-3.5 text-muted-foreground" />
            <label className="text-xs text-muted-foreground">Stop key (click to capture):</label>
          </div>
          <button
            onKeyDown={handleKeyDown}
            onBlur={() => setListening(false)}
            onClick={() => setListening(true)}
            className={cn(
              'w-full rounded-md border px-3 py-1.5 text-center text-sm font-mono transition-colors focus:outline-none',
              listening
                ? 'border-blue-500 bg-blue-500/10 text-blue-300 ring-1 ring-blue-500'
                : 'border-border bg-muted text-foreground hover:bg-muted/80',
            )}
          >
            {listening ? 'Press a key…' : (config.stopKey || 'Click to assign key')}
          </button>
          <p className="text-[10px] text-muted-foreground">Engine stops when this key is pressed. Press Esc to cancel.</p>
        </div>
      )}
    </div>
  );
}

export default function TriggerConfigPanel({
  nodeId, config, projectId, onConfigChange, onClose,
}: TriggerConfigPanelProps) {
  const [picking, setPicking]             = useState(false);
  const [pickingRegion, setPickingRegion] = useState(false);
  const [uploading, setUploading]         = useState(false);
  const [windows, setWindows]             = useState<WindowInfo[]>([]);
  const [loadingWindows, setLoadingWindows] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const isElectron = typeof window !== 'undefined' && 'gclicker' in window;

  function update(patch: Partial<TriggerConfig>) {
    onConfigChange(nodeId, { ...config, ...patch });
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !isElectron) return;
    setUploading(true);
    try {
      const ab = await file.arrayBuffer();
      const result = await window.gclicker.assets.save(projectId, Buffer.from(ab), file.name);
      update({ mode: 'image', assetId: result.id, assetFilePath: result.filePath });
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  async function loadWindows() {
    if (!isElectron) return;
    setLoadingWindows(true);
    try {
      const list = await window.gclicker.recorder.listWindows();
      setWindows((list as WindowInfo[]).filter((w) => w.w > 100 && w.h > 100));
    } finally {
      setLoadingWindows(false);
    }
  }

  function selectWindow(w: WindowInfo) {
    const tw: TargetWindow = {
      title: w.title, process: w.process,
      snapshotX: w.x, snapshotY: w.y, snapshotW: w.w, snapshotH: w.h,
    };
    // clear coordinate/searchRegion when changing window
    update({ targetWindow: tw, coordinate: undefined, searchRegion: undefined });
  }

  async function handlePickCoordinate() {
    if (!isElectron || !config.targetWindow) return;
    setPicking(true);
    try {
      const abs = await window.gclicker.coords.pick();
      if (abs) {
        const tw = config.targetWindow;
        const relX = Math.max(0, Math.min(1, (abs.x - tw.snapshotX) / tw.snapshotW));
        const relY = Math.max(0, Math.min(1, (abs.y - tw.snapshotY) / tw.snapshotH));
        update({ coordinate: { relX: parseFloat(relX.toFixed(4)), relY: parseFloat(relY.toFixed(4)) } });
      }
    } finally {
      setPicking(false);
    }
  }

  async function handlePickRegion() {
    if (!isElectron || !config.targetWindow) return;
    setPickingRegion(true);
    try {
      const rect = await window.gclicker.region.pick();
      if (rect) {
        const tw = config.targetWindow;
        const relX = Math.max(0, (rect.x - tw.snapshotX) / tw.snapshotW);
        const relY = Math.max(0, (rect.y - tw.snapshotY) / tw.snapshotH);
        const relW = Math.min(1 - relX, rect.w / tw.snapshotW);
        const relH = Math.min(1 - relY, rect.h / tw.snapshotH);
        const sr: SearchRegion = {
          relX: parseFloat(relX.toFixed(4)),
          relY: parseFloat(relY.toFixed(4)),
          relW: parseFloat(relW.toFixed(4)),
          relH: parseFloat(relH.toFixed(4)),
        };
        update({ searchRegion: sr });
      }
    } finally {
      setPickingRegion(false);
    }
  }

  const thumbnailSrc = config.assetFilePath
    ? `file://${config.assetFilePath.replace(/\\/g, '/')}`
    : null;

  // Shared window picker section (used in both modes)
  function WindowPicker() {
    return (
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Target Window</label>
          <button
            onClick={loadWindows}
            disabled={loadingWindows || !isElectron}
            className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
          >
            <RefreshCw className={cn('h-3 w-3', loadingWindows && 'animate-spin')} />
            {windows.length === 0 ? 'Load' : 'Refresh'}
          </button>
        </div>

        {config.targetWindow ? (
          <div className="flex items-center gap-2 rounded-md border border-blue-500/30 bg-blue-950/30 px-3 py-2">
            <Monitor className="h-4 w-4 text-blue-400 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-xs font-medium text-blue-300">{config.targetWindow.title}</div>
              <div className="text-[10px] text-muted-foreground">{config.targetWindow.process} — {config.targetWindow.snapshotW}×{config.targetWindow.snapshotH}</div>
            </div>
            <button
              onClick={() => update({ targetWindow: undefined, coordinate: undefined, searchRegion: undefined })}
              className="shrink-0 rounded p-0.5 text-muted-foreground hover:text-foreground"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        ) : (
          <div className="rounded-md border border-dashed border-border/60 px-3 py-2 text-center text-[10px] text-muted-foreground">
            {windows.length === 0 ? 'Click Load to list open windows' : 'Select a window below'}
          </div>
        )}

        {windows.length > 0 && !config.targetWindow && (
          <div className="max-h-36 overflow-y-auto rounded-md border border-border/50 bg-background">
            {windows.map((w) => (
              <button
                key={w.hwnd}
                onClick={() => selectWindow(w)}
                className="flex w-full items-center gap-2 border-b border-border/30 px-3 py-1.5 text-left last:border-0 hover:bg-muted/50"
              >
                <Monitor className="h-3 w-3 shrink-0 text-muted-foreground" />
                <div className="min-w-0">
                  <div className="truncate text-xs">{w.title}</div>
                  <div className="text-[10px] text-muted-foreground">{w.process}</div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="flex w-72 shrink-0 flex-col border-l border-border/50 bg-card/80 backdrop-blur-sm">
      <div className="flex h-10 items-center justify-between border-b border-border/50 px-3">
        <span className="text-sm font-medium text-blue-300">Trigger Config</span>
        <button onClick={onClose} className="rounded p-1 hover:bg-muted text-muted-foreground hover:text-foreground">
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-4">
        {/* Label */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Label</label>
          <Input
            value={config.label}
            onChange={(e) => update({ label: e.target.value })}
            placeholder="Trigger name"
            className="h-8 text-sm"
          />
        </div>

        {/* Mode toggle */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Detection Mode</label>
          <div className="flex rounded-md border border-border overflow-hidden">
            {([
              { value: 'image',      label: 'Image',    icon: <ImageIcon  className="h-3.5 w-3.5" /> },
              { value: 'coordinate', label: 'Coord',    icon: <MapPin     className="h-3.5 w-3.5" /> },
              { value: 'manual',     label: 'Manual',   icon: <Repeat2    className="h-3.5 w-3.5" /> },
            ] as const).map(({ value, label, icon }, i) => (
              <button
                key={value}
                onClick={() => update({ mode: value })}
                className={cn(
                  'flex flex-1 items-center justify-center gap-1 py-1.5 text-xs transition-colors',
                  i > 0 && 'border-l border-border',
                  config.mode === value ? 'bg-blue-500/20 text-blue-300' : 'text-muted-foreground hover:bg-muted/50',
                )}
              >
                {icon}{label}
              </button>
            ))}
          </div>
        </div>

        {/* ── Image mode ── */}
        {config.mode === 'image' && (
          <>
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Reference Image</label>
              {thumbnailSrc ? (
                <div className="group relative overflow-hidden rounded-md border border-border/50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumbnailSrc} alt="reference" className="h-28 w-full object-contain bg-black/40" />
                  <button
                    onClick={() => update({ assetId: undefined, assetFilePath: undefined })}
                    className="absolute right-1 top-1 rounded bg-black/60 p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <X className="h-3 w-3 text-white" />
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="flex h-24 w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border/60 text-muted-foreground hover:border-blue-500/40 hover:text-blue-400 transition-colors disabled:opacity-50"
                >
                  {uploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
                  <span className="text-xs">{uploading ? 'Uploading…' : 'Click to upload image'}</span>
                </button>
              )}
              <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileUpload} />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Match Threshold</label>
                <span className="text-xs text-blue-300">{Math.round(config.matchThreshold * 100)}%</span>
              </div>
              <input type="range" min="0.5" max="1.0" step="0.01" value={config.matchThreshold}
                onChange={(e) => update({ matchThreshold: parseFloat(e.target.value) })}
                className="w-full accent-blue-500" />
              <div className="flex justify-between text-[10px] text-muted-foreground">
                <span>Loose (50%)</span><span>Strict (100%)</span>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Scale Tolerance</label>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <div className="mb-1 text-[10px] text-muted-foreground">Min ×{config.scaleMin.toFixed(2)}</div>
                  <input type="range" min="0.5" max="1.0" step="0.05" value={config.scaleMin}
                    onChange={(e) => update({ scaleMin: parseFloat(e.target.value) })}
                    className="w-full accent-blue-500" />
                </div>
                <div>
                  <div className="mb-1 text-[10px] text-muted-foreground">Max ×{config.scaleMax.toFixed(2)}</div>
                  <input type="range" min="1.0" max="2.0" step="0.05" value={config.scaleMax}
                    onChange={(e) => update({ scaleMax: parseFloat(e.target.value) })}
                    className="w-full accent-blue-500" />
                </div>
              </div>
            </div>

            {/* Search region (image mode) */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
                <SquareDashed className="h-3.5 w-3.5" />Search Region
              </label>
              <p className="text-[10px] text-muted-foreground">Limit scanning to a window region — reduces CPU load and false positives.</p>

              <WindowPicker />

              {config.searchRegion ? (
                <div className="flex items-center gap-2 rounded-md border border-blue-500/30 bg-blue-950/30 px-3 py-2">
                  <Crop className="h-4 w-4 text-blue-400 shrink-0" />
                  <div className="flex-1 font-mono text-[11px] text-blue-300">
                    {Math.round(config.searchRegion.relX * 100)}%, {Math.round(config.searchRegion.relY * 100)}%
                    {' '} {Math.round(config.searchRegion.relW * 100)}×{Math.round(config.searchRegion.relH * 100)}%
                  </div>
                  <button onClick={() => update({ searchRegion: undefined })} className="text-muted-foreground hover:text-foreground">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ) : null}

              <Button size="sm" variant="outline" className="w-full gap-2"
                disabled={pickingRegion || !isElectron || !config.targetWindow}
                onClick={handlePickRegion}
                title={!config.targetWindow ? 'Select a target window first' : undefined}
              >
                {pickingRegion
                  ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Drawing…</>
                  : <><SquareDashed className="h-3.5 w-3.5" /> {config.searchRegion ? 'Redraw Region' : 'Draw Region'}</>}
              </Button>
            </div>
          </>
        )}

        {/* ── Coordinate mode ── */}
        {config.mode === 'coordinate' && (
          <>
            <WindowPicker />

            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Coordinate</label>
              {config.coordinate ? (
                <div className="flex items-center gap-2 rounded-md border border-blue-500/30 bg-blue-950/30 px-3 py-2">
                  <Crosshair className="h-4 w-4 text-blue-400 shrink-0" />
                  <span className="font-mono text-sm text-blue-300">
                    {Math.round(config.coordinate.relX * 100)}% × {Math.round(config.coordinate.relY * 100)}%
                  </span>
                </div>
              ) : (
                <div className="rounded-md border border-dashed border-border/60 px-3 py-3 text-center text-xs text-muted-foreground">
                  {config.targetWindow ? 'Click "Pick on Screen" then click inside the target window' : 'Select a target window first'}
                </div>
              )}

              <Button size="sm" variant="outline" className="w-full gap-2"
                disabled={picking || !isElectron || !config.targetWindow}
                onClick={handlePickCoordinate}
                title={!config.targetWindow ? 'Select a target window first' : undefined}
              >
                {picking
                  ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Picking…</>
                  : <><Crosshair className="h-3.5 w-3.5" /> Pick on Screen</>}
              </Button>

              {!isElectron && (
                <p className="text-center text-[10px] text-muted-foreground">Coordinate picker only works inside the Electron app</p>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Tolerance</label>
                <span className="text-xs text-blue-300">{config.coordinateTolerance ?? 5}px</span>
              </div>
              <input type="range" min="1" max="50" step="1" value={config.coordinateTolerance ?? 5}
                onChange={(e) => update({ coordinateTolerance: parseInt(e.target.value) })}
                className="w-full accent-blue-500" />
              <div className="flex justify-between text-[10px] text-muted-foreground">
                <span>Exact (1px)</span><span>Loose (50px)</span>
              </div>
            </div>
          </>
        )}

        {/* ── Manual / Loop mode ── */}
        {config.mode === 'manual' && (
          <>
            <div className="rounded-md border border-blue-500/20 bg-blue-950/20 px-3 py-2.5 text-[11px] text-blue-300/70 leading-relaxed">
              <div className="mb-1 flex items-center gap-1.5 font-medium text-blue-300">
                <Repeat2 className="h-3.5 w-3.5" />
                Runs every engine tick
              </div>
              Fires while the target window is open. Add <span className="font-mono text-blue-300">Wait</span> steps in your macro to control repeat speed.
            </div>

            <WindowPicker />

            {/* Loop mode */}
            <LoopModeSelector config={config} update={update} />
          </>
        )}
      </div>
    </div>
  );
}
