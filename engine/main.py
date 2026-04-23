"""
g-clicker Automation Engine
Entry point spawned by the Electron main process.
Communicates with Electron via JSON lines over stdout/stdin.
"""
from __future__ import annotations
import argparse
import json
import os
import sys
import signal
import sqlite3
import time
import threading
import cv2
from pathlib import Path

from capture import ScreenCapture, Region
from vision import VisionEngine
from executor import InputExecutor
from logic import FlowLogic
from windows_util import get_window_bounds
from text_search import find_text_element

import pyautogui


def log(msg: str) -> None:
    print(msg, flush=True)


def load_project_nodes(db_path: Path, project_id: str) -> list[dict]:
    conn = sqlite3.connect(str(db_path))
    conn.row_factory = sqlite3.Row
    cur = conn.cursor()
    cur.execute("SELECT * FROM nodes WHERE project_id = ?", (project_id,))
    rows = [dict(r) for r in cur.fetchall()]
    conn.close()
    return rows


def load_settings(app_path: Path) -> dict:
    settings_path = app_path / "settings.json"
    try:
        with open(settings_path, "r") as f:
            return json.load(f)
    except Exception:
        return {}


def load_asset(app_path: Path, file_path: str):
    abs_path = app_path / file_path
    if not abs_path.exists():
        return None
    return cv2.imread(str(abs_path))


def resolve_search_region(config: dict, settings_key: str = "searchRegion") -> Region | None:
    """Resolve a window-relative search region to absolute pixel Region."""
    sr = config.get(settings_key)
    tw = config.get("targetWindow")
    if not sr or not tw:
        return None
    bounds = get_window_bounds(tw.get("title"), tw.get("process"))
    if not bounds:
        return None
    x = int(bounds["x"] + sr["relX"] * bounds["w"])
    y = int(bounds["y"] + sr["relY"] * bounds["h"])
    w = max(1, int(sr["relW"] * bounds["w"]))
    h = max(1, int(sr["relH"] * bounds["h"]))
    return Region(x=x, y=y, w=w, h=h)


def _start_stop_key_listener(key_str: str, stop_event: threading.Event, log_fn) -> None:
    """Start a background pynput listener that sets stop_event when key_str is pressed."""
    from pynput import keyboard as pynput_keyboard

    parts  = [p.strip() for p in key_str.split('+')]
    target = parts[-1].lower() if parts else ''
    mods   = {p.lower() for p in parts[:-1]}

    mod_map = {
        'ctrl':  {pynput_keyboard.Key.ctrl_l,  pynput_keyboard.Key.ctrl_r},
        'alt':   {pynput_keyboard.Key.alt_l,   pynput_keyboard.Key.alt_r, pynput_keyboard.Key.alt_gr},
        'shift': {pynput_keyboard.Key.shift_l, pynput_keyboard.Key.shift_r},
    }

    pressed: set = set()

    def _mod_satisfied() -> bool:
        for mod in mods:
            if not any(mk in pressed for mk in mod_map.get(mod, set())):
                return False
        return True

    def _key_matches(key) -> bool:
        try:
            if hasattr(key, 'name') and key.name:
                return key.name.lower() == target
            if hasattr(key, 'char') and key.char:
                return key.char.lower() == target
        except Exception:
            pass
        return False

    def on_press(key):
        for keys in mod_map.values():
            if key in keys:
                pressed.add(key)
                return
        if _key_matches(key) and _mod_satisfied():
            log_fn(f"[engine] Stop key '{key_str}' pressed, stopping")
            stop_event.set()
            return False  # stop listener

    def on_release(key):
        pressed.discard(key)

    listener = pynput_keyboard.Listener(on_press=on_press, on_release=on_release)
    listener.daemon = True
    listener.start()


