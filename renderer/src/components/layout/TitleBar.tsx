'use client';
import { useState, useEffect } from 'react';
import { Minus, Square, X, Zap } from 'lucide-react';

export default function TitleBar() {
  const [isElectron, setIsElectron] = useState(false);

  useEffect(() => {
    setIsElectron('gclicker' in window);
  }, []);

  return (
    <div className="flex h-9 shrink-0 items-center justify-between bg-card/80 px-3 select-none backdrop-blur-sm border-b border-border/50"
         style={{ WebkitAppRegion: 'drag' } as React.CSSProperties}>
      <div className="flex items-center gap-2">
        <Zap className="h-4 w-4 text-primary" />
        <span className="text-sm font-semibold tracking-wide text-foreground">g-clicker</span>
        <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-medium text-primary">mcp7</span>
      </div>

      {isElectron && (
        <div
          className="flex items-center gap-0.5"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          <button
            onClick={() => window.gclicker.window.minimize()}
            className="flex h-7 w-7 items-center justify-center rounded hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors"
          >
            <Minus className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => window.gclicker.window.maximize()}
            className="flex h-7 w-7 items-center justify-center rounded hover:bg-muted/60 text-muted-foreground hover:text-foreground transition-colors"
          >
            <Square className="h-3 w-3" />
          </button>
          <button
            onClick={() => window.gclicker.window.close()}
            className="flex h-7 w-7 items-center justify-center rounded hover:bg-destructive/80 text-muted-foreground hover:text-destructive-foreground transition-colors"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
