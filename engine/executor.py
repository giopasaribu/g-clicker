"""Mouse & Keyboard controller — pyautogui with window-relative playback."""
from __future__ import annotations
import argparse
import json
import sys
import time
from typing import Any, Optional

import pyautogui

pyautogui.FAILSAFE = False
pyautogui.PAUSE = 0.0


class InputExecutor:
    def execute_macro(self, steps: list[dict[str, Any]]) -> None:
        """Execute steps using absolute coordinates (legacy / fallback)."""
        for step in steps:
            self._execute_abs(step)

    def execute_window_macro(
        self,
        steps: list[dict[str, Any]],
        window_title: Optional[str] = None,
        window_process: Optional[str] = None,
        use_natural_timing: bool = False,
        pre_delay_ms: int = 0,
    ) -> None:
        """Execute steps with relative→absolute conversion against a live window."""
        from windows_util import get_window_bounds, focus_window

        # Verify window exists before focusing
        if not get_window_bounds(window_title, window_process):
            print(f"[executor] Window not found: title={window_title!r} process={window_process!r} — skipping", flush=True)
            return

        # Focus first so the window is restored to its normal position,
        # then re-query bounds to get accurate post-restore coordinates.
        focus_window(window_title, window_process)
        time.sleep(0.15)

        bounds = get_window_bounds(window_title, window_process)
        if not bounds:
            print(f"[executor] Window lost after focus — skipping", flush=True)
            return

        win_x, win_y, win_w, win_h = bounds["x"], bounds["y"], bounds["w"], bounds["h"]
        print(f"[executor] Window at ({win_x},{win_y}) {win_w}×{win_h}", flush=True)

        if pre_delay_ms > 0:
            time.sleep(pre_delay_ms / 1000.0)

        prev_ts: Optional[int] = None

        for step in steps:
            if use_natural_timing and prev_ts is not None:
                gap = (step.get("timestamp", 0) - prev_ts) / 1000.0
                if 0 < gap < 3.0:   # cap at 3 s to avoid long waits
                    time.sleep(gap)
            prev_ts = step.get("timestamp")

            self._execute_relative(step, win_x, win_y, win_w, win_h)

    # ── Private ────────────────────────────────────────────────────────────

    def _execute_relative(
        self,
        step: dict[str, Any],
        win_x: int, win_y: int, win_w: int, win_h: int,
    ) -> None:
        kind = step.get("type")

        # Resolve coordinates
        abs_x: Optional[int] = None
        abs_y: Optional[int] = None
        if "relX" in step and "relY" in step:
            abs_x = int(win_x + step["relX"] * win_w)
            abs_y = int(win_y + step["relY"] * win_h)

        if kind == "click":
            pyautogui.click(abs_x, abs_y)
        elif kind == "rightclick":
            pyautogui.rightClick(abs_x, abs_y)
        elif kind == "middleclick":
            pyautogui.middleClick(abs_x, abs_y)
        elif kind == "doubleclick":
            pyautogui.doubleClick(abs_x, abs_y)
        elif kind == "scroll":
            clicks = step.get("dy", 0)
            pyautogui.scroll(clicks, x=abs_x, y=abs_y)
        elif kind == "keydown":
            pyautogui.keyDown(step.get("key", ""))
        elif kind == "keyup":
            pyautogui.keyUp(step.get("key", ""))
        elif kind == "type":
            text = step.get("text", "")
            if text:
                pyautogui.typewrite(text, interval=0.03)
        elif kind == "wait":
            time.sleep(step.get("duration", 500) / 1000.0)

    def _execute_abs(self, step: dict[str, Any]) -> None:
        """Legacy absolute-coord execution."""
        kind = step.get("type")
        if kind == "click":
            pyautogui.click(step.get("x"), step.get("y"))
        elif kind == "rightclick":
            pyautogui.rightClick(step.get("x"), step.get("y"))
        elif kind == "doubleclick":
            pyautogui.doubleClick(step.get("x"), step.get("y"))
        elif kind == "move":
            pyautogui.moveTo(step.get("x"), step.get("y"), duration=step.get("duration", 0.1))
        elif kind == "keydown":
            pyautogui.keyDown(step.get("key", ""))
        elif kind == "keyup":
            pyautogui.keyUp(step.get("key", ""))
        elif kind == "type":
            pyautogui.typewrite(step.get("text", ""), interval=0.03)
        elif kind == "wait":
            time.sleep(step.get("duration", 500) / 1000.0)


# ── CLI entry for test-run (called by Electron recorder:testRun IPC) ──────────

def _cli() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--test-run",        action="store_true")
    parser.add_argument("--steps",           default="[]")
    parser.add_argument("--window-title",    default="")
    parser.add_argument("--window-process",  default="")
    parser.add_argument("--natural-timing",  action="store_true")
    parser.add_argument("--delay",           type=int, default=0)
    args = parser.parse_args()

    if not args.test_run:
        print("[executor] No mode specified", flush=True)
        sys.exit(1)

    try:
        steps = json.loads(args.steps)
    except json.JSONDecodeError:
        print("[executor] Invalid steps JSON", flush=True)
        sys.exit(1)

    executor = InputExecutor()
    executor.execute_window_macro(
        steps,
        window_title=args.window_title or None,
        window_process=args.window_process or None,
        use_natural_timing=args.natural_timing,
        pre_delay_ms=args.delay,
    )
    print("[executor] Test run complete", flush=True)


if __name__ == "__main__":
    _cli()
