'use client';
import React, { memo } from 'react';
import { Handle, Position, useReactFlow, type Node, type NodeProps } from '@xyflow/react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { Eye, Crosshair, MapPin, ImageIcon, Monitor, Trash2, Repeat2 } from 'lucide-react';
import type { GClickerNodeData, TriggerConfig } from '@/types';

type TriggerNodeData = Node<GClickerNodeData & Record<string, unknown>>;

function TriggerNode({ id, data, selected }: NodeProps<TriggerNodeData>) {
  const { deleteElements } = useReactFlow();
  const config = data.config as TriggerConfig;

  const thumbnailSrc = config.assetFilePath
    ? `file://${config.assetFilePath.replace(/\\/g, '/')}`
    : null;

  return (
    <div
      className={cn(
        'group min-w-[210px] rounded-lg border bg-card p-3 shadow-lg transition-shadow',
        'border-blue-500/40 bg-blue-950/30',
        selected && 'ring-2 ring-blue-400 ring-offset-1 ring-offset-background'
      )}
    >
      {/* Header */}
      <div className="mb-2 flex items-center gap-2">
        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-blue-500/20">
          <Eye className="h-3.5 w-3.5 text-blue-400" />
        </div>
        <span className="text-sm font-semibold text-blue-300 truncate">{config.label || 'Image Trigger'}</span>
        <Badge variant="trigger" className="ml-auto shrink-0 text-[10px]">TRIGGER</Badge>
        <button
          className="shrink-0 rounded p-0.5 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-red-500/20 hover:text-red-400 text-muted-foreground"
          onClick={(e) => { e.stopPropagation(); deleteElements({ nodes: [{ id }] }); }}
          title="Delete node"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>

      {/* Body — image mode */}
      {config.mode !== 'coordinate' && (
        <>
          {thumbnailSrc ? (
            <div className="overflow-hidden rounded border border-blue-500/20 bg-black/40">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={thumbnailSrc} alt="ref" className="h-16 w-full object-contain" />
            </div>
          ) : config.ocrText ? (
            <div className="flex items-center gap-1.5 rounded bg-blue-500/10 px-2 py-1 text-xs text-blue-300/70">
              <span>OCR: &ldquo;{config.ocrText}&rdquo;</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 rounded bg-blue-500/10 px-2 py-1 text-xs text-blue-300/40 italic">
              <ImageIcon className="h-3 w-3" />
              <span>No image — click to configure</span>
            </div>
          )}
          <div className="mt-2 flex gap-3 text-[10px] text-muted-foreground">
            <span>Match: {Math.round((config.matchThreshold ?? 0.8) * 100)}%</span>
            <span>Scale: {config.scaleMin ?? 0.8}×–{config.scaleMax ?? 1.2}×</span>
          </div>
        </>
      )}

      {/* Body — coordinate mode */}
      {config.mode === 'coordinate' && (
        <>
          {config.targetWindow ? (
            <div className="mb-1.5 flex items-center gap-1.5 rounded bg-blue-500/10 px-2 py-1 text-xs text-blue-300/70">
              <Monitor className="h-3 w-3 shrink-0" />
              <span className="truncate">{config.targetWindow.title}</span>
            </div>
          ) : (
            <div className="mb-1.5 flex items-center gap-1.5 rounded bg-blue-500/10 px-2 py-1 text-xs text-blue-300/40 italic">
              <Monitor className="h-3 w-3 shrink-0" />
              <span>No window — click to configure</span>
            </div>
          )}
          {config.coordinate ? (
            <div className="flex items-center gap-2 rounded bg-blue-500/10 px-2 py-1.5">
              <Crosshair className="h-3.5 w-3.5 text-blue-400 shrink-0" />
              <span className="font-mono text-xs text-blue-300">
                {Math.round(config.coordinate.relX * 100)}% × {Math.round(config.coordinate.relY * 100)}%
              </span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 rounded bg-blue-500/10 px-2 py-1 text-xs text-blue-300/40 italic">
              <MapPin className="h-3 w-3" />
              <span>No coordinate — click to configure</span>
            </div>
          )}
          {config.coordinateTolerance != null && (
            <div className="mt-1 text-[10px] text-muted-foreground">
              Tolerance: ±{config.coordinateTolerance}px
            </div>
          )}
        </>
      )}

      {/* Body — manual / loop mode */}
      {config.mode === 'manual' && (
        <>
          {config.targetWindow ? (
            <div className="mb-1.5 flex items-center gap-1.5 rounded bg-blue-500/10 px-2 py-1 text-xs text-blue-300/70">
              <Monitor className="h-3 w-3 shrink-0" />
              <span className="truncate">{config.targetWindow.title}</span>
            </div>
          ) : (
            <div className="mb-1.5 flex items-center gap-1.5 rounded bg-blue-500/10 px-2 py-1 text-xs text-blue-300/40 italic">
              <Monitor className="h-3 w-3 shrink-0" />
              <span>No window — click to configure</span>
            </div>
          )}
          <div className="flex items-center gap-1.5 rounded bg-blue-500/10 px-2 py-1 text-xs text-blue-300/60">
            <Repeat2 className="h-3 w-3 shrink-0 text-blue-400" />
            <span>
              {config.loopMode === 'stopKey'
                ? `Stop on ${config.stopKey ?? '?'}`
                : config.maxLoops != null
                  ? `${config.maxLoops}× then stop`
                  : 'Loops infinitely'}
            </span>
          </div>
        </>
      )}

      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-3 !w-3 !rounded-full !border-2 !border-blue-400 !bg-background"
      />
    </div>
  );
}

export default memo(TriggerNode);
