"""Shared ONNX / model path helpers for AI runners."""

from __future__ import annotations

import json
import os
from typing import Any

import base64

import cv2
import numpy as np

from models.detection_result import BoundingBox, DetectionResult


def encode_image(image: np.ndarray) -> str:
    _, buffer = cv2.imencode(".jpg", image)
    return base64.b64encode(buffer).decode("utf-8")


def draw_boxes(image: np.ndarray, boxes: list[BoundingBox]) -> np.ndarray:
    annotated = image.copy()
    for box in boxes:
        color = (0, 255, 0) if box.color == "green" else (0, 0, 255)
        cv2.rectangle(annotated, (box.x, box.y), (box.x + box.w, box.y + box.h), color, 2)
        if box.label:
            cv2.putText(
                annotated,
                box.label,
                (box.x, max(box.y - 5, 10)),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.5,
                color,
                1,
            )
    return annotated


def error_result(algorithm_id: str, name: str, message: str, error_code: str | None = None) -> DetectionResult:
    params: dict[str, Any] = {}
    if error_code:
        params["error_code"] = error_code
    return DetectionResult(
        algorithm_id=algorithm_id,
        algorithm_name=name,
        mode="with_ai",
        verdict="ERROR",
        confidence=0.0,
        error_message=message,
        parameters=params,
    )


def resolve_model_path(algorithm_id: str, config: dict[str, Any]) -> str:
    raw_paths = config.get("model_paths", {})
    if isinstance(raw_paths, str):
        try:
            raw_paths = json.loads(raw_paths)
        except json.JSONDecodeError:
            raw_paths = {}
    if isinstance(raw_paths, dict):
        path = raw_paths.get(algorithm_id) or raw_paths.get("default")
        if path and os.path.exists(str(path)):
            return str(path)
    default = config.get("local_model_path", "")
    if default and os.path.exists(default):
        return default
    return ""


def nms_boxes(boxes: list[tuple[int, int, int, int, float, str]], iou_thresh: float = 0.45) -> list[tuple[int, int, int, int, float, str]]:
    if not boxes:
        return []
    arr = np.array([[b[0], b[1], b[2], b[3], b[4]] for b in boxes], dtype=np.float32)
    labels = [b[5] for b in boxes]
    x1, y1, x2, y2, scores = arr[:, 0], arr[:, 1], arr[:, 2], arr[:, 3], arr[:, 4]
    order = scores.argsort()[::-1]
    keep: list[int] = []
    while order.size > 0:
        i = int(order[0])
        keep.append(i)
        if order.size == 1:
            break
        xx1 = np.maximum(x1[i], x1[order[1:]])
        yy1 = np.maximum(y1[i], y1[order[1:]])
        xx2 = np.minimum(x2[i], x2[order[1:]])
        yy2 = np.minimum(y2[i], y2[order[1:]])
        w = np.maximum(0, xx2 - xx1)
        h = np.maximum(0, yy2 - yy1)
        inter = w * h
        area_i = (x2[i] - x1[i]) * (y2[i] - y1[i])
        area_o = (x2[order[1:]] - x1[order[1:]]) * (y2[order[1:]] - y1[order[1:]])
        iou = inter / (area_i + area_o - inter + 1e-6)
        order = order[1:][iou <= iou_thresh]
    return [(int(x1[i]), int(y1[i]), int(x2[i]), int(y2[i]), float(scores[i]), labels[i]) for i in keep]
