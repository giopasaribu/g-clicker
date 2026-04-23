"""Windows utility — enumerate open windows, find a window by title/process."""
from __future__ import annotations
import json
import sys
import win32gui
import win32process
import psutil
from typing import Optional


def get_open_windows() -> list[dict]:
    """Return all visible, non-trivial windows with their bounds."""
    windows: list[dict] = []

    def _cb(hwnd: int, _: None) -> None:
        if not win32gui.IsWindowVisible(hwnd):
            return
        title = win32gui.GetWindowText(hwnd)
        if not title:
            return
        try:
            _, pid = win32process.GetWindowThreadProcessId(hwnd)
            proc_name = psutil.Process(pid).name()
        except Exception:
            proc_name = "unknown"

        try:
            x1, y1, x2, y2 = win32gui.GetWindowRect(hwnd)
        except Exception:
            return
        w, h = x2 - x1, y2 - y1
        if w <= 0 or h <= 0:
            return

        windows.append({
            "hwnd": hwnd,
            "title": title,
            "process": proc_name,
            "x": x1,
            "y": y1,
            "w": w,
            "h": h,
        })

    win32gui.EnumWindows(_cb, None)
    # Sort by title for easier reading
    return sorted(windows, key=lambda w: w["title"].lower())


def find_window(title: Optional[str] = None, process: Optional[str] = None) -> Optional[dict]:
    """Find the best-matching window by title substring or process name."""
    for w in get_open_windows():
        title_match   = title   and title.lower()   in w["title"].lower()
        process_match = process and process.lower() in w["process"].lower()
        if title_match or process_match:
            return w
    return None


def focus_window(title: Optional[str] = None, process: Optional[str] = None) -> bool:
    """Bring a window to the foreground. Returns True if successful."""
    w = find_window(title, process)
    if not w:
        return False
    try:
        import win32con
        hwnd = w["hwnd"]
        if win32gui.IsIconic(hwnd):
            win32gui.ShowWindow(hwnd, win32con.SW_RESTORE)
        win32gui.SetForegroundWindow(hwnd)
        return True
    except Exception:
        return False


def get_window_bounds(title: Optional[str] = None, process: Optional[str] = None) -> Optional[dict]:
    """Return live bounds of a window (re-queries win32 for current position)."""
    w = find_window(title, process)
    if not w:
        return None
    try:
        x1, y1, x2, y2 = win32gui.GetWindowRect(w["hwnd"])
        return {"x": x1, "y": y1, "w": x2 - x1, "h": y2 - y1,
                "title": w["title"], "process": w["process"]}
    except Exception:
        return None


if __name__ == "__main__":
    # Called by Electron recorder:listWindows IPC — print JSON to stdout
    print(json.dumps(get_open_windows()))
    sys.exit(0)
