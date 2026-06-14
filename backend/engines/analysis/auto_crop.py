"""OpenCV product isolation from plain backgrounds."""

from __future__ import annotations

import cv2
import numpy as np


def auto_crop_product(image: np.ndarray) -> tuple[np.ndarray, tuple[int, int, int, int]]:
    """Isolate the largest foreground object. Returns (cropped_image, (x, y, w, h))."""
    if image is None or image.size == 0:
        return image, (0, 0, 0, 0)

    h_img, w_img = image.shape[:2]
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    blur = cv2.GaussianBlur(gray, (5, 5), 0)
    _, thresh = cv2.threshold(blur, 0, 255, cv2.THRESH_BINARY_INV + cv2.THRESH_OTSU)
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (15, 15))
    closed = cv2.morphologyEx(thresh, cv2.MORPH_CLOSE, kernel, iterations=2)
    contours, _ = cv2.findContours(closed, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not contours:
        return image, (0, 0, w_img, h_img)

    largest = max(contours, key=cv2.contourArea)
    x, y, w, h = cv2.boundingRect(largest)
    pad = 0.05
    px, py = int(w * pad), int(h * pad)
    x1 = max(0, x - px)
    y1 = max(0, y - py)
    x2 = min(w_img, x + w + px)
    y2 = min(h_img, y + h + py)
    return image[y1:y2, x1:x2], (x1, y1, x2 - x1, y2 - y1)


def apply_crop_box(image: np.ndarray, box: dict[str, int]) -> np.ndarray:
    """Apply a stored crop box, clamped to image bounds."""
    h_img, w_img = image.shape[:2]
    x = max(0, min(int(box.get("x", 0)), w_img - 1))
    y = max(0, min(int(box.get("y", 0)), h_img - 1))
    w = max(1, min(int(box.get("w", w_img)), w_img - x))
    h = max(1, min(int(box.get("h", h_img)), h_img - y))
    return image[y:y + h, x:x + w]


def crop_box_to_dict(box: tuple[int, int, int, int]) -> dict[str, int]:
    x, y, w, h = box
    return {"x": x, "y": y, "w": w, "h": h}
