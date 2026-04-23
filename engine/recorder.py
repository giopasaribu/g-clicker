"""
Macro recorder — spawned by Electron when the user clicks Start Recording.
Listens to mouse + keyboard via pynput, converts absolute coords to relative
(% of the target window), and streams each step as a JSON line to stdout.
"""
from __future__ import annotations
import argparse
import json
import signal
import sys
import time
import win32api
from pynput import mouse, keyboard
from windows_util import focus_window, get_window_bounds


def emit(data: dict) -> None:
    print(json.dumps(data), flush=True)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--window-title",   default="")
    parser.add_argument("--window-process", default="")
    parser.add_argument("--window-x",  type=int, default=0)
    parser.add_argument("--window-y",  type=int, default=0)
    parser.add_argument("--window-w",  type=int, default=1920)
    parser.add_argument("--window-h",  type=int, default=1080)
    args = parser.parse_args()

    win_x: int = args.window_x
    win_y: int = args.window_y
    win_w: int = max(args.window_w, 1)
    win_h: int = max(args.window_h, 1)

    # Bring the target window to the foreground before recording starts,
    # then re-query live bounds so stale snapshot coords don't cause offset.
    if args.window_title or args.window_process:
        focus_window(args.window_title or None, args.window_process or None)
        time.sleep(0.2)
        live = get_window_bounds(args.window_title or None, args.window_process or None)
        if live:
            win_x = live["x"]
            win_y = live["y"]
            win_w = max(live["w"], 1)
            win_h = max(live["h"], 1)

    start_ms = time.time() * 1000

    def ts() -> int:
        return round(time.time() * 1000 - start_ms)

    # ── Mouse ──────────────────────────────────────────────────────────────
    def on_click(abs_x: int, abs_y: int, button: mouse.Button, pressed: bool) -> None:
        if not pressed:
            return
        # Use win32api.GetCursorPos() so coordinates are in the same logical
        # pixel space as win32gui.GetWindowRect (avoids DPI mismatch with pynput).
        cx, cy = win32api.GetCursorPos()
        rel_x = round((cx - win_x) / win_w, 4)
        rel_y = round((cy - win_y) / win_h, 4)
        btn_map = {
            mouse.Button.left:   "click",
            mouse.Button.right:  "rightclick",
            mouse.Button.middle: "middleclick",
        }
        emit({
            "type":      btn_map.get(button, "click"),
            "relX":      rel_x,
            "relY":      rel_y,
            "timestamp": ts(),
        })

    def on_scroll(abs_x: int, abs_y: int, dx: int, dy: int) -> None:
        cx, cy = win32api.GetCursorPos()
        rel_x = round((cx - win_x) / win_w, 4)
        rel_y = round((cy - win_y) / win_h, 4)
        emit({
            "type":      "scroll",
            "relX":      rel_x,
            "relY":      rel_y,
            "dx":        dx,
            "dy":        dy,
            "timestamp": ts(),
        })

    # ── Keyboard ───────────────────────────────────────────────────────────
    def on_press(key: keyboard.Key | keyboard.KeyCode) -> None:
        # F9 = stop recording (not recorded as a step)
        if key == keyboard.Key.f9:
            emit({"type": "__stop__", "timestamp": ts()})
            mouse_listener.stop()
            keyboard_listener.stop()
            return
        try:
            char = key.char  # type: ignore[union-attr]
            if char:
                emit({"type": "type", "text": char, "timestamp": ts()})
        except AttributeError:
            key_name = str(key).replace("Key.", "")
            emit({"type": "keydown", "key": key_name, "timestamp": ts()})

    def on_release(key: keyboard.Key | keyboard.KeyCode) -> None:
        try:
            key.char  # type: ignore[union-attr]
        except AttributeError:
            key_name = str(key).replace("Key.", "")
            emit({"type": "keyup", "key": key_name, "timestamp": ts()})

    # ── Listeners ──────────────────────────────────────────────────────────
    mouse_listener    = mouse.Listener(on_click=on_click, on_scroll=on_scroll)
    keyboard_listener = keyboard.Listener(on_press=on_press, on_release=on_release)

    mouse_listener.start()
    keyboard_listener.start()

    emit({"type": "__ready__", "windowTitle": args.window_title, "timestamp": 0})

    def _stop(sig: int, frame: object) -> None:
        mouse_listener.stop()
        keyboard_listener.stop()

    signal.signal(signal.SIGTERM, _stop)
    signal.signal(signal.SIGINT,  _stop)

    mouse_listener.join()
    keyboard_listener.join()
    sys.exit(0)


if __name__ == "__main__":
    main()
