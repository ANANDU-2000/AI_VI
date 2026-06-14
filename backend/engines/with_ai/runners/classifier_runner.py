"""Classification runner — softmax logits, not scalar hack."""

from __future__ import annotations

from typing import Any

import cv2
import numpy as np

from engines.with_ai.runners.onnx_utils import draw_boxes, encode_image, error_result, resolve_model_path
from models.detection_result import BoundingBox, DetectionResult


def _softmax(x: np.ndarray) -> np.ndarray:
    e = np.exp(x - np.max(x))
    return e / (e.sum() + 1e-9)


def run_classifier(reference: np.ndarray, frame: np.ndarray, config: dict[str, Any]) -> DetectionResult:
    algorithm_id = config.get("model_variant", "deep_learning")
    names = {
        "resnet_classifier": "ResNet Classifier",
        "efficientnet": "EfficientNet",
        "autoencoder": "Autoencoder",
        "deep_learning": "Local Classifier",
    }
    name = names.get(algorithm_id, algorithm_id)
    model_path = resolve_model_path(algorithm_id, config)
    if not model_path:
        return error_result(algorithm_id, name, "Model path not configured", "MODEL_NOT_FOUND")
    threshold = float(config.get("confidence_threshold", 0.5))
    defect_class = int(config.get("defect_class_index", 1))
    try:
        if model_path.lower().endswith((".pt", ".pth")):
            import torch

            model = torch.load(model_path, map_location="cpu", weights_only=False)
            if hasattr(model, "eval"):
                model.eval()
            blob = cv2.resize(frame, (224, 224)).astype(np.float32) / 255.0
            blob = np.transpose(blob, (2, 0, 1))
            tensor = torch.from_numpy(np.expand_dims(blob, 0))
            with torch.no_grad():
                out = model(tensor)
                logits = out.numpy().flatten() if hasattr(out, "numpy") else np.array(out).flatten()
        else:
            import onnxruntime as ort

            session = ort.InferenceSession(model_path, providers=["CPUExecutionProvider"])
            inp = session.get_inputs()[0]
            ih = int(inp.shape[2] or 224)
            iw = int(inp.shape[3] or 224)
            blob = cv2.resize(frame, (iw, ih)).astype(np.float32) / 255.0
            blob = np.transpose(blob, (2, 0, 1))
            blob = np.expand_dims(blob, axis=0)
            logits = session.run(None, {inp.name: blob})[0].flatten()
        if logits.size == 1:
            score = float(logits[0])
            verdict = "FAIL" if score >= threshold else "PASS"
            confidence = score if verdict == "FAIL" else 1.0 - score
        else:
            probs = _softmax(logits)
            defect_prob = float(probs[defect_class]) if defect_class < len(probs) else float(np.max(probs[1:]))
            confidence = defect_prob
            verdict = "FAIL" if defect_prob >= threshold else "PASS"
        color = "red" if verdict == "FAIL" else "green"
        boxes = [BoundingBox(x=0, y=0, w=frame.shape[1], h=frame.shape[0], label=verdict, color=color)]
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
                "logits_size": int(logits.size),
                "defect_class_index": defect_class,
                "threshold": threshold,
                "model_path": model_path,
                "runner": "classifier",
            },
        )
    except ImportError as exc:
        return error_result(algorithm_id, name, f"Missing dependency: {exc}")
    except Exception as exc:
        return error_result(algorithm_id, name, str(exc))
