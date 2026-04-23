# g-clicker

Smart Windows desktop macro application with a visual flow editor and AI-powered screen detection. Macros are recorded relative to the target window — they work correctly across different screen resolutions and window positions without re-recording.

> **Windows only.** The automation engine uses `pyautogui`, `pywin32`, `pynput`, and `pywinauto` — all Windows-specific.

---

## Features

- **Image-match triggers** — OpenCV multi-scale template matching detects UI elements regardless of minor resolution or scale differences
- **Coordinate triggers** — fire on a window-relative position (stored as %, portable across window moves/resizes)
- **Manual / Loop triggers** — repeat on every engine tick while a window is open; configurable as infinite, N-times, or until a key is pressed
- **Macro recorder** — mouse + keyboard recording stored as relative coordinates; plays back correctly at any window size or position
- **Find & Click / Wait for Text** — locate UI elements by their text via the Windows Accessibility API (no image required)
- **Visual flow editor** — drag-and-drop node canvas (React Flow); Trigger → Action → Condition chains
- **Search regions** — restrict image scanning to a sub-area of the window for accuracy and lower CPU
- **Global hotkeys** — Start / Stop / Panic keys work even when g-clicker is minimised or another window has focus
- **Script Library** — export flows as portable `.gcflow` bundles (images included); import on any machine
- **Auto-save** — flow canvas saves automatically 1 second after any change

---

## Prerequisites

| Tool | Version | Download |
|---|---|---|
| Node.js | 20 or later | https://nodejs.org |
| Python | 3.10 or later | https://www.python.org/downloads |

---

## First-time setup

### 1 — Install JS dependencies

```bash
# Root (Electron + database layer)
npm install

# Renderer (Next.js UI)
npm install --prefix renderer
```

### 2 — Install Python dependencies

```bash
cd engine
python -m pip install -r requirements.txt
```

Installs: `opencv-python`, `mss`, `pyautogui`, `pywin32`, `pynput`, `psutil`, `Pillow`, `numpy`, `pywinauto`.

> If `python` is not on your PATH use the full path:
> `C:\Python312\python.exe -m pip install -r requirements.txt`

### 3 — Compile Electron TypeScript (one-time)

```bash
npx tsc -p tsconfig.electron.json
```

Only needed once. `npm run dev` recompiles automatically on subsequent runs.

---

## Running in development

```bash
npm run dev
```

Starts three concurrent processes:

| Process | What it does |
|---|---|
| `NEXT` | Next.js renderer on `http://localhost:3000` |
| `TSC` | TypeScript compiler watching `electron/` |
| `ELECTRON` | Waits for port 3000 + compiled JS, then opens the app window |

First launch takes ~15 s. Subsequent runs are faster.

---

## Building a portable executable

```bash
npm run dist
```

Output in `dist-build/`. Produces a single portable `.exe` — no installer required. Copy the `dist-build/` folder to any Windows machine and run it.

---

## Project structure

```
g-clicker/
├── electron/
│   ├── main.ts                  App entry point; registers globalShortcuts + IPC handlers
│   ├── preload.ts               Context-bridge — exposes window.gclicker to renderer
│   ├── overlay.html             Fullscreen transparent coordinate-picker overlay
│   ├── region-overlay.html      Fullscreen transparent region-draw overlay
│   ├── recording-indicator.html Always-on-top pill shown during macro recording
│   └── ipc/
│       ├── engine.ts            Start/stop Python engine; exports forceStop() for hotkeys
│       ├── recorder.ts          Macro recorder lifecycle (start/stop/testRun/auto-stop)
│       ├── coords.ts            Screen coordinate picker (overlay window)
│       ├── region.ts            Drag-to-draw region picker (overlay window)
│       ├── projects.ts          CRUD for automation projects
│       ├── nodes.ts             CRUD + saveFlow (atomic node + edge write)
│       ├── assets.ts            Save/delete reference image files
│       ├── settings.ts          Read/write settings.json; re-registers hotkeys on save
│       └── scripts.ts           Export/import .gcflow bundles; duplicate projects
├── db/
│   ├── schema.ts                Drizzle ORM schema (Projects, Nodes, Assets)
│   └── database.ts              sql.js WASM init + persist() helper
├── renderer/                    Next.js frontend (static export for Electron)
│   └── src/
│       ├── app/
│       │   ├── layout.tsx               Root layout; mounts GlobalHotkeyHandler
│       │   ├── page.tsx                 Dashboard — create/arm/stop/delete projects
│       │   ├── flow/page.tsx            Flow Editor — breadcrumb header + FlowCanvas
│       │   ├── scripts/page.tsx         Script Library — export/import/duplicate
│       │   └── settings/page.tsx        Settings — Python path, scan interval, hotkeys
│       ├── components/
│       │   ├── flow/
│       │   │   ├── FlowCanvas.tsx           React Flow canvas + toolbar + engine log drawer
│       │   │   ├── TriggerNode.tsx           Trigger node card (image/coord/manual modes)
│       │   │   ├── ActionNode.tsx            Action node card
│       │   │   ├── ConditionNode.tsx         Condition node card
│       │   │   ├── TriggerConfigPanel.tsx    Slide-in config for triggers
│       │   │   ├── ActionConfigPanel.tsx     Slide-in config for actions (macro recorder UI)
│       │   │   └── ConditionConfigPanel.tsx  Slide-in config for conditions
│       │   ├── layout/
│       │   │   ├── TitleBar.tsx             Custom frameless title bar + window controls
│       │   │   ├── Sidebar.tsx              Collapsible nav sidebar
│       │   │   └── GlobalHotkeyHandler.tsx  Always-mounted client component; handles hotkey:start
│       │   └── ui/                          Button, Input, Badge (shadcn-style primitives)
│       └── types/
│           ├── index.ts                     Shared domain types (TriggerConfig, ActionConfig, …)
│           └── electron.d.ts                window.gclicker TypeScript declaration
├── engine/
│   ├── main.py             Engine entry point — detection loop spawned by Electron
│   ├── capture.py          Screen capture via mss
│   ├── vision.py           Multi-scale OpenCV template matching
│   ├── executor.py         Mouse & keyboard via pyautogui; window-relative playback
│   ├── recorder.py         pynput recorder — streams JSON steps to stdout; F9 to stop
│   ├── logic.py            Flow graph evaluator (reads nodes from DB)
│   ├── windows_util.py     win32gui helpers — list windows, get live bounds, focus window
│   ├── text_search.py      pywinauto text element search (Find & Click / Wait for Text)
│   └── requirements.txt
├── assets/
│   └── icon.ico            App icon (source-tracked); user reference images go in subdirs (gitignored)
├── data/                   SQLite database created at runtime (gitignored)
├── GUIDE.md                End-user usage guide (non-technical)
├── README.md               This file
├── prd.md                  Product requirements document
├── todo.md                 Development checklist
└── package.json
```

