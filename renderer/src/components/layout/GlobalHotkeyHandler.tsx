'use client';
import { useEffect } from 'react';

/**
 * Handles global hotkey events from the main process on every page.
 * Stop/Panic are handled in main.ts directly (forceStop), so we only
 * need to handle Start here (it needs renderer context to find the active project).
 * We also handle engine:stopped globally to keep the DB in sync regardless
 * of which page is currently mounted.
 */
export default function GlobalHotkeyHandler() {
  const isElectron = typeof window !== 'undefined' && 'gclicker' in window;

  useEffect(() => {
    if (!isElectron) return;

    const unsubHotkey = window.gclicker.engine.onHotkey(async (evt) => {
      if (evt !== 'start') return;
      const projects = await window.gclicker.projects.list();
      const active   = projects.find((p) => p.isActive);
      if (active) await window.gclicker.engine.start(active.id);
    });

    const unsubStopped = window.gclicker.engine.onStopped(async (projectId) => {
      if (projectId) await window.gclicker.projects.setActive(projectId, false);
    });

    return () => {
      unsubHotkey();
      unsubStopped();
    };
  }, [isElectron]);

  return null;
}
