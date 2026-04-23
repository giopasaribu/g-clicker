"""Screen capture service using mss for low-latency, multi-monitor support."""
from __future__ import annotations
import mss
import numpy as np
from dataclasses import dataclass
from typing import Optional


@dataclass
class Region:
    x: int
    y: int
    w: int
    h: int


class ScreenCapture:
    def __init__(self) -> None:
        self._sct = mss.mss()

    def capture_region(self, region: Optional[Region] = None) -> np.ndarray:
        """Return a BGR numpy array of the specified region (or full primary monitor)."""
        if region:
            monitor = {"left": region.x, "top": region.y, "width": region.w, "height": region.h}
        else:
            monitor = self._sct.monitors[1]  # primary monitor

        screenshot = self._sct.grab(monitor)
        # mss returns BGRA; convert to BGR for OpenCV
        frame = np.array(screenshot)
        return frame[:, :, :3]

    def get_primary_size(self) -> tuple[int, int]:
        m = self._sct.monitors[1]
        return m["width"], m["height"]

    def close(self) -> None:
        self._sct.close()