---

## Database schema

```
Projects
  id              TEXT  PK
  name            TEXT
  is_active       BOOL
  created_at      TEXT
  flow_edges_json TEXT   -- JSON array of React Flow edges; default '[]'

Nodes
  id          TEXT  PK
  project_id  TEXT  FK → Projects (cascade delete)
  type        TEXT  -- 'TRIGGER' | 'ACTION' | 'CONDITION'
  config_json TEXT  -- serialised TriggerConfig / ActionConfig / ConditionConfig
                    -- also carries _posX / _posY for canvas position

Assets
  id          TEXT  PK
  project_id  TEXT  FK → Projects (cascade delete)
  file_path   TEXT  -- relative path under assets/<uuid>/
```

Each project has exactly one flow. Nodes and edges are loaded from the DB on every engine tick, so changes take effect without restarting the engine.

---

## Engine IPC protocol

The Python engine (`engine/main.py`) is spawned as a child process by `electron/ipc/engine.ts`. Communication is:

- **Electron → Python:** command-line args (`--project <id>`) + `SIGTERM` to stop
- **Python → Electron:** JSON lines on stdout forwarded to the renderer as `engine:log` events

The recorder (`engine/recorder.py`) additionally streams individual step objects as JSON lines, and emits `{"type":"__stop__"}` when F9 is pressed to trigger the `recorder:auto-stopped` IPC event.

---

## Global hotkey flow

```
globalShortcut fires (OS-level, any focused window)
  ├─ Start key  → renderer 'hotkey:start' → GlobalHotkeyHandler → engine.start(activeProjectId)
  ├─ Stop key   → forceStop() in main process (no renderer round-trip)
  └─ Panic key  → forceStop() in main process (no renderer round-trip)

engine process exits
  └─ on('exit') → renderer 'engine:stopped' event → dashboard badge reset + DB setActive(false)
```

Stop and Panic bypass the renderer entirely — they work even when g-clicker is minimised, the renderer is busy, or the user is on any page.

---

## Troubleshooting

| Problem | Fix |
|---|---|
| `dist/electron/main.js` not found | Run `npx tsc -p tsconfig.electron.json` |
| Electron window is blank | Check browser DevTools console for errors |
| Python engine won't start | Confirm `python --version` works; re-run `pip install -r engine/requirements.txt` |
| `sql.js` WASM not found | Run `npm install` at the project root |
| `pywin32` import error | Run `python -m pip install pywin32` then `python Scripts/pywin32_postinstall.py -install` |
| Clicks land at wrong position | Re-select the target window in the Action panel to refresh its bounds snapshot |
| Recording captures wrong coordinates | DPI scaling issue — ensure Python is DPI-aware or use the built-in `win32api.GetCursorPos()` path (already the default) |
| F9 doesn't stop recording | Make sure the recording overlay dot is visible; some elevated processes block `pynput` — try running as Administrator |
| Hotkey doesn't fire in game | The game may grab the key — assign a different combo in Settings (e.g. `Ctrl+F12`) |
| `pynput` captures no input | Process is running at higher privilege — run g-clicker as Administrator |
