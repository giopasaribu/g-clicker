"""Vision module: multi-scale template matching + optional OCR."""
from __future__ import annotations
import cv2
import numpy as np
from dataclasses import dataclass
from typing import Optional
from capture import Region

try:
    import pytesseract as _pytesseract
    _TESSERACT_OK = True
except ImportError:
    _pytesseract = None  # type: ignore
    _TESSERACT_OK = False


@dataclass
class MatchResult:
    found: bool
    confidence: float
    x: int
    y: int
    w: int
    h: int
    scale: float = 1.0


class VisionEngine:
    def __init__(self, tesseract_cmd: Optional[str] = None) -> None:
        if tesseract_cmd and _TESSERACT_OK:
            _pytesseract.pytesseract.tesseract_cmd = tesseract_cmd  # type: ignore

    def find_template(
        self,
        frame: np.ndarray,
        template: np.ndarray,
        threshold: float = 0.8,
        scale_range: tuple[float, float] = (0.8, 1.2),
        scale_steps: int = 10,
        search_region: Optional[Region] = None,
    ) -> MatchResult:
        """Multi-scale template matching — handles resolution/size variations."""
        haystack = frame
        offset_x, offset_y = 0, 0

        if search_region:
            haystack = frame[
                search_region.y : search_region.y + search_region.h,
                search_region.x : search_region.x + search_region.w,
            ]
            offset_x, offset_y = search_region.x, search_region.y

        gray_haystack = cv2.cvtColor(haystack, cv2.COLOR_BGR2GRAY)
        gray_template  = cv2.cvtColor(template,  cv2.COLOR_BGR2GRAY)

        best: MatchResult = MatchResult(found=False, confidence=0, x=0, y=0, w=0, h=0)

        scales = np.linspace(scale_range[0], scale_range[1], scale_steps)
        th, tw = gray_template.shape[:2]

        for scale in scales:
            scaled_w = int(tw * scale)
            scaled_h = int(th * scale)

            if scaled_w < 1 or scaled_h < 1:
                continue
            if scaled_w > gray_haystack.shape[1] or scaled_h > gray_haystack.shape[0]:
                continue

            resized = cv2.resize(gray_template, (scaled_w, scaled_h))
            result  = cv2.matchTemplate(gray_haystack, resized, cv2.TM_CCOEFF_NORMED)
            _, max_val, _, max_loc = cv2.minMaxLoc(result)

            if max_val > best.confidence:
                best = MatchResult(
                    found=max_val >= threshold,
                    confidence=max_val,
                    x=max_loc[0] + offset_x,
                    y=max_loc[1] + offset_y,
                    w=scaled_w,
                    h=scaled_h,
                    scale=scale,
                )

        return best

    def find_text(
        self,
        frame: np.ndarray,
        target_text: str,
        search_region: Optional[Region] = None,
    ) -> MatchResult:
        """OCR-based text detection."""
        haystack = frame
        offset_x, offset_y = 0, 0

        if search_region:
            haystack = frame[
                search_region.y : search_region.y + search_region.h,
                search_region.x : search_region.x + search_region.w,
            ]
            offset_x, offset_y = search_region.x, search_region.y

        if not _TESSERACT_OK:
            return MatchResult(found=False, confidence=0, x=0, y=0, w=0, h=0)

        gray = cv2.cvtColor(haystack, cv2.COLOR_BGR2GRAY)
        data = _pytesseract.image_to_data(gray, output_type=_pytesseract.Output.DICT)  # type: ignore

        for i, word in enumerate(data["text"]):
            if target_text.lower() in word.lower() and int(data["conf"][i]) > 50:
                x = data["left"][i] + offset_x
                y = data["top"][i] + offset_y
                w = data["width"][i]
                h = data["height"][i]
                return MatchResult(found=True, confidence=data["conf"][i] / 100, x=x, y=y, w=w, h=h)

        return MatchResult(found=False, confidence=0, x=0, y=0, w=0, h=0)
