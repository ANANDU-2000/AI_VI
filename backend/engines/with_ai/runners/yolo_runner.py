"""Dedicated YOLO ONNX runner — real bounding boxes with NMS."""

from __future__ import annotations

from typing import Any

import cv2
import numpy as np

from engines.with_ai.runners.onnx_utils import (
    draw_boxes,
    encode_image,
    error_result,
    nms_boxes,
    resolve_model_path,
)
from models.detection_result import BoundingBox, DetectionResult


def _parse_yolo_output(output: np.ndarray, frame_shape: tuple[int, ...], conf_thresh: float) -> list[tuple[int, int, int, int, float, str]]:
    h, w = frame_shape[:2]
    preds = output
    if preds.ndim == 3:
        preds = preds[0]
    if preds.shape[0] < preds.shape[1]:
        preds = preds.T
    raw: list[tuple[int, int, int, int, float, str]] = []
    for row in preds:
        if row.shape[0] < 5:
            continue
        cx, cy, bw, bh = row[0:4]
        if row.shape[0] == 5:
            conf = float(row[4])
            cls_id = 0
        else:
            scores = row[4:]
            cls_id = int(np.argmax(scores))
            conf = float(scores[cls_id])
        if conf < conf_thresh:
            continue
        if max(cx, cy, bw, bh) <= 1.5:
            cx, cy, bw, bh = cx * w, cy * h, bw * w, bh * h
        x1 = int(max(0, cx - bw / 2))
        y1 = int(max(0, cy - bh / 2))
        x2 = int(min(w, cx + bw / 2))
        y2 = int(min(h, cy + bh / 2))
        if x2 <= x1 or y2 <= y1:
            continue
        raw.append((x1, y1, x2, y2, conf, f"cls{cls_id}"))
    return nms_boxes(raw)


def run_yolo(reference: np.ndarray, frame: np.ndarray, config: dict[str, Any]) -> DetectionResult:
    algorithm_id = config.get("model_variant", "yolov8")
    name = f"YOLO ({algorithm_id})"
    model_path = resolve_model_path(algorithm_id, config)
    if not model_path:
        return error_result(
            algorithm_id,
            name,
            "ONNX model not found — configure local_model_path or model_paths in Admin",
            "MODEL_NOT_FOUND",
        )
    conf_thresh = float(config.get("confidence_threshold", 0.5))
    try:
        import onnxruntime as ort

        session = ort.InferenceSession(model_path, providers=["CPUExecutionProvider"])
        input_meta = session.get_inputs()[0]
        input_name = input_meta.name
        ih, iw = 640, 640
        if len(input_meta.shape) == 4:
            ih = int(input_meta.shape[2] or 640)
            iw = int(input_meta.shape[3] or 640)
        blob = cv2.resize(frame, (iw, ih))
        blob = blob.astype(np.float32) / 255.0
        blob = np.transpose(blob, (2, 0, 1))
        blob = np.expand_dims(blob, axis=0)
        outputs = session.run(None, {input_name: blob})
        detections = _parse_yolo_output(outputs[0], frame.shape, conf_thresh)
        boxes: list[BoundingBox] = []
        for x1, y1, x2, y2, conf, label in detections:
            boxes.append(
                BoundingBox(x=x1, y=y1, w=x2 - x1, h=y2 - y1, label=f"{label} {conf:.2f}", color="red")
            )
        verdict = "FAIL" if boxes else "PASS"
        confidence = max((d[4] for d in detections), default=1.0 - conf_thresh if verdict == "PASS" else 0.0)
        if verdict == "PASS":
            confidence = max(0.5, 1.0 - conf_thresh)
            boxes = [BoundingBox(x=0, y=0, w=frame.shape[1], h=frame.shape[0], label="PASS", color="green")]
        annotated = draw_boxes(frame, boxes)
        return DetectionResult(
            algorithm_id=algorithm_id,
            algorithm_name=name,
            mode="with_ai",
            verdict=verdict,
            confidence=min(float(confidence), 1.0),
            bounding_boxes=boxes,
            annotated_image_b64=encode_image(annotated),
            parameters={
                "model_path": model_path,
                "detection_count": len(detections),
                "confidence_threshold": conf_thresh,
                "runner": "yolo_onnx",
            },
        )
    except Exception as exc:
        return error_result(algorithm_id, name, str(exc))
