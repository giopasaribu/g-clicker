'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import type { Project, AppSettings } from '@/types';
import {
  Plus, Zap, GitBranch, Library, PlayCircle,
  StopCircle, Trash2, FolderOpen, Loader2, Keyboard,
} from 'lucide-react';

function KeyBadge({ k }: { k: string }) {
  return (
    <span className="rounded border border-border/60 bg-muted px-1.5 py-0.5 font-mono text-[10px] text-foreground">
      {k}
    </span>
  );
}

export default function DashboardPage() {
  const [projects, setProjects]     = useState<Project[]>([]);
  const [creating, setCreating]     = useState(false);
  const [newName, setNewName]       = useState('');
  const [starting, setStarting]     = useState<string | null>(null); // projectId being started
  const [settings, setSettings]     = useState<AppSettings | null>(null);
  const isElectron = typeof window !== 'undefined' && 'gclicker' in window;

  useEffect(() => {
    if (!isElectron) return;
    window.gclicker.projects.list().then(setProjects);
    window.gclicker.settings.get().then(setSettings);
  }, [isElectron]);

  // Update local badge state when engine stops (DB setActive handled by GlobalHotkeyHandler)
  useEffect(() => {
    if (!isElectron) return;
    const unsub = window.gclicker.engine.onStopped((projectId) => {
      setProjects((prev) => prev.map((p) => ({ ...p, isActive: p.id === projectId ? false : p.isActive })));
    });
    return unsub;
  }, [isElectron]);

  async function createProject() {
    if (!newName.trim() || !isElectron) return;
    const p = await window.gclicker.projects.create(newName.trim());
    setProjects((prev) => [...prev, p]);
    setNewName('');
    setCreating(false);
  }

  async function deleteProject(id: string) {
    if (!isElectron) return;
    await window.gclicker.projects.delete(id);
    setProjects((prev) => prev.filter((p) => p.id !== id));
  }

  async function arm(id: string) {
    if (!isElectron) return;
    setStarting(id);
    try {
      // Deactivate any other running project first
      await window.gclicker.engine.stop();
      for (const p of projects) {
        if (p.isActive && p.id !== id) await window.gclicker.projects.setActive(p.id, false);
      }
      await window.gclicker.projects.setActive(id, true);
      await window.gclicker.engine.start(id);
      setProjects((prev) => prev.map((p) => ({ ...p, isActive: p.id === id })));
    } finally {
      setStarting(null);
    }
  }

  async function stop(id: string) {
    if (!isElectron) return;
    await window.gclicker.engine.stop();
    await window.gclicker.projects.setActive(id, false);
    setProjects((prev) => prev.map((p) => ({ ...p, isActive: p.id === id ? false : p.isActive })));
  }

  return (
    <div className="flex h-full flex-col gap-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <Zap className="h-6 w-6 text-primary" />
            g-clicker
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Smart macro automation with AI screen detection
          </p>
        </div>
        <Button onClick={() => setCreating(true)} className="gap-2">
          <Plus className="h-4 w-4" />
          New Project
        </Button>
      </div>

      <div className="grid grid-cols-3 gap-3">
        {[
          { icon: Library,     label: 'Total Projects', value: projects.length },
          { icon: PlayCircle,  label: 'Active',         value: projects.filter((p) => p.isActive).length, color: 'text-green-400' },
          { icon: GitBranch,   label: 'Flows Built',    value: projects.length },
        ].map(({ icon: Icon, label, value, color }) => (
          <div key={label} className="rounded-lg border border-border/50 bg-card p-4">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Icon className={`h-4 w-4 ${color ?? ''}`} />
              {label}
            </div>
            <div className="mt-1 text-2xl font-bold">{value}</div>
          </div>
        ))}
      </div>

      {/* Hotkey reference bar */}
      {settings && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-md border border-border/30 bg-muted/20 px-3 py-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5 font-medium">
            <Keyboard className="h-3.5 w-3.5" />
            Global hotkeys:
          </span>
          <span className="flex items-center gap-1.5">
            Start engine <KeyBadge k={settings.startKey} />
          </span>
          <span className="flex items-center gap-1.5">
            Stop engine <KeyBadge k={settings.stopKey} />
          </span>
          <span className="flex items-center gap-1.5">
            Panic (kill) <KeyBadge k={settings.panicKey} />
          </span>
          <Link href="/settings" className="ml-auto text-[10px] text-muted-foreground/60 hover:text-muted-foreground">
            Edit in Settings →
          </Link>
        </div>
      )}

      {creating && (
        <div className="flex items-center gap-2 rounded-lg border border-primary/30 bg-primary/5 p-3">
          <input
            autoFocus
            className="flex-1 rounded bg-transparent px-2 py-1 text-sm outline-none placeholder:text-muted-foreground"
            placeholder="Project name (e.g. Farming Macro)"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') createProject(); if (e.key === 'Escape') setCreating(false); }}
          />
          <Button size="sm" onClick={createProject}>Create</Button>
          <Button size="sm" variant="ghost" onClick={() => setCreating(false)}>Cancel</Button>
        </div>
      )}

      <div className="flex-1 overflow-auto">
        {projects.length === 0 ? (
          <div className="flex h-48 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border/50 text-muted-foreground">
            <Library className="h-8 w-8 opacity-30" />
            <p className="text-sm">No projects yet. Create one to get started.</p>
          </div>
        ) : (
          <div className="grid gap-3">
            {projects.map((p) => (
              <div
                key={p.id}
                className="flex items-center gap-4 rounded-lg border border-border/50 bg-card p-4 transition-colors hover:border-primary/30"
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-medium truncate">{p.name}</span>
                    {p.isActive && <Badge variant="action" className="shrink-0">ACTIVE</Badge>}
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    Created {new Date(p.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Link href={`/flow?project=${p.id}`}>
                    <Button size="sm" variant="outline" className="gap-1.5">
                      <FolderOpen className="h-3.5 w-3.5" />
                      Open Flow
                    </Button>
                  </Link>
                  {p.isActive ? (
                    <Button size="sm" variant="destructive" className="gap-1.5"
                      onClick={() => stop(p.id)}>
                      <StopCircle className="h-3.5 w-3.5" /> Stop
                    </Button>
                  ) : (
                    <Button size="sm" variant="secondary" className="gap-1.5"
                      disabled={starting === p.id}
                      onClick={() => arm(p.id)}>
                      {starting === p.id
                        ? <><Loader2 className="h-3.5 w-3.5 animate-spin" /> Starting…</>
                        : <><PlayCircle className="h-3.5 w-3.5" /> Arm</>}
                    </Button>
                  )}
                  <Button size="icon" variant="ghost" onClick={() => deleteProject(p.id)}>
                    <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
