"""Difference map and heatmap generation for inspection UI."""

import cv2
import numpy as np

from models.detection_result import BoundingBox


def generate_diff_and_heatmap(reference: np.ndarray, frame: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    ref = cv2.resize(reference, (frame.shape[1], frame.shape[0]))
    gray_ref = cv2.cvtColor(ref, cv2.COLOR_BGR2GRAY)
    gray_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    diff = cv2.absdiff(gray_ref, gray_frame)
    diff_color = cv2.applyColorMap(diff, cv2.COLORMAP_BONE)
    heatmap = cv2.applyColorMap(diff, cv2.COLORMAP_JET)
    return diff_color, heatmap


def extract_diff_boxes(reference: np.ndarray, frame: np.ndarray, min_area: int = 50) -> list[BoundingBox]:
    """Find difference regions between reference and frame (reference-sized coords)."""
    if reference.shape[:2] != frame.shape[:2]:
        frame = cv2.resize(frame, (reference.shape[1], reference.shape[0]))
    gray_ref = cv2.cvtColor(reference, cv2.COLOR_BGR2GRAY)
    gray_frame = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    diff = cv2.absdiff(gray_ref, gray_frame)
    _, thresh = cv2.threshold(diff, 25, 255, cv2.THRESH_BINARY)
    kernel = cv2.getStructuringElement(cv2.MORPH_RECT, (3, 3))
    thresh = cv2.morphologyEx(thresh, cv2.MORPH_OPEN, kernel)
    contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    boxes: list[BoundingBox] = []
    for c in contours:
        area = cv2.contourArea(c)
        if area < min_area:
            continue
        x, y, w, h = cv2.boundingRect(c)
        boxes.append(BoundingBox(x=x, y=y, w=w, h=h, label="diff_region", color="red"))
    return boxes
