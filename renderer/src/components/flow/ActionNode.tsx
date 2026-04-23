'use client';
import React, { memo } from 'react';
import { Handle, Position, useReactFlow, type Node, type NodeProps } from '@xyflow/react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { MousePointer2, Monitor, Clock, List, Trash2 } from 'lucide-react';
import type { GClickerNodeData, ActionConfig } from '@/types';

type ActionNodeData = Node<GClickerNodeData & Record<string, unknown>>;

function ActionNode({ id, data, selected }: NodeProps<ActionNodeData>) {
  const { deleteElements } = useReactFlow();
  const config = data.config as ActionConfig;
  const steps  = config.macro ?? [];

  return (
    <div
      className={cn(
        'group min-w-[210px] rounded-lg border bg-card p-3 shadow-lg transition-shadow',
        'border-green-500/40 bg-green-950/30',
        selected && 'ring-2 ring-green-400 ring-offset-1 ring-offset-background'
      )}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-3 !w-3 !rounded-full !border-2 !border-green-400 !bg-background"
      />

      {/* Header */}
      <div className="mb-2 flex items-center gap-2">
        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-green-500/20">
          <MousePointer2 className="h-3.5 w-3.5 text-green-400" />
        </div>
        <span className="text-sm font-semibold text-green-300 truncate">{config.label || 'Execute Macro'}</span>
        <Badge variant="action" className="ml-auto shrink-0 text-[10px]">ACTION</Badge>
        <button
          className="shrink-0 rounded p-0.5 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-red-500/20 hover:text-red-400 text-muted-foreground"
          onClick={(e) => { e.stopPropagation(); deleteElements({ nodes: [{ id }] }); }}
          title="Delete node"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>

      {/* Target window */}
      {config.targetWindow ? (
        <div className="mb-1.5 flex items-center gap-1.5 rounded bg-green-500/10 px-2 py-1 text-xs text-green-300/70">
          <Monitor className="h-3 w-3 shrink-0" />
          <span className="truncate">{config.targetWindow.title}</span>
        </div>
      ) : (
        <div className="mb-1.5 flex items-center gap-1.5 rounded bg-green-500/10 px-2 py-1 text-xs text-green-300/40 italic">
          <Monitor className="h-3 w-3 shrink-0" />
          <span>No target window — click to configure</span>
        </div>
      )}

      {/* Step count */}
      {steps.length > 0 ? (
        <div className="flex items-center gap-3 text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <List className="h-3 w-3" />{steps.length} step{steps.length !== 1 ? 's' : ''}
          </span>
          {config.delay > 0 && (
            <span className="flex items-center gap-1">
              <Clock className="h-3 w-3" />{config.delay}ms delay
            </span>
          )}
          {config.useNaturalTiming && (
            <span className="text-green-400/60">natural</span>
          )}
        </div>
      ) : (
        <div className="text-[10px] italic text-green-300/30">No steps recorded</div>
      )}

      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-3 !w-3 !rounded-full !border-2 !border-green-400 !bg-background"
      />
    </div>
  );
}

export default memo(ActionNode);
