'use client';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  addEdge,
  useNodesState,
  useEdgesState,
  type Connection,
  type Node,
  type Edge,
  type NodeTypes,
  type NodeMouseHandler,
  BackgroundVariant,
  Panel,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import TriggerNode from './TriggerNode';
import ActionNode from './ActionNode';
import ConditionNode from './ConditionNode';
import TriggerConfigPanel from './TriggerConfigPanel';
import ActionConfigPanel from './ActionConfigPanel';
import ConditionConfigPanel from './ConditionConfigPanel';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
  Plus, Eye, MousePointer2, GitBranch, Save, ChevronDown, ChevronUp,
  Terminal, Trash2,
} from 'lucide-react';
import type { GClickerNodeData, NodeType, TriggerConfig, ActionConfig, ConditionConfig } from '@/types';

type FlowNodeData = GClickerNodeData & Record<string, unknown>;

const nodeTypes: NodeTypes = {
  TRIGGER:   TriggerNode   as NodeTypes[string],
  ACTION:    ActionNode    as NodeTypes[string],
  CONDITION: ConditionNode as NodeTypes[string],
};

interface FlowCanvasProps { projectId: string; }

const defaultTriggerConfig: TriggerConfig = {
  label: 'Image Trigger', mode: 'image', matchThreshold: 0.8, scaleMin: 0.8, scaleMax: 1.2,
};
const defaultActionConfig: ActionConfig = {
  label: 'Execute Macro', macro: [], delay: 0, useNaturalTiming: false, actionType: 'macro',
};
const defaultConditionConfig: ConditionConfig = { label: 'Condition', expression: 'true' };

interface LogEntry { msg: string; ts: Date; }

function logColor(msg: string) {
  if (msg.includes('MATCH'))    return 'text-blue-400';
  if (msg.includes('EXECUTED')) return 'text-green-400';
  if (msg.includes('[WARN]') || msg.includes('WARN')) return 'text-yellow-400';
  if (msg.includes('[ERR]') || msg.includes('ERROR')) return 'text-red-400';
  return 'text-muted-foreground';
}

