# g-clicker — Development Checklist

## ✅ Completed

### Scaffold & Infrastructure
- [x] Project scaffold (Electron + Next.js + Tailwind + shadcn/ui)
- [x] Drizzle ORM + sql.js SQLite (Projects, Nodes, Assets tables)
- [x] IPC bridge (`window.gclicker` API via contextBridge)
- [x] Custom frameless title bar + collapsible sidebar
- [x] Python engine skeleton (capture, vision, executor, logic)
- [x] Dashboard (create / arm / delete projects)

### Flow Editor
- [x] Visual Flow canvas with React Flow
- [x] Trigger / Action / Condition node types
- [x] Delete button on nodes (hover to reveal trash icon)
- [x] Flow persistence — nodes + edges saved to DB, loaded on mount
- [x] Node canvas positions packed into `config_json` (`_posX`, `_posY`)
- [x] Edges stored in `projects.flow_edges_json`
- [x] `nodes:saveFlow` IPC (atomic delete + insert nodes + update edges)
- [x] Auto-save debounced 1 s on any node/edge/config change
- [x] Save button with unsaved indicator in toolbar
- [x] Edge connect: `latestEdges.current` updated synchronously inside `setEdges` updater
- [x] Edge / node deletions trigger auto-save
- [x] Close config panel when its node is deleted
- [x] Flow Editor only accessible via "Open Flow" from a project card (no bare `/flow` link)
- [x] Flow Editor header shows project name + breadcrumb back to Dashboard

### Trigger Node — Image Match
- [x] Upload reference image, threshold + scale sliders
- [x] Search Region — drag-to-draw window-relative region overlay (`region:pick` IPC)
- [x] Target window picker for search region

### Trigger Node — Coordinate
- [x] Window picker (same `recorder:listWindows` API)
- [x] `coords:pick` overlay — click to capture absolute position, convert to `relX/relY`
- [x] Stored as `{ relX, relY }` (0.0–1.0 fraction of window size)
- [x] Coordinate tolerance slider
- [x] Display as `"45% × 50%"` in node card and config panel

### Trigger Node — Manual / Loop
- [x] Manual mode — fires every engine tick while target window is alive
- [x] Loop mode selector: **∞ Infinite** / **# Limited** / **⌨ Stop Key**
- [x] Limited: `maxLoops` field + number input; engine auto-stops after last loop
- [x] Stop Key: key-capture UI (same pattern as Settings KeyBinder); pynput listener in engine
- [x] Node card shows loop info (`N× then stop` / `Stop on F9` / `Loops infinitely`)

### Action Node — Macro Recorder
- [x] Target window selection (win32gui + psutil); Refresh button
- [x] Start / Stop Recording via pynput; steps stored as `relX/relY` fractions
- [x] Live step list with count during recording
- [x] Delete / reorder / insert Wait / edit Wait duration (non-recording)
- [x] Delay-before-execution slider + Natural timing toggle
- [x] Playback: executor finds window live, converts relative → absolute px
- [x] Focus target window before recording (re-query bounds after focus)
- [x] Focus target window before playback (re-query bounds after focus)
- [x] DPI fix: `win32api.GetCursorPos()` in recorder callbacks (not pynput coords)
- [x] F9 hotkey stops recording — `{"type":"__stop__"}` on stdout → `recorder:auto-stopped` IPC
- [x] Recording indicator overlay (bottom-right pill, always-on-top, click-through, pulsing dot)
- [x] `recorder:auto-stopped` IPC uses `getMainWin()` — not `getAllWindows()[0]` — to avoid sending to indicator window
- [x] "Press F9 to stop" hint shown in ActionConfigPanel while recording is active
- [x] Test Run button

### Action Node — Text Search (Windows Accessibility)
- [x] Action type selector: Macro / Find & Click / Wait for Text
- [x] Find & Click — locates UI element by text via pywinauto, clicks centre
- [x] Wait for Text — polls until text appears, configurable timeout
- [x] Match modes: contains / exact / startsWith
- [x] Draw Target Area — window-relative search region for text search

