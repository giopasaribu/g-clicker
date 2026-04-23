'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Library, Download, Upload, Copy, FolderOpen, Trash2, Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { Project } from '@/types';

export default function ScriptsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [busy, setBusy]         = useState<string | null>(null); // projectId or action name
  const isElectron = typeof window !== 'undefined' && 'gclicker' in window;

  useEffect(() => {
    if (!isElectron) return;
    window.gclicker.projects.list().then(setProjects);
  }, [isElectron]);

  async function handleExport(projectId: string) {
    if (!isElectron) return;
    setBusy(projectId + ':export');
    try {
      const filePath = await window.gclicker.scripts.exportToFile(projectId);
      if (filePath) alert(`Exported to:\n${filePath}`);
    } finally { setBusy(null); }
  }

  async function handleImport() {
    if (!isElectron) return;
    setBusy('import');
    try {
      const newId = await window.gclicker.scripts.importFromFile();
      if (newId) {
        const updated = await window.gclicker.projects.list();
        setProjects(updated);
      }
    } finally { setBusy(null); }
  }

  async function handleDuplicate(projectId: string) {
    if (!isElectron) return;
    setBusy(projectId + ':dup');
    try {
      const newId = await window.gclicker.scripts.duplicate(projectId);
      if (newId) {
        const updated = await window.gclicker.projects.list();
        setProjects(updated);
      }
    } finally { setBusy(null); }
  }

  async function handleDelete(projectId: string) {
    if (!isElectron) return;
    if (!confirm('Delete this project? This cannot be undone.')) return;
    await window.gclicker.projects.delete(projectId);
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
  }

  return (
    <div className="flex h-full flex-col gap-6 overflow-y-auto p-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold">
            <Library className="h-5 w-5 text-primary" />Script Library
          </h1>
          <p className="mt-0.5 text-sm text-muted-foreground">
            Export, import, and duplicate your automation flows.
          </p>
        </div>
        <Button variant="outline" className="gap-2" disabled={!isElectron || busy === 'import'} onClick={handleImport}>
          {busy === 'import' ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          Import .gcflow
        </Button>
      </div>

      {!isElectron && (
        <div className="rounded-lg border border-dashed border-border/50 p-6 text-center text-sm text-muted-foreground">
          Script Library is only available in the desktop app.
        </div>
      )}

      {isElectron && projects.length === 0 && (
        <div className="flex h-48 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border/50 text-muted-foreground">
          <Library className="h-8 w-8 opacity-30" />
          <p className="text-sm">No projects yet. Go to the Dashboard to create one.</p>
        </div>
      )}

      {isElectron && projects.length > 0 && (
        <div className="grid gap-3">
          {projects.map((p) => {
            const isExporting  = busy === p.id + ':export';
            const isDuplicating = busy === p.id + ':dup';
            return (
              <div key={p.id}
                className="flex items-center gap-4 rounded-lg border border-border/50 bg-card p-4 transition-colors hover:border-primary/30">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{p.name}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    Created {new Date(p.createdAt).toLocaleDateString()}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Link href={`/flow?project=${p.id}`}>
                    <Button size="sm" variant="outline" className="gap-1.5">
                      <FolderOpen className="h-3.5 w-3.5" />Open
                    </Button>
                  </Link>
                  <Button size="sm" variant="outline" className="gap-1.5"
                    disabled={isDuplicating} onClick={() => handleDuplicate(p.id)}>
                    {isDuplicating ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Copy className="h-3.5 w-3.5" />}
                    Duplicate
                  </Button>
                  <Button size="sm" variant="outline" className="gap-1.5"
                    disabled={isExporting} onClick={() => handleExport(p.id)}>
                    {isExporting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
                    Export
                  </Button>
                  <Button size="icon" variant="ghost" onClick={() => handleDelete(p.id)}>
                    <Trash2 className="h-3.5 w-3.5 text-muted-foreground" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
