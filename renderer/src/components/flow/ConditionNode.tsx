'use client';
import React, { memo } from 'react';
import { Handle, Position, useReactFlow, type Node, type NodeProps } from '@xyflow/react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { GitBranch, Trash2 } from 'lucide-react';
import type { GClickerNodeData, ConditionConfig } from '@/types';

type ConditionNodeData = Node<GClickerNodeData & Record<string, unknown>>;

function ConditionNode({ id, data, selected }: NodeProps<ConditionNodeData>) {
  const { deleteElements } = useReactFlow();
  const config = data.config as ConditionConfig;

  return (
    <div
      className={cn(
        'group min-w-[200px] rounded-lg border bg-card p-3 shadow-lg transition-shadow',
        'border-orange-500/40 bg-orange-950/30',
        selected && 'ring-2 ring-orange-400 ring-offset-1 ring-offset-background'
      )}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-3 !w-3 !rounded-full !border-2 !border-orange-400 !bg-background"
      />

      <div className="mb-2 flex items-center gap-2">
        <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-orange-500/20">
          <GitBranch className="h-3.5 w-3.5 text-orange-400" />
        </div>
        <span className="text-sm font-semibold text-orange-300 truncate">{config.label || 'Condition'}</span>
        <Badge variant="condition" className="ml-auto shrink-0 text-[10px]">CONDITION</Badge>
        <button
          className="shrink-0 rounded p-0.5 opacity-0 transition-opacity group-hover:opacity-100 hover:bg-red-500/20 hover:text-red-400 text-muted-foreground"
          onClick={(e) => { e.stopPropagation(); deleteElements({ nodes: [{ id }] }); }}
          title="Delete node"
        >
          <Trash2 className="h-3 w-3" />
        </button>
      </div>

      <div className="rounded bg-orange-500/10 px-2 py-1 text-xs font-mono text-orange-300/70">
        {config.expression || <span className="italic text-orange-300/40">No expression set</span>}
      </div>

      <div className="mt-3 flex justify-between px-1 text-[10px] text-muted-foreground">
        <span className="text-green-400">TRUE</span>
        <span className="text-red-400">FALSE</span>
      </div>

      <Handle
        type="source"
        id="true"
        position={Position.Bottom}
        style={{ left: '25%' }}
        className="!h-3 !w-3 !rounded-full !border-2 !border-green-400 !bg-background"
      />
      <Handle
        type="source"
        id="false"
        position={Position.Bottom}
        style={{ left: '75%' }}
        className="!h-3 !w-3 !rounded-full !border-2 !border-red-400 !bg-background"
      />
    </div>
  );
}

export default memo(ConditionNode);
