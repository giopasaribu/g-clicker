'use client';
import { useEffect, useState } from 'react';
import { Settings, Keyboard, Cpu, FolderOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { AppSettings } from '@/types';

const DEFAULTS: AppSettings = {
  pythonPath: 'python',
  scanIntervalMs: 100,
  startKey: 'F5',
  stopKey: 'F6',
  panicKey: 'F7',
};

function KeyBinder({
  label, value, onChange,
}: { label: string; value: string; onChange: (k: string) => void }) {
  const [listening, setListening] = useState(false);

  function handleKeyDown(e: React.KeyboardEvent) {
    e.preventDefault();
    if (e.key === 'Escape') { setListening(false); return; }
    const parts: string[] = [];
    if (e.ctrlKey)  parts.push('Ctrl');
    if (e.altKey)   parts.push('Alt');
    if (e.shiftKey) parts.push('Shift');
    const k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
    if (!['Control','Alt','Shift','Meta'].includes(k)) parts.push(k);
    const combo = parts.join('+');
    if (combo) { onChange(combo); }
    setListening(false);
  }

  return (
    <div className="flex items-center justify-between">
      <span className="text-sm text-muted-foreground">{label}</span>
      <button
        onKeyDown={handleKeyDown}
        onBlur={() => setListening(false)}
        onClick={() => setListening(true)}
        className={cn(
          'min-w-[100px] rounded-md border px-3 py-1.5 text-center text-sm font-mono transition-colors focus:outline-none',
          listening
            ? 'border-primary bg-primary/10 text-primary ring-1 ring-primary'
            : 'border-border bg-muted text-foreground hover:bg-muted/80',
        )}
      >
        {listening ? 'Press a key…' : (value || 'None')}
      </button>
    </div>
  );
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<AppSettings>(DEFAULTS);
  const [saving, setSaving]     = useState(false);
  const [saved, setSaved]       = useState(false);
  const isElectron = typeof window !== 'undefined' && 'gclicker' in window;

  useEffect(() => {
    if (!isElectron) return;
    window.gclicker.settings.get().then(setSettings);
  }, [isElectron]);

  function update(patch: Partial<AppSettings>) {
    setSettings((s) => ({ ...s, ...patch }));
    setSaved(false);
  }

  async function save() {
    if (!isElectron) return;
    setSaving(true);
    try {
      const updated = await window.gclicker.settings.set(settings);
      setSettings(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto p-6">
      <div>
        <h1 className="flex items-center gap-2 text-xl font-bold">
          <Settings className="h-5 w-5 text-primary" />Settings
        </h1>
        <p className="mt-0.5 text-sm text-muted-foreground">
          Python path, engine scan interval, and global hotkeys.
        </p>
      </div>

      <div className="grid gap-6 max-w-lg">
        {/* Python */}
        <section className="space-y-3 rounded-lg border border-border/50 bg-card p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Cpu className="h-4 w-4 text-primary" />Python Engine
          </h2>
          <div className="space-y-1.5">
            <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Python Executable</label>
            <div className="flex gap-2">
              <Input value={settings.pythonPath} onChange={(e) => update({ pythonPath: e.target.value })}
                placeholder="python" className="h-8 flex-1 font-mono text-sm" />
            </div>
            <p className="text-[10px] text-muted-foreground">
              Path to the Python interpreter. Use <code className="rounded bg-muted px-1">python</code> if it&rsquo;s on your PATH.
            </p>
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Scan Interval</label>
              <span className="text-xs text-primary">{settings.scanIntervalMs}ms (~{Math.round(1000 / settings.scanIntervalMs)} FPS)</span>
            </div>
            <input type="range" min="50" max="500" step="50" value={settings.scanIntervalMs}
              onChange={(e) => update({ scanIntervalMs: parseInt(e.target.value) })}
              className="w-full accent-primary" />
            <div className="flex justify-between text-[10px] text-muted-foreground">
              <span>50ms (20 FPS, high CPU)</span><span>500ms (2 FPS, low CPU)</span>
            </div>
          </div>
        </section>

        {/* Hotkeys */}
        <section className="space-y-3 rounded-lg border border-border/50 bg-card p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Keyboard className="h-4 w-4 text-primary" />Global Hotkeys
          </h2>
          <p className="text-[10px] text-muted-foreground">
            Click a key binding and press any key (or key combo) to assign. Press Esc to cancel.
          </p>
          <div className="space-y-3">
            <KeyBinder label="Start Engine" value={settings.startKey} onChange={(k) => update({ startKey: k })} />
            <KeyBinder label="Stop Engine"  value={settings.stopKey}  onChange={(k) => update({ stopKey: k })} />
            <KeyBinder label="Panic (kill)" value={settings.panicKey} onChange={(k) => update({ panicKey: k })} />
          </div>
        </section>

        <div className="flex items-center gap-3">
          <Button onClick={save} disabled={saving || !isElectron} className="gap-2">
            {saving ? 'Saving…' : 'Save Settings'}
          </Button>
          {saved && <span className="text-sm text-green-400">Saved!</span>}
          {!isElectron && <span className="text-xs text-muted-foreground">Settings only available in the desktop app.</span>}
        </div>
      </div>
    </div>
  );
}