export default function FlowCanvas({ projectId }: FlowCanvasProps) {
  const [rfNodes, setNodes, onNodesChange] = useNodesState<Node<FlowNodeData>>([]);
  const [rfEdges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [dirty, setDirty]     = useState(false);
  const [saving, setSaving]   = useState(false);
  const [logs, setLogs]       = useState<LogEntry[]>([]);
  const [logOpen, setLogOpen] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);

  const isElectron  = typeof window !== 'undefined' && 'gclicker' in window;
  const loadedRef   = useRef(false);
  const saveTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestNodes = useRef(rfNodes);
  const latestEdges = useRef(rfEdges);
  const logEndRef   = useRef<HTMLDivElement>(null);

  useEffect(() => { latestNodes.current = rfNodes; }, [rfNodes]);
  useEffect(() => { latestEdges.current = rfEdges; }, [rfEdges]);

  // ── Load flow from DB on mount ──────────────────────────────────────────────
  useEffect(() => {
    if (!isElectron) return;
    async function load() {
      const [dbNodes, project] = await Promise.all([
        window.gclicker.nodes.listByProject(projectId),
        window.gclicker.projects.get(projectId),
      ]);
      const loaded: Node<FlowNodeData>[] = dbNodes.map((n) => {
        let full: Record<string, unknown> = {};
        try { full = JSON.parse(n.configJson); } catch {}
        const { _posX = 100 + Math.random() * 300, _posY = 100 + Math.random() * 200, ...config } = full;
        const data: FlowNodeData = {
          label: (config as { label?: string }).label ?? n.type,
          nodeType: n.type as NodeType,
          config: config as unknown as FlowNodeData['config'],
          projectId,
        };
        return {
          id: n.id,
          type: n.type,
          position: { x: Number(_posX), y: Number(_posY) },
          data,
        };
      });
      let edges: Edge[] = [];
      try { edges = JSON.parse(project?.flowEdgesJson ?? '[]'); } catch {}
      setNodes(loaded);
      setEdges(edges);
      setTimeout(() => { loadedRef.current = true; }, 150);
    }
    load();
  }, [projectId, isElectron]);

  // ── Engine log subscription ─────────────────────────────────────────────────
  useEffect(() => {
    if (!isElectron) return;
    const unsub = window.gclicker.engine.onLog((msg) => {
      setLogs((prev) => [...prev.slice(-999), { msg, ts: new Date() }]);
    });
    return unsub;
  }, [isElectron]);

  // ── Log auto-scroll ─────────────────────────────────────────────────────────
  useEffect(() => {
    if (autoScroll && logOpen) logEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs, autoScroll, logOpen]);

  // ── Auto-save ───────────────────────────────────────────────────────────────
  const triggerSave = useCallback(() => {
    if (!isElectron || !loadedRef.current) return;
    setDirty(true);
    if (saveTimeout.current) clearTimeout(saveTimeout.current);
    saveTimeout.current = setTimeout(async () => {
      setSaving(true);
      try {
        const nodeRows = latestNodes.current.map((n) => ({
          id: n.id,
          type: n.type as string,
          configJson: JSON.stringify({
            ...(n.data.config as object),
            _posX: n.position.x,
            _posY: n.position.y,
          }),
        }));
        await window.gclicker.nodes.saveFlow(projectId, nodeRows, JSON.stringify(latestEdges.current));
        setDirty(false);
      } finally {
        setSaving(false);
      }
    }, 1000);
  }, [isElectron, projectId]);

  const selectedNode = rfNodes.find((n) => n.id === selectedNodeId) ?? null;

  const onConnect = useCallback(
    (connection: Connection) => {
      setEdges((eds) => {
        const updated = addEdge({ ...connection, animated: true }, eds);
        latestEdges.current = updated;
        return updated;
      });
      triggerSave();
    },
    [setEdges, triggerSave]
  );

  const onNodeClick: NodeMouseHandler = useCallback((_e, node) => {
    setSelectedNodeId((prev) => (prev === node.id ? null : node.id));
  }, []);

  const onPaneClick = useCallback(() => setSelectedNodeId(null), []);

  const onNodeDragStop = useCallback(() => { triggerSave(); }, [triggerSave]);

  function addNode(type: NodeType) {
    const id = `${type}-${crypto.randomUUID().slice(0, 8)}`;
    const config =
      type === 'TRIGGER'   ? { ...defaultTriggerConfig }
      : type === 'ACTION'  ? { ...defaultActionConfig }
      : { ...defaultConditionConfig };
    const data: FlowNodeData = { label: config.label, nodeType: type, config, projectId };
    const newNode: Node<FlowNodeData> = {
      id, type,
      position: { x: 120 + Math.random() * 200, y: 80 + Math.random() * 200 },
      data,
    };
    setNodes((nds) => {
      const updated = [...nds, newNode];
      latestNodes.current = updated;
      return updated;
    });
    triggerSave();
  }

  function handleTriggerConfigChange(nodeId: string, newConfig: TriggerConfig) {
    setNodes((nds) => {
      const updated = nds.map((n) =>
        n.id === nodeId ? { ...n, data: { ...n.data, label: newConfig.label, config: newConfig } } : n
      );
      latestNodes.current = updated;
      return updated;
    });
    triggerSave();
  }

  function handleActionConfigChange(nodeId: string, newConfig: ActionConfig) {
    setNodes((nds) => {
      const updated = nds.map((n) =>
        n.id === nodeId ? { ...n, data: { ...n.data, label: newConfig.label, config: newConfig } } : n
      );
      latestNodes.current = updated;
      return updated;
    });
    triggerSave();
  }

  function handleConditionConfigChange(nodeId: string, newConfig: ConditionConfig) {
    setNodes((nds) => {
      const updated = nds.map((n) =>
        n.id === nodeId ? { ...n, data: { ...n.data, label: newConfig.label, config: newConfig } } : n
      );
      latestNodes.current = updated;
      return updated;
    });
    triggerSave();
  }

  const showTriggerPanel   = selectedNode?.type === 'TRIGGER';
  const showActionPanel    = selectedNode?.type === 'ACTION';
  const showConditionPanel = selectedNode?.type === 'CONDITION';

  return (
    <div className="flex h-full w-full flex-col">
      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1">
          <ReactFlow
            nodes={rfNodes}
            edges={rfEdges}
            onNodesChange={(changes) => {
              onNodesChange(changes);
              const removeIds = changes
                .filter((c) => c.type === 'remove')
                .map((c) => (c as { type: 'remove'; id: string }).id);
              if (removeIds.length > 0) {
                if (removeIds.includes(selectedNodeId ?? '')) setSelectedNodeId(null);
                triggerSave();
              }
            }}
            onEdgesChange={(changes) => {
              onEdgesChange(changes);
              if (changes.some((c) => c.type === 'remove')) triggerSave();
            }}
            onConnect={onConnect}
            onNodeClick={onNodeClick}
            onPaneClick={onPaneClick}
            onNodeDragStop={onNodeDragStop}
            nodeTypes={nodeTypes}
            fitView
            className="bg-background"
            defaultEdgeOptions={{ animated: true, style: { stroke: '#6b7280' } }}
          >
            <Background variant={BackgroundVariant.Dots} gap={20} size={1} color="#1f2937" />
            <Controls className="!border-border !bg-card [&_button]:!border-border [&_button]:!bg-card [&_button]:!fill-muted-foreground" />
            <MiniMap
              nodeColor={(n) => n.type === 'TRIGGER' ? '#3b82f6' : n.type === 'ACTION' ? '#22c55e' : '#f97316'}
              className="!border-border !bg-card"
              maskColor="rgba(0,0,0,0.4)"
            />

            <Panel position="top-left" className="flex gap-2">
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => addNode('TRIGGER')}>
                <Eye className="h-3.5 w-3.5 text-blue-400" /><Plus className="h-3 w-3" />Trigger
              </Button>
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => addNode('ACTION')}>
                <MousePointer2 className="h-3.5 w-3.5 text-green-400" /><Plus className="h-3 w-3" />Action
              </Button>
              <Button size="sm" variant="outline" className="gap-1.5" onClick={() => addNode('CONDITION')}>
                <GitBranch className="h-3.5 w-3.5 text-orange-400" /><Plus className="h-3 w-3" />Condition
              </Button>
            </Panel>

            <Panel position="top-right" className="flex items-center gap-2">
              {dirty && (
                <span className="text-[10px] text-muted-foreground">
                  {saving ? 'Saving…' : '● Unsaved'}
                </span>
              )}
              <Button size="sm" variant="outline" className="gap-1.5" disabled={saving}
                onClick={() => { loadedRef.current && triggerSave(); }}>
                <Save className="h-3.5 w-3.5" />Save
              </Button>
              <Button size="sm" variant="ghost" className="gap-1"
                onClick={() => setLogOpen((o) => !o)}>
                <Terminal className="h-3.5 w-3.5 text-muted-foreground" />
                {logOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
              </Button>
            </Panel>
          </ReactFlow>
        </div>

        {showTriggerPanel && selectedNode && (
          <TriggerConfigPanel
            nodeId={selectedNode.id}
            config={selectedNode.data.config as TriggerConfig}
            projectId={projectId}
            onConfigChange={handleTriggerConfigChange}
            onClose={() => setSelectedNodeId(null)}
          />
        )}
        {showActionPanel && selectedNode && (
          <ActionConfigPanel
            nodeId={selectedNode.id}
            config={selectedNode.data.config as ActionConfig}
            onConfigChange={handleActionConfigChange}
            onClose={() => setSelectedNodeId(null)}
          />
        )}
        {showConditionPanel && selectedNode && (
          <ConditionConfigPanel
            nodeId={selectedNode.id}
            config={selectedNode.data.config as ConditionConfig}
            onConfigChange={handleConditionConfigChange}
            onClose={() => setSelectedNodeId(null)}
          />
        )}
      </div>

      {/* ── Engine Log Drawer ── */}
      {logOpen && (
        <div className="flex h-48 shrink-0 flex-col border-t border-border/50 bg-card/80">
          <div className="flex h-8 shrink-0 items-center justify-between border-b border-border/30 px-3">
            <div className="flex items-center gap-2">
              <Terminal className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="text-xs font-medium text-muted-foreground">Engine Log</span>
              <span className="rounded bg-muted px-1.5 text-[10px] text-muted-foreground">{logs.length}</span>
            </div>
            <div className="flex items-center gap-2">
              <label className="flex cursor-pointer items-center gap-1.5 text-[10px] text-muted-foreground">
                <input type="checkbox" checked={autoScroll} onChange={(e) => setAutoScroll(e.target.checked)}
                  className="h-3 w-3" />
                Auto-scroll
              </label>
              <button onClick={() => setLogs([])}
                className="flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-muted-foreground hover:bg-muted hover:text-foreground">
                <Trash2 className="h-3 w-3" />Clear
              </button>
              <button onClick={() => setLogOpen(false)}
                className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground">
                <ChevronDown className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-2 font-mono text-[11px]">
            {logs.length === 0 ? (
              <div className="flex h-full items-center justify-center text-muted-foreground/40">
                No engine logs yet — start the engine to see output here
              </div>
            ) : (
              logs.map((entry, i) => (
                <div key={i} className={cn('flex gap-2 py-0.5', logColor(entry.msg))}>
                  <span className="shrink-0 text-muted-foreground/40">
                    {entry.ts.toTimeString().slice(0, 8)}
                  </span>
                  <span className="break-all">{entry.msg}</span>
                </div>
              ))
            )}
            <div ref={logEndRef} />
          </div>
        </div>
      )}
    </div>
  );
}
