# PRD — g-clicker Product Requirements Document

## 1. Overview

Gamers and power users often need to automate repetitive tasks in games and desktop software. Traditional auto-clickers rely on fixed screen coordinates or exact timing, which break when the window moves, the resolution changes, or UI elements shift position.

**g-clicker** is a smart Windows desktop macro application. It continuously monitors the screen using computer vision and the Windows Accessibility API to detect visual patterns and UI elements, then executes user-recorded actions based on a customisable visual flow. All coordinates are stored relative to the target window — macros work correctly across different resolutions and window positions without re-recording.

---

## 2. Requirements

| # | Requirement |
|---|---|
| R1 | **Windows only.** Deep OS integration (win32gui, pynput, pyautogui) requires Windows. |
| R2 | **Resolution independence.** Coordinates stored as fractions of window size (0.0–1.0), not absolute pixels. |
| R3 | **Visual flow editor.** Drag-and-drop node canvas for building trigger → action logic. |
| R4 | **Multiple trigger types.** Image match (OpenCV), window-relative coordinate, and unconditional (manual/loop). |
| R5 | **Multiple action types.** Recorded macro replay, text-element click, wait-for-text. |
| R6 | **Global hotkeys.** Start/Stop/Panic keys work even when g-clicker is minimised or another window is focused. Stop and Panic bypass the renderer and kill the engine directly from the main process. |
| R7 | **Portability.** The entire project folder can be zipped and run on another machine. All paths are relative. Scripts exportable as self-contained `.gcflow` bundles. |
| R8 | **No cloud dependency.** Fully local — no internet required to run automations. |
| R9 | **Single-user.** No authentication, no multi-tenancy. |

---

## 3. Core Features

### 3.1 Screen Detection Engine
Continuously captures the screen and checks it against configured trigger conditions:

- **Image Match** — multi-scale OpenCV template matching. A reference image is slid across the captured frame at multiple scales; fires when best match score ≥ configured threshold. Optional search region limits scanning to a sub-area for accuracy and lower CPU usage.
- **Coordinate** — fires each tick the target window is found at the given window-relative position. Useful as an "always on while window is open" trigger.
- **Manual / Loop** — fires unconditionally every tick while the target window is alive. Supports infinite repeat, N-times limited, or until a configurable stop key is pressed.

### 3.2 Macro Recorder
Records mouse (click, double-click, right-click, scroll) and keyboard (keydown, keyup, type) events. Positions stored as `relX / relY` (fractions of the window dimensions at record time). On playback, live window bounds are queried and coordinates rescaled — the macro works regardless of where the window is or how large it is.

Recording indicator: a small always-on-top overlay appears during recording showing "● Recording — Press F9 to stop". F9 terminates the recorder and automatically returns the result to the app.

### 3.3 Text Element Actions (Windows Accessibility API)
Using **pywinauto**, the engine can search the Windows UI automation tree of the target application for elements by their text label:

- **Find & Click** — locate a control by text, click its centre
- **Wait for Text** — poll until text appears (configurable timeout), then continue

Match modes: `contains`, `startsWith`, `exact`. Optional bounding region to limit the search area.

### 3.4 Visual Flow Editor
A React Flow canvas where the user builds automation logic by connecting nodes:

| Node type | Colour | Purpose |
|---|---|---|
| **Trigger** | Blue | Defines the detection condition |
| **Action** | Green | Defines what to do when triggered |
| **Condition** | Orange | Branches the flow on a boolean expression |

Nodes auto-save 1 second after any change. Canvas positions are persisted alongside config. Flows are project-scoped (1 project : 1 flow).

### 3.5 Script Library
Export any project as a `.gcflow` JSON file — reference images are embedded as base64. Import on any machine to restore the project exactly.

---

## 4. User Flow

