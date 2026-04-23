"""Text search using Windows Accessibility API (pywinauto) with image fallback."""
from __future__ import annotations
import re
from typing import Optional

try:
    from pywinauto import Desktop
    from pywinauto.findwindows import ElementNotFoundError
    _PYWINAUTO_OK = True
except ImportError:
    _PYWINAUTO_OK = False


def _text_matches(text: str, query: str, mode: str) -> bool:
    t, q = text.lower(), query.lower()
    if mode == 'exact':      return t == q
    if mode == 'startsWith': return t.startswith(q)
    return q in t  # 'contains' (default)


def find_text_element(
    window_title: Optional[str],
    window_process: Optional[str],
    query: str,
    match_mode: str = 'contains',
    search_region: Optional[dict] = None,
) -> Optional[dict]:
    """
    Find a UI element whose text matches `query` using pywinauto.
    Returns {'x': cx, 'y': cy, 'text': matched_text} or None.
    """
    if not _PYWINAUTO_OK:
        return None

    try:
        desktop = Desktop(backend='uia')
        windows = desktop.windows()

        target = None
        for w in windows:
            try:
                title = w.window_text()
                proc  = w.process_id()
            except Exception:
                continue
            if window_title  and window_title.lower()   in title.lower():
                target = w; break
            if window_process and window_process.lower() in str(proc).lower():
                target = w; break

        if target is None:
            return None

        for ctrl in target.descendants():
            try:
                text = ctrl.window_text()
            except Exception:
                continue
            if not text or not _text_matches(text, query, match_mode):
                continue

            try:
                rect = ctrl.rectangle()
                cx = (rect.left + rect.right)  // 2
                cy = (rect.top  + rect.bottom) // 2

                # Apply search region filter if provided
                if search_region:
                    r = search_region
                    if not (r['x'] <= cx <= r['x'] + r['w'] and r['y'] <= cy <= r['y'] + r['h']):
                        continue

                return {'x': cx, 'y': cy, 'text': text}
            except Exception:
                continue

    except Exception:
        pass

    return None
