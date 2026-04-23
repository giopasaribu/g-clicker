'use client';
import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { Loader2, GitBranch, ArrowLeft } from 'lucide-react';
import type { Project } from '@/types';

const FlowCanvas = dynamic(() => import('@/components/flow/FlowCanvas'), { ssr: false });

function NoProjectSelected() {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-border/50 bg-card">
        <GitBranch className="h-6 w-6 text-muted-foreground" />
      </div>
      <div>
        <p className="font-medium text-foreground">No project selected</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Open a project from the Dashboard to start editing its flow.
        </p>
      </div>
      <Link
        href="/"
        className="mt-2 rounded-md border border-border/50 bg-card px-4 py-2 text-sm text-muted-foreground hover:border-primary/30 hover:text-foreground transition-colors"
      >
        Go to Dashboard
      </Link>
    </div>
  );
}

function FlowEditorInner() {
  const params    = useSearchParams();
  const projectId = params.get('project');
  const isElectron = typeof window !== 'undefined' && 'gclicker' in window;
  const [project, setProject] = useState<Project | null>(null);

  useEffect(() => {
    if (!projectId || !isElectron) return;
    window.gclicker.projects.get(projectId).then(setProject);
  }, [projectId, isElectron]);

  if (!projectId) return <NoProjectSelected />;

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-10 shrink-0 items-center gap-2 border-b border-border/50 bg-card/40 px-4">
        <Link
          href="/"
          className="flex items-center gap-1 rounded px-1.5 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Projects
        </Link>
        <span className="text-muted-foreground/40">/</span>
        <span className="text-sm font-medium truncate max-w-[200px]">
          {project?.name ?? <span className="text-muted-foreground font-normal">Loading…</span>}
        </span>
        <div className="ml-auto text-xs text-muted-foreground">
          Drag nodes · Connect handles
        </div>
      </div>
      <div className="flex-1 overflow-hidden">
        <FlowCanvas projectId={projectId} />
      </div>
    </div>
  );
}

export default function FlowEditorPage() {
  return (
    <Suspense fallback={
      <div className="flex h-full items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    }>
      <FlowEditorInner />
    </Suspense>
  );
}