1. **Create project** — user names a new automation project on the Dashboard
2. **Build flow** — open the Flow Editor; add Trigger and Action nodes; configure and connect them
3. **Configure trigger** — upload reference image (Image Match), pick a coordinate, or select Manual mode
4. **Record macro** — select target window, click Record, perform actions, press F9 to stop
5. **Arm** — click Arm on the Dashboard; the engine starts scanning immediately
6. **Run** — g-clicker watches in the background; trigger fires → macro executes
7. **Stop** — click Stop on the project card, or press the Stop global hotkey from anywhere

---

## 5. Architecture

```
┌─────────────────────────────────────┐
│  Electron main process              │
│  ├─ globalShortcut (OS-level keys)  │
│  ├─ IPC handlers (ipcMain.handle)   │
│  └─ Spawns Python engine process    │
└────────────┬────────────────────────┘
             │ contextBridge (window.gclicker)
┌────────────▼────────────────────────┐
│  Next.js renderer (React)           │
│  ├─ Dashboard, Flow Editor, Library │
│  ├─ GlobalHotkeyHandler (layout)    │
│  └─ ReactFlow canvas + config UI   │
└────────────┬────────────────────────┘
             │ stdout JSON lines / SIGTERM
┌────────────▼────────────────────────┐
│  Python engine (engine/main.py)     │
│  ├─ capture.py  — mss screen grab   │
│  ├─ vision.py   — OpenCV matching   │
│  ├─ executor.py — pyautogui inputs  │
│  ├─ text_search.py — pywinauto      │
│  ├─ recorder.py — pynput recording  │
│  └─ windows_util.py — win32gui      │
└─────────────────────────────────────┘
             │ reads
┌────────────▼────────────────────────┐
│  SQLite database (data/gclicker.db) │
│  sql.js WASM + Drizzle ORM          │
└─────────────────────────────────────┘
```

---

## 6. Database Schema

```
Projects
  id              TEXT  PK  — UUID
  name            TEXT      — user-given project name
  is_active       BOOL      — whether currently armed/running
  created_at      TEXT      — ISO timestamp
  flow_edges_json TEXT      — JSON array of React Flow Edge objects; default '[]'

Nodes
  id          TEXT  PK  — UUID
  project_id  TEXT  FK  → Projects (CASCADE DELETE)
  type        TEXT      — 'TRIGGER' | 'ACTION' | 'CONDITION'
  config_json TEXT      — serialised config shape + _posX / _posY canvas position

Assets
  id          TEXT  PK  — UUID
  project_id  TEXT  FK  → Projects (CASCADE DELETE)
  file_path   TEXT      — relative path: assets/<uuid>/<filename>
```

One project has exactly one flow. Edges are stored on the project row to avoid a separate table. Node canvas positions are packed into `config_json` (prefixed `_`) rather than adding extra columns.

---

## 7. Tech Stack

| Layer | Technology | Why |
|---|---|---|
| Desktop shell | **Electron 36** | Cross-process window management, globalShortcut, file system access |
| UI framework | **Next.js** (static export) | React ecosystem, fast iteration, Tailwind integration |
| Styling | **Tailwind CSS + shadcn/ui** | Consistent dark-mode design system |
| Flow canvas | **React Flow (@xyflow/react)** | Drag-and-drop node editor with built-in handles and edges |
| Local database | **SQLite via sql.js (WASM)** | Zero-install embedded DB; persisted to file via Buffer write |
| ORM | **Drizzle ORM** | Type-safe schema + query builder for sql.js |
| Screen capture | **mss** | Fast low-latency Windows screen capture |
| Computer vision | **OpenCV-Python** | Multi-scale template matching; no GPU, no cloud |
| Input simulation | **pyautogui** | Cross-resolution mouse + keyboard control |
| Input recording | **pynput** | Low-level Windows input hook; F9 stop key |
| Win32 integration | **pywin32** | Window enumeration, bounds, focus, DPI-aware cursor position |
| UI text search | **pywinauto** | Windows Accessibility API — find and click elements by label |

---

## 8. Non-goals

- macOS / Linux support
- Cloud sync or multi-user collaboration
- Tesseract / external OCR (pywinauto covers UI text without extra dependencies)
- Anti-cheat bypass or kernel-level input injection
- A standalone mobile companion app
