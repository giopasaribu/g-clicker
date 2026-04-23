'use client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { X } from 'lucide-react';
import type { ConditionConfig } from '@/types';

interface Props {
  nodeId: string;
  config: ConditionConfig;
  onConfigChange: (nodeId: string, config: ConditionConfig) => void;
  onClose: () => void;
}

const HINTS = [
  { label: 'matchConfidence', desc: 'Last image match score (0–1)' },
  { label: 'lastResult',      desc: 'Boolean result of last trigger' },
  { label: 'stepCount',       desc: 'Number of times engine has ticked' },
  { label: 'loopCount',       desc: 'Number of times this flow has run' },
];

const EXAMPLES = [
  'matchConfidence > 0.9',
  'lastResult === true',
  'stepCount % 10 === 0',
  'loopCount < 5',
];

export default function ConditionConfigPanel({ nodeId, config, onConfigChange, onClose }: Props) {
  function update(patch: Partial<ConditionConfig>) {
    onConfigChange(nodeId, { ...config, ...patch });
  }

  return (
    <div className="flex w-72 shrink-0 flex-col border-l border-border/50 bg-card/80 backdrop-blur-sm">
      {/* Header */}
      <div className="flex h-10 items-center justify-between border-b border-border/50 px-3">
        <span className="text-sm font-medium text-orange-300">Condition Config</span>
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
            placeholder="Condition name"
            className="h-8 text-sm"
          />
        </div>

        {/* Expression */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Expression</label>
          <textarea
            value={config.expression}
            onChange={(e) => update({ expression: e.target.value })}
            placeholder="matchConfidence > 0.9"
            rows={3}
            className="w-full resize-none rounded-md border border-input bg-background px-3 py-2 font-mono text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-ring"
          />
          <p className="text-[10px] text-muted-foreground">
            JavaScript expression. Must evaluate to <code className="rounded bg-muted px-1">true</code> or <code className="rounded bg-muted px-1">false</code>.
          </p>
        </div>

        {/* Examples */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Examples</label>
          <div className="flex flex-wrap gap-1">
            {EXAMPLES.map((ex) => (
              <button
                key={ex}
                onClick={() => update({ expression: ex })}
                className="rounded bg-orange-500/10 px-2 py-0.5 font-mono text-[10px] text-orange-300/70 hover:bg-orange-500/20 hover:text-orange-300"
              >
                {ex}
              </button>
            ))}
          </div>
        </div>

        {/* Available variables */}
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-muted-foreground uppercase tracking-wide">Available Variables</label>
          <div className="space-y-1 rounded-md border border-border/50 bg-background p-2">
            {HINTS.map(({ label, desc }) => (
              <div key={label} className="flex items-baseline gap-2">
                <code className="shrink-0 rounded bg-muted px-1 py-0.5 text-[10px] text-orange-300">{label}</code>
                <span className="text-[10px] text-muted-foreground">{desc}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