def run_engine(project_id: str, app_path: Path, stop_event: threading.Event) -> None:
    db_path = app_path / "data" / "gclicker.db"

    capture  = ScreenCapture()
    vision   = VisionEngine()
    executor = InputExecutor()

    trigger_fire_counts: dict = {}  # trigger_id -> int, reset each engine run

    # Start stop-key listener if any trigger uses loopMode=stopKey
    initial_nodes = load_project_nodes(db_path, project_id)
    initial_logic = FlowLogic(initial_nodes)
    for _t in initial_logic.get_triggers():
        _cfg = initial_logic.get_config(_t["id"])
        if _cfg.get("loopMode") == "stopKey" and _cfg.get("stopKey"):
            _start_stop_key_listener(_cfg["stopKey"], stop_event, log)
            log(f"[engine] Stop key listener active: {_cfg['stopKey']}")
            break

    log(f"[engine] Starting for project {project_id}")

    while not stop_event.is_set():
        try:
            settings = load_settings(app_path)
            scan_ms  = int(settings.get("scanIntervalMs", 100))

            nodes = load_project_nodes(db_path, project_id)
            logic = FlowLogic(nodes)
            frame = capture.capture_region()

            for trigger in logic.get_triggers():
                config    = logic.get_config(trigger["id"])
                max_loops = config.get("maxLoops")
                t_id      = trigger["id"]
                found     = False

                # Skip if this trigger already hit its loop limit
                if max_loops is not None and trigger_fire_counts.get(t_id, 0) >= int(max_loops):
                    continue

                if config.get("assetId"):
                    template = load_asset(app_path, config["assetId"])
                    if template is not None:
                        search_region = resolve_search_region(config)
                        result = vision.find_template(
                            frame, template,
                            threshold=config.get("matchThreshold", 0.8),
                            scale_range=(config.get("scaleMin", 0.8), config.get("scaleMax", 1.2)),
                            search_region=search_region,
                        )
                        found = result.found
                        if found:
                            log(f"[engine] MATCH trigger={trigger['id']} conf={result.confidence:.2f}")

                elif config.get("ocrText"):
                    result = vision.find_text(frame, config["ocrText"])
                    found = result.found
                    if found:
                        log(f"[engine] OCR MATCH trigger={trigger['id']} text={config['ocrText']}")

                elif config.get("coordinate") and config.get("targetWindow"):
                    tw = config["targetWindow"]
                    bounds = get_window_bounds(tw.get("title"), tw.get("process"))
                    if bounds:
                        found = True
                        log(f"[engine] COORD MATCH trigger={trigger['id']}")

                elif config.get("mode") == "manual" and config.get("targetWindow"):
                    tw = config["targetWindow"]
                    bounds = get_window_bounds(tw.get("title"), tw.get("process"))
                    if bounds:
                        found = True
                        log(f"[engine] MANUAL trigger={trigger['id']}")

                if found:
                    # Count this fire and log progress when limited
                    new_count = trigger_fire_counts.get(t_id, 0) + 1
                    trigger_fire_counts[t_id] = new_count
                    if max_loops is not None:
                        log(f"[engine] Loop {new_count}/{max_loops} trigger={t_id}")

                    for action_node in [n for n in nodes if n["type"] == "ACTION"]:
                        action_cfg  = logic.get_config(action_node["id"])
                        action_type = action_cfg.get("actionType", "macro")
                        delay_ms    = action_cfg.get("delay", 0)

                        if action_type == "macro":
                            tw = action_cfg.get("targetWindow") or {}
                            executor.execute_window_macro(
                                steps=action_cfg.get("macro", []),
                                window_title=tw.get("title") or None,
                                window_process=tw.get("process") or None,
                                use_natural_timing=action_cfg.get("useNaturalTiming", False),
                                pre_delay_ms=delay_ms,
                            )
                            log(f"[engine] EXECUTED action={action_node['id']}")

                        elif action_type in ("findAndClick", "waitForText"):
                            tw  = action_cfg.get("targetWindow", {})
                            _execute_text_action(action_cfg, action_type, tw, log)

                    # Stop after last loop if a limit was set
                    if max_loops is not None and new_count >= int(max_loops):
                        log(f"[engine] Reached max {max_loops} loop(s), stopping")
                        stop_event.set()
                        break  # exit trigger for-loop

            if not stop_event.is_set():
                time.sleep(scan_ms / 1000.0)

        except Exception as e:
            import traceback
            log(f"[engine] ERROR: {e}\n{traceback.format_exc()}")
            time.sleep(1.0)

    capture.close()
    log("[engine] Stopped")


def _execute_text_action(action_cfg: dict, action_type: str, tw: dict, log_fn) -> None:
    query      = action_cfg.get("searchText", "")
    match_mode = action_cfg.get("textMatchMode", "contains")
    timeout_ms = action_cfg.get("textTimeout", 5000)
    sr         = action_cfg.get("searchRegion")

    # Resolve search region to absolute coords if provided
    abs_region = None
    if sr and tw:
        bounds = get_window_bounds(tw.get("title"), tw.get("process"))
        if bounds:
            abs_region = {
                "x": int(bounds["x"] + sr["relX"] * bounds["w"]),
                "y": int(bounds["y"] + sr["relY"] * bounds["h"]),
                "w": max(1, int(sr["relW"] * bounds["w"])),
                "h": max(1, int(sr["relH"] * bounds["h"])),
            }

    if action_type == "findAndClick":
        elem = find_text_element(tw.get("title"), tw.get("process"), query, match_mode, abs_region)
        if elem:
            pyautogui.click(elem["x"], elem["y"])
            log_fn(f"[engine] FIND_CLICK text='{elem['text']}' at ({elem['x']},{elem['y']})")
        else:
            log_fn(f"[engine] WARN find_click: '{query}' not found")

    elif action_type == "waitForText":
        deadline = time.time() + timeout_ms / 1000.0
        while time.time() < deadline:
            elem = find_text_element(tw.get("title"), tw.get("process"), query, match_mode, abs_region)
            if elem:
                log_fn(f"[engine] WAIT_TEXT found='{elem['text']}'")
                return
            time.sleep(0.2)
        log_fn(f"[engine] WARN wait_for_text: '{query}' timed out after {timeout_ms}ms")


def main() -> None:
    parser = argparse.ArgumentParser(description="g-clicker engine")
    parser.add_argument("--project", required=True, help="Project ID to run")
    args = parser.parse_args()

    app_path = Path(os.environ.get("GCLICKER_APP_PATH", Path(__file__).parent.parent))

    stop_event = threading.Event()

    def on_signal(sig, frame):
        log("[engine] Received stop signal")
        stop_event.set()

    signal.signal(signal.SIGTERM, on_signal)
    signal.signal(signal.SIGINT,  on_signal)

    run_engine(args.project, app_path, stop_event)
    sys.exit(0)


if __name__ == "__main__":
    main()