### Condition Node
- [x] Label + expression textarea
- [x] Example expression chips (click to insert)
- [x] Available variables reference: `matchConfidence`, `lastResult`, `stepCount`, `loopCount`

### Engine
- [x] Image match trigger (OpenCV multi-scale template matching)
- [x] OCR text trigger (legacy, partially implemented)
- [x] Coordinate trigger (fires when target window is found)
- [x] Manual trigger (fires every tick while window is alive)
- [x] Loop count tracking (`trigger_fire_counts`); engine auto-stops at `maxLoops`
- [x] Stop Key listener (pynput background thread, started before main loop)
- [x] `execute_window_macro` with targetWindow focus + re-query bounds
- [x] Find & Click + Wait for Text actions via `text_search.py`
- [x] Reads `scanIntervalMs` from `settings.json` each tick
- [x] Emits `engine:stopped` IPC with `projectId` on process exit

### Global Hotkeys
- [x] Start / Stop / Panic key bindings in `settings.json`
- [x] Registered via `electron.globalShortcut` on app launch
- [x] Re-registered immediately when changed in Settings
- [x] **Stop / Panic call `forceStop()` directly in main process** — no renderer round-trip; works from any window, any page, even when minimised
- [x] **Start forwarded to renderer** → `GlobalHotkeyHandler` component (mounted in root layout, always active)
- [x] `engine:stopped` sent by `on('exit')` handler; dashboard badge resets; DB `setActive` cleared via `GlobalHotkeyHandler`

### Dashboard
- [x] Create / arm / delete projects
- [x] Arm button starts engine directly (`engine.start(id)`) with loading spinner
- [x] Stop button on active project card
- [x] ACTIVE badge on running project
- [x] Hotkey reference bar (Start / Stop / Panic key badges, link to Settings)
- [x] `engine:stopped` subscription resets local project state

### Script Library
- [x] Lists all projects with Open / Duplicate / Export / Delete actions
- [x] Export flow as portable `.gcflow` JSON bundle (asset images as base64)
- [x] Import `.gcflow` file (re-maps asset IDs, creates new project)
- [x] Duplicate project (clones nodes + edges)

### Settings
- [x] Python executable path (editable)
- [x] Engine scan interval slider (50–500 ms, FPS estimate)
- [x] Global hotkey bindings UI (click-to-capture key combos)
- [x] Save button with confirmation

### Bug Fixes
- [x] "Object has been destroyed" on `coords:pick` — `finished` guard flag in overlay
- [x] Same guard added to `region:pick`
- [x] Macro clicks too low — DPI mismatch fix + re-query bounds after focus
- [x] Edge connections not saving — `latestEdges.current` updated inside `setEdges` updater
- [x] `recorder:auto-stopped` / `recorder:step` sent to wrong window when indicator is open — fixed with `getMainWin()`
- [x] Hotkeys silently ignored on Dashboard — moved to `GlobalHotkeyHandler` in root layout
- [x] Bare `/flow` URL saves to ghost `'default'` project — replaced with "no project selected" screen

### Documentation
- [x] `README.md` — developer setup + architecture reference
- [x] `GUIDE.md` — end-user guide (non-technical, step-by-step)
- [x] `prd.md` — product requirements document
- [x] `.gitignore` — covers Node, Python, runtime data, editor files

---

## 🔲 Remaining

### Bundled Python Runtime
- [ ] Freeze `engine/main.py` + all dependencies into a single `.exe` via PyInstaller
- [ ] Electron spawns the frozen `.exe` instead of calling `python main.py`
- [ ] No Python installation required on the guest machine

### Polish / QoL
- [ ] Confirmation dialog before deleting a project (instead of `window.confirm`)
- [ ] Undo/redo for flow canvas operations
- [ ] Node search / filter on large canvases
- [ ] Duplicate node on canvas (right-click context menu)

---

## 🗒️ Deferred / Out of Scope

- Tesseract OCR trigger — pywinauto covers most UI text use cases without external dependencies
- Linux / macOS support — engine layer is Windows-specific (pywin32, pyautogui, pynput hooks)
- Multi-monitor aware coordinate system — currently assumes primary monitor
- Cloud sync of scripts — by design, fully local and portable
