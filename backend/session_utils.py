"""Session input type and category auto-detection."""

from __future__ import annotations

import cv2
import numpy as np


def detect_input_type_from_mime(mime: str | None, filename: str | None = None) -> str:
    if mime:
        if mime.startswith("video/"):
            return "video"
        if mime.startswith("image/"):
            return "image"
    if filename:
        low = filename.lower()
        if low.endswith((".mp4", ".avi", ".mov", ".mkv", ".webm")):
            return "video"
        if low.endswith((".jpg", ".jpeg", ".png", ".bmp", ".webp")):
            return "image"
    return "image"


def detect_category_heuristic(image: np.ndarray) -> str:
    """Lightweight heuristic — user can override."""
    h, w = image.shape[:2]
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    edges = cv2.Canny(gray, 50, 150)
    edge_ratio = float(np.count_nonzero(edges)) / max(h * w, 1)
    mean_val = float(np.mean(gray))
    if edge_ratio > 0.12:
        return "Electronic Parts"
    if mean_val > 180:
        return "Medical"
    if mean_val < 80:
        return "Nonferrous Metals"
    return "Automotive Parts"
