"""U-Net segmentation runner — mask diff vs reference region."""

from __future__ import annotations

from typing import Any

import cv2
import numpy as np

from engines.with_ai.runners.onnx_utils import draw_boxes, encode_image, error_result, resolve_model_path
from models.detection_result import BoundingBox, DetectionResult


def run_unet(reference: np.ndarray, frame: np.ndarray, config: dict[str, Any]) -> DetectionResult:
    algorithm_id = "unet_segmentation"
    name = "U-Net Segmentation"
    model_path = resolve_model_path(algorithm_id, config)
    if not model_path:
        return error_result(algorithm_id, name, "Segmentation ONNX not configured", "MODEL_NOT_FOUND")
    threshold = float(config.get("confidence_threshold", 0.5))
    try:
        import onnxruntime as ort

        session = ort.InferenceSession(model_path, providers=["CPUExecutionProvider"])
        inp = session.get_inputs()[0]
        ih = int(inp.shape[2] or 256)
        iw = int(inp.shape[3] or 256)
        blob = cv2.resize(frame, (iw, ih)).astype(np.float32) / 255.0
        blob = np.transpose(blob, (2, 0, 1))
        blob = np.expand_dims(blob, axis=0)
        out = session.run(None, {inp.name: blob})[0]
        mask = out[0]
        if mask.ndim == 3:
            mask = mask[0] if mask.shape[0] == 1 else np.argmax(mask, axis=0)
        mask = cv2.resize(mask.astype(np.float32), (frame.shape[1], frame.shape[0]))
        mask_bin = (mask >= threshold).astype(np.uint8) * 255
        contours, _ = cv2.findContours(mask_bin, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        boxes: list[BoundingBox] = []
        defect_area = 0
        for c in contours:
            area = cv2.contourArea(c)
            if area < 50:
                continue
            x, y, w, h = cv2.boundingRect(c)
            defect_area += int(area)
            boxes.append(BoundingBox(x=x, y=y, w=w, h=h, label="defect", color="red"))
        verdict = "FAIL" if boxes else "PASS"
        confidence = min(defect_area / max(frame.shape[0] * frame.shape[1], 1), 1.0) if verdict == "FAIL" else 0.9
        if verdict == "PASS":
            boxes = [BoundingBox(x=0, y=0, w=frame.shape[1], h=frame.shape[0], label="PASS", color="green")]
        heat = cv2.applyColorMap(mask_bin, cv2.COLORMAP_JET)
        annotated = draw_boxes(frame, boxes)
        return DetectionResult(
            algorithm_id=algorithm_id,
            algorithm_name=name,
            mode="with_ai",
            verdict=verdict,
            confidence=float(confidence),
            bounding_boxes=boxes,
            annotated_image_b64=encode_image(annotated),
            parameters={
                "defect_area_px": defect_area,
                "model_path": model_path,
                "runner": "unet_onnx",
                "heatmap_b64": encode_image(heat),
            },
        )
    except Exception as exc:
        return error_result(algorithm_id, name, str(exc))
