"""PatchCore-style anomaly runner with spatial heatmap output."""

from __future__ import annotations

from typing import Any

import cv2
import numpy as np

from engines.with_ai.runners.onnx_utils import draw_boxes, encode_image, error_result, resolve_model_path
from models.detection_result import BoundingBox, DetectionResult


def _spatial_anomaly_map(reference: np.ndarray, frame: np.ndarray, feature_map: np.ndarray | None = None) -> tuple[np.ndarray, float, tuple[int, int, int, int] | None]:
    ref_gray = cv2.cvtColor(reference, cv2.COLOR_BGR2GRAY)
    frame_gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    ref_r = cv2.resize(ref_gray, (frame_gray.shape[1], frame_gray.shape[0]))
    diff = cv2.absdiff(ref_r, frame_gray).astype(np.float32)
    if feature_map is not None:
        fm = cv2.resize(feature_map.astype(np.float32), (diff.shape[1], diff.shape[0]))
        diff = 0.5 * diff + 0.5 * fm
    score_map = cv2.GaussianBlur(diff, (15, 15), 0)
    score = float(np.max(score_map) / 255.0)
    heat = cv2.applyColorMap(score_map.astype(np.uint8), cv2.COLORMAP_JET)
    _, thresh = cv2.threshold(score_map.astype(np.uint8), int(0.35 * 255), 255, cv2.THRESH_BINARY)
    contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    bbox = None
    if contours:
        c = max(contours, key=cv2.contourArea)
        if cv2.contourArea(c) > 50:
            x, y, w, h = cv2.boundingRect(c)
            bbox = (x, y, w, h)
    return heat, score, bbox


def run_patchcore(reference: np.ndarray, frame: np.ndarray, config: dict[str, Any]) -> DetectionResult:
    algorithm_id = config.get("model_variant", "patchcore")
    name = "PatchCore Anomaly"
    model_path = resolve_model_path(algorithm_id, config)
    threshold = float(config.get("score_threshold", config.get("confidence_threshold", 0.5)))
    feature_map = None
    if model_path:
        try:
            import onnxruntime as ort

            session = ort.InferenceSession(model_path, providers=["CPUExecutionProvider"])
            inp = session.get_inputs()[0]
            ih = int(inp.shape[2] or 224)
            iw = int(inp.shape[3] or 224)
            blob = cv2.resize(frame, (iw, ih)).astype(np.float32) / 255.0
            blob = np.transpose(blob, (2, 0, 1))
            blob = np.expand_dims(blob, axis=0)
            out = session.run(None, {inp.name: blob})[0]
            if out.ndim >= 3:
                feature_map = np.max(np.abs(out[0]), axis=0)
        except Exception:
            feature_map = None
    heat, score, bbox = _spatial_anomaly_map(reference, frame, feature_map)
    verdict = "FAIL" if score >= threshold else "PASS"
    boxes: list[BoundingBox] = []
    if bbox and verdict == "FAIL":
        x, y, w, h = bbox
        boxes.append(BoundingBox(x=x, y=y, w=w, h=h, label=f"anomaly {score:.2f}", color="red"))
    elif verdict == "PASS":
        boxes.append(BoundingBox(x=0, y=0, w=frame.shape[1], h=frame.shape[0], label="PASS", color="green"))
    overlay = frame.copy()
    if bbox and verdict == "FAIL":
        x, y, w, h = bbox
        cv2.rectangle(overlay, (x, y), (x + w, y + h), (0, 0, 255), 2)
    annotated = draw_boxes(overlay, boxes)
    return DetectionResult(
        algorithm_id=algorithm_id,
        algorithm_name=name,
        mode="with_ai",
        verdict=verdict,
        confidence=min(score, 1.0),
        bounding_boxes=boxes,
        annotated_image_b64=encode_image(annotated),
        parameters={
            "anomaly_score": score,
            "threshold": threshold,
            "model_path": model_path or None,
            "runner": "patchcore_spatial",
            "heatmap_b64": encode_image(heat),
        },
    )
