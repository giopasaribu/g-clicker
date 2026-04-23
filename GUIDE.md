# g-clicker — User Guide

g-clicker lets you automate repetitive mouse and keyboard actions on your PC. You record what you want the computer to do, set a condition for when it should do it, and let the engine run it on repeat — even while you do something else.

---

## Table of Contents

1. [What you need to install first](#1-what-you-need-to-install-first)
2. [Starting the app](#2-starting-the-app)
3. [Quick overview of the screen](#3-quick-overview-of-the-screen)
4. [Step 1 — Create a project](#4-step-1--create-a-project)
5. [Step 2 — Open the Flow Editor](#5-step-2--open-the-flow-editor)
6. [Step 3 — Add a Trigger node](#6-step-3--add-a-trigger-node)
7. [Step 4 — Configure your trigger](#7-step-4--configure-your-trigger)
8. [Step 5 — Add an Action node](#8-step-5--add-an-action-node)
9. [Step 6 — Record your macro](#9-step-6--record-your-macro)
10. [Step 7 — Connect the nodes](#10-step-7--connect-the-nodes)
11. [Step 8 — Arm and run](#11-step-8--arm-and-run)
12. [Stopping the engine](#12-stopping-the-engine)
13. [Global hotkeys](#13-global-hotkeys)
14. [Advanced: Find & Click and Wait for Text](#14-advanced-find--click-and-wait-for-text)
15. [Advanced: Manual / Loop trigger](#15-advanced-manual--loop-trigger)
16. [Script Library — saving and sharing your work](#16-script-library--saving-and-sharing-your-work)
17. [Settings](#17-settings)
18. [Practical examples](#18-practical-examples)
19. [Troubleshooting](#19-troubleshooting)

---

## 1. What you need to install first

Before opening g-clicker for the first time, install these two programs:

### Python
Python is the engine that does the actual clicking and key-pressing.

1. Go to **https://www.python.org/downloads** and download the latest version (3.10 or newer)
2. Run the installer — on the first screen, **tick "Add Python to PATH"** before clicking Install
3. After installing, open **Command Prompt** (search for `cmd` in Start Menu) and run:
   ```
   cd path\to\g-clicker\engine
   python -m pip install -r requirements.txt
   ```
   Wait for it to finish. You only need to do this once.

### Node.js
Node.js runs the app itself.

1. Go to **https://nodejs.org** and download the LTS version
2. Install it with default settings
3. Open **Command Prompt** in the g-clicker folder and run:
   ```
   npm install
   npm install --prefix renderer
   ```

> If you received g-clicker as a pre-built `.exe`, skip everything above — just run the executable.

---

## 2. Starting the app

If running from source:
```
npm run dev
```
Wait about 15 seconds for the window to appear.

If you have a built `.exe`, just double-click it.

---

## 3. Quick overview of the screen

When the app opens you'll see:

- **Left strip (sidebar):** Navigation between Dashboard, Script Library, and Settings
- **Main area:** Changes depending on which section you're in

The main sections are:

| Section | What it's for |
|---|---|
| **Dashboard** | Create projects, start/stop the automation engine |
| **Flow Editor** | Build your automation (accessed from a project card) |
| **Script Library** | Export, import, duplicate, and manage saved projects |
| **Settings** | Python path, engine scan speed, global keyboard shortcuts |

---

## 4. Step 1 — Create a project

A **project** holds one automation flow — the instructions for what to watch for and what to do.

1. On the **Dashboard**, click **New Project**
2. Type a name (e.g. `Farm Gold`, `Auto Clicker`, `Daily Login`)
3. Press **Enter** or click **Create**

The project card appears in the list. You can have as many projects as you want.

---

## 5. Step 2 — Open the Flow Editor

Click **Open Flow** on the project card.

You'll see a dark canvas with a grid. This is where you build your automation by connecting **nodes** (building blocks).

Think of it like a flowchart:
- **Trigger node (blue)** = "watch for this"
- **Action node (green)** = "when you see it, do this"

---

## 6. Step 3 — Add a Trigger node

Click **+ Trigger** in the top-left toolbar of the canvas.

A blue node appears. This node decides *when* the automation fires.

Click the node to open its settings panel on the right side.

---

## 7. Step 4 — Configure your trigger

There are three trigger modes. Choose the one that fits your use case.

---

### Mode A — Image Match (default)

The engine scans your screen for a specific image — like a button, icon, or piece of UI — and fires when it finds it.

**Best for:** Detecting when something appears on screen (a popup, a button becoming available, a health bar running low).

**How to set it up:**

1. Take a screenshot of the element you want to detect. Crop it tightly so it's just that element.
2. In the trigger panel, click the **upload area** and select your cropped screenshot.
3. The image thumbnail appears on the node.

**Adjusting sensitivity:**

| Setting | What it does | Recommendation |
|---|---|---|
| **Match Threshold** | How similar the screen must look to your reference image. Higher = stricter. | Start at 80%. Lower it if the trigger never fires; raise it if it fires at the wrong time. |
| **Scale Tolerance (Min/Max)** | Allows for the element to appear slightly smaller or larger than your reference image. | Leave at 0.8×–1.2× unless your target changes size a lot. |

**Limit the search area (optional):**

If the element only ever appears in one corner of the window, you can tell the engine to only scan that area — this saves CPU and avoids false matches elsewhere.

1. Under **Search Region**, click **Load** and select the target window
2. Click **Draw Region**, then drag a rectangle over the area to scan
3. The region is shown as a percentage (e.g. `10%, 5% — 40×30%`)

---

### Mode B — Coordinate

Fires whenever a specific position on the screen is occupied by the target window. Useful as a simple "always fire" trigger for a specific window.

1. Click **Coord** in the mode switcher
2. Click **Load** and select the target window from the list
3. Click **Pick on Screen** — the screen dims with a crosshair
4. Click the spot you care about (inside the target window)
5. The position is saved as a percentage of the window (e.g. `45% × 50%`) so it works even if the window is moved or resized

---

### Mode C — Manual / Loop

Fires continuously while the target window is open, on every engine tick. Use this when you don't need any visual condition — you just want to repeat an action over and over.

1. Click **Manual** in the mode switcher
2. Click **Load** and select the target window
3. Choose how long it should run:

| Loop Mode | What it does |
|---|---|
| **∞ Infinite** | Runs forever until you press Stop |
| **# Limited** | Runs a set number of times, then stops automatically |
| **⌨ Stop Key** | Runs until you press a chosen keyboard key |

For **# Limited**, type the number of times to repeat.

For **⌨ Stop Key**, click the key field and press any key on your keyboard to assign it (e.g. press `F8` to use F8 as the stop key).

> **Add a Wait step** inside your macro (see Section 9) to control how fast it repeats — without a wait, it will fire as fast as the engine tick rate (every 50–500ms depending on your settings).

---

## 8. Step 5 — Add an Action node

Click **+ Action** in the top-left toolbar.

A green node appears. Click it to open its settings panel.

There are three action types:

| Type | What it does |
|---|---|
| **Execute Macro** | Replays recorded mouse clicks and keypresses |
| **Find & Click** | Finds a UI element by its text label and clicks it |
| **Wait for Text** | Waits until specific text appears in the window, then continues |

The most common is **Execute Macro** — covered in the next section.

---

## 9. Step 6 — Record your macro

A macro is a recording of your mouse and keyboard actions. g-clicker replays them back inside your target window — and because positions are stored as percentages of the window size, the macro works even if you move or resize the window later.

### 1. Select the target window

1. In the Action panel, click **Refresh** (or **Load Windows**)
2. A list of all open windows appears — click the window you want to record in (e.g. your game, browser, or app)
3. The selected window shows at the top of the panel

> Open your target app before selecting it here.

### 2. Start recording

1. Click **Start Recording**
2. g-clicker minimises itself and a small overlay appears in the bottom-right corner of your screen showing **● Recording — Press F9 to stop**
3. Switch to your target app and perform the actions you want to automate:
   - Mouse clicks (left, right, middle)
   - Double-clicks
   - Scroll wheel
   - Key presses and text input
   - You can pause naturally — the timing between steps is recorded too

### 3. Stop recording

Press **F9** on your keyboard. g-clicker comes back to the front and the step list fills in.

> You can also click **Stop Recording** inside g-clicker, but F9 is easier since you don't have to switch windows.

### 4. Review and edit your steps

Each step shows in the list:

```
🖱 Click (52%, 48%)           +0.5s
⌨ Type "hello"                +1.2s
⏱ Wait 500ms
```

You can:
- **Reorder** steps with the ▲ ▼ arrows
- **Delete** a step with the trash icon
- **Insert a Wait** between two steps (click the small `+ insert wait` link between them) — useful to slow down a fast loop
- **Change a Wait's duration** by clicking the number and typing a new value in milliseconds (1000ms = 1 second)

### 5. Playback settings

| Setting | What it does |
|---|---|
| **Delay before start** | How many milliseconds to wait before the macro begins. Set to 500–1000ms if you need time to switch windows before it fires. |
| **Natural timing** | ON = replay with the same pauses you had while recording. OFF = execute as fast as possible. |

### 6. Test it

Click **Test Run** at the bottom of the panel. The macro runs once immediately so you can check it works correctly.

> g-clicker focuses the target window automatically before running.

---

## 10. Step 7 — Connect the nodes

Back on the canvas, you need to connect your Trigger and Action nodes so the engine knows "when the trigger fires, run this action."

1. Hover over the **bottom edge** of the Trigger node — a small dot (handle) appears
2. Click and drag from that dot to the **top edge** of the Action node
3. A line appears connecting them

The flow now reads: **[Trigger fires] → [Action runs]**

You can connect one trigger to multiple actions, or have multiple triggers all feeding into the same action. Build it like a flowchart.

**Saving:** The flow saves automatically 1 second after any change. You'll see a small "● Unsaved" indicator in the top-right of the canvas when changes are pending, and "Saving…" while it writes. You can also click the **Save** button to save immediately.

---

## 11. Step 8 — Arm and run

1. Go back to the **Dashboard** (click the top icon in the left sidebar, or use the **← Projects** link in the flow editor header)
2. Click **Arm** on your project card
3. The button changes to **Stop** and the card shows an **ACTIVE** badge
4. The engine starts automatically — it is now scanning your screen and will fire the macro when your trigger condition is met

> Only one project can be active at a time. Arming a new project automatically stops the previous one.

---

## 12. Stopping the engine

**From the dashboard:** Click the **Stop** button on the active project card.

**From anywhere:** Press your configured **Stop hotkey** (default: **F6**) — works even if g-clicker is minimised or another window is in front.

**Emergency stop:** Press your **Panic key** (default: **F7**) — immediately kills the engine process.

If you set a **# Limited** loop count, the engine stops itself automatically after the last loop.

If you set a **⌨ Stop Key** on the trigger, pressing that key stops the engine from anywhere.

---

## 13. Global hotkeys

These keyboard shortcuts work even when g-clicker is in the background or minimised.

| Default key | Action |
|---|---|
| **F5** | Start the engine (runs the currently armed project) |
| **F6** | Stop the engine |
| **F7** | Panic — kills the engine immediately |

You can change all three in **Settings**. To assign a new key:
1. Go to **Settings** from the sidebar
2. In the **Global Hotkeys** section, click the button next to the action you want to change
3. Press any key (or key combination like Ctrl+F1) on your keyboard
4. Click **Save Settings**

The current hotkeys are shown as small key badges on the Dashboard for quick reference.

---

## 14. Advanced: Find & Click and Wait for Text

These action types work differently from the macro recorder — instead of replaying fixed coordinates, they search the window for text content using Windows Accessibility APIs.

### Find & Click

Finds a UI element (button, link, label) by its text and clicks its centre.

**Example use case:** A button that says "Claim Reward" appears in different positions depending on the screen state. Instead of recording a fixed coordinate, you tell g-clicker "find the element with text 'Claim Reward' and click it."

**Setup:**
1. Select the action type as **Find & Click**
2. Select the target window
3. In **Search Text**, type the label you're looking for
4. Set **Match Mode**:
   - **contains** — text appears anywhere in the element label (most flexible)
   - **startsWith** — element label begins with your text
   - **exact** — element label must match exactly

### Wait for Text

Pauses the flow until specific text appears in the window, then lets the next action run.

**Setup:** Same as above, plus set a **Timeout** — how many seconds to wait before giving up.

---

## 15. Advanced: Manual / Loop trigger

This trigger mode doesn't watch for anything — it just fires on every engine tick while the target window is open. Use it for anything you want to repeat on a timer.

**Example:** Spam a channel-switch action in a game every 2 seconds.

1. Add a Trigger node, switch to **Manual** mode
2. Select the game window
3. Set loop mode to **∞ Infinite** (or a limited count, or a stop key)
4. Add an Action node with your macro
5. In the macro, add a **Wait** step at the end (e.g. 2000ms) to pace the repetition
6. Connect the nodes, save, arm, and run

The Wait step at the end of the macro means each full cycle takes at least 2 seconds before firing again.

---

## 16. Script Library — saving and sharing your work

The **Script Library** (second icon in sidebar) lists all your projects with extra management options.

| Action | What it does |
|---|---|
| **Open** | Opens the project's flow editor |
| **Duplicate** | Makes a copy of the project with all its nodes (useful for variations) |
| **Export** | Saves the project as a `.gcflow` file you can share or back up. Reference images are bundled inside. |
| **Import** | Opens a `.gcflow` file from someone else (or your own backup) and adds it as a new project |
| **Delete** | Permanently removes the project and all its data |

> Exported `.gcflow` files are portable — they contain everything needed to run the project on another machine.

---

## 17. Settings

Access via the gear icon at the bottom of the sidebar.

| Setting | What it does |
|---|---|
| **Python Executable** | Path to your Python installation. Default is `python` (works if Python is on PATH). Change to the full path if the engine won't start. |
| **Scan Interval** | How often the engine checks the screen (50–500ms). Lower = more responsive but higher CPU usage. 100ms is a good default. |
| **Start / Stop / Panic hotkeys** | Global keyboard shortcuts. Click a button and press any key to assign it. |

Click **Save Settings** after making changes.

---

## 18. Practical examples

### Example 1 — Auto-click a resource button in a game

The game has a "Collect" button that appears when resources are ready. You want to click it automatically.

1. Screenshot the "Collect" button (just that button, cropped tightly)
2. Create a project → Open Flow
3. Add a **Trigger** node → Image Match → upload your screenshot
4. Add an **Action** node → Execute Macro → select the game window
5. Record a macro: just click the button once, then stop (F9)
6. Connect Trigger → Action
7. Save, go to Dashboard, Arm, done

The engine will find the button on screen and click it every time it appears.

---

### Example 2 — Spam a channel switch in a game

You need to switch channels repeatedly because the current one is full.

1. Create a project → Open Flow
2. Add a **Trigger** node → Manual mode → select the game window → Loop mode: **∞ Infinite**
3. Add an **Action** node → Execute Macro → select the game window
4. Record the sequence: open channel list → click Channel 1 → stop (F9)
5. In the step list, add a **Wait** at the end (e.g. 3000ms) so it doesn't spam too fast
6. Connect Trigger → Action, save, arm, run
7. Press your Stop hotkey when you successfully join a channel

---

### Example 3 — Daily login reward

A web page has a "Daily Login" button that you always forget to click.

1. Screenshot the "Daily Login" button
2. Create a project → Open Flow → Image Match trigger with the screenshot
3. Add an Action node → Find & Click → search text: `Daily Login`
4. Set loop mode on the trigger to **# Limited → 1** (click it once and stop)
5. Arm the project, run the engine when you open the browser

---

## 19. Troubleshooting

### The engine won't start

- Make sure Python is installed and on your PATH. Open Command Prompt and type `python --version` — it should show a version number.
- If you get a module not found error, re-run: `cd engine && python -m pip install -r requirements.txt`
- In Settings, try changing **Python Executable** to the full path, e.g. `C:\Python312\python.exe`

### The macro clicks in the wrong place

- Re-select the target window in the Action panel. The window may have been resized or moved since you recorded.
- Make sure the target window is open and not minimised when you arm the engine.

### The trigger never fires (Image Match)

- Lower the **Match Threshold** slider (try 70–75%)
- Check that your reference image is a clean screenshot from the same game/app at the same resolution
- Make sure the element is actually visible on screen when the engine is running
- If you set a Search Region, make sure it covers where the element actually appears

### The trigger fires at the wrong time (false positives)

- Raise the **Match Threshold** slider (try 90–95%)
- Crop your reference image more tightly so it's more unique
- Draw a **Search Region** to limit scanning to just the area where the element should appear

### I pressed F9 but the recording didn't stop

- Make sure the recording overlay (the red dot in the bottom-right) is still visible — if it disappeared, recording already stopped
- Try clicking **Stop Recording** in the Action panel if F9 doesn't respond

### The window list is empty

- Click **Refresh** in the panel
- Make sure your target app is open and not minimised when you refresh

### g-clicker doesn't detect inputs in my game

- Some games run at higher system privileges and block input recording. Right-click the g-clicker shortcut → **Run as Administrator** and try again.

### The Stop hotkey doesn't work

- Check that the hotkey isn't being captured by your game (many games grab F-keys). Assign a different key combination in Settings (e.g. Ctrl+F12).
- The default keys are F5 (Start), F6 (Stop), F7 (Panic). Change them in **Settings → Global Hotkeys** if there's a conflict.
