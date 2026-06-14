import base64
import os
from typing import Any

import cv2
import numpy as np

from models.detection_result import BoundingBox, DetectionResult


def _encode_image(image: np.ndarray) -> str:
    _, buffer = cv2.imencode(".jpg", image)
    return base64.b64encode(buffer).decode("utf-8")


def _prepare_blob(frame: np.ndarray) -> np.ndarray:
    resized = cv2.resize(frame, (224, 224))
    blob = resized.astype(np.float32) / 255.0
    blob = np.transpose(blob, (2, 0, 1))
    return np.expand_dims(blob, axis=0)


def _result_from_score(frame: np.ndarray, score: float, threshold: float, backend: str) -> DetectionResult:
    verdict = "FAIL" if score >= threshold else "PASS"
    color = "red" if verdict == "FAIL" else "green"
    boxes = [
        BoundingBox(x=0, y=0, w=frame.shape[1], h=frame.shape[0], label=f"score={score:.2f}", color=color)
    ]
    annotated = frame.copy()
    border = (0, 0, 255) if verdict == "FAIL" else (0, 255, 0)
    cv2.rectangle(annotated, (0, 0), (frame.shape[1], frame.shape[0]), border, 3)
    return DetectionResult(
        algorithm_id="deep_learning",
        algorithm_name=f"Local {backend} Model",
        mode="with_ai",
        verdict=verdict,
        confidence=score,
        bounding_boxes=boxes,
        annotated_image_b64=_encode_image(annotated),
        parameters={"anomaly_score": score, "threshold": threshold, "backend": backend},
    )


def _run_pytorch(model_path: str, frame: np.ndarray, threshold: float) -> DetectionResult:
    import torch

    model = torch.load(model_path, map_location="cpu", weights_only=False)
    if hasattr(model, "eval"):
        model.eval()
    blob = _prepare_blob(frame)
    tensor = torch.from_numpy(blob)
    with torch.no_grad():
        if callable(model):
            output = model(tensor)
        else:
            output = model(tensor)
        if hasattr(output, "numpy"):
            score = float(output.numpy().flatten()[0])
        else:
            score = float(np.array(output).flatten()[0])
    return _result_from_score(frame, score, threshold, "PyTorch")


def _run_onnx(model_path: str, frame: np.ndarray, threshold: float) -> DetectionResult:
    import onnxruntime as ort

    session = ort.InferenceSession(model_path, providers=["CPUExecutionProvider"])
    input_name = session.get_inputs()[0].name
    blob = _prepare_blob(frame)
    outputs = session.run(None, {input_name: blob})
    score = float(outputs[0].flatten()[0]) if outputs else 0.0
    return _result_from_score(frame, score, threshold, "ONNX")


def run_deep_learning(reference: np.ndarray, frame: np.ndarray, config: dict[str, Any]) -> DetectionResult:
    model_path = config.get("local_model_path", "")
    if not model_path or not os.path.exists(model_path):
        return DetectionResult(
            algorithm_id="deep_learning",
            algorithm_name="Local Model",
            mode="with_ai",
            verdict="ERROR",
            confidence=0.0,
            error_message="Model path not configured or file not found",
        )
    threshold = config.get("confidence_threshold", 0.5)
    try:
        if model_path.lower().endswith(".pt") or model_path.lower().endswith(".pth"):
            return _run_pytorch(model_path, frame, threshold)
        return _run_onnx(model_path, frame, threshold)
    except ImportError as exc:
        if model_path.lower().endswith((".pt", ".pth")):
            return DetectionResult(
                algorithm_id="deep_learning",
                algorithm_name="Local PyTorch Model",
                mode="with_ai",
                verdict="ERROR",
                confidence=0.0,
                error_message=f"PyTorch not installed: {exc}",
            )
        raise
    except Exception as exc:
        return DetectionResult(
            algorithm_id="deep_learning",
            algorithm_name="Local Model",
            mode="with_ai",
            verdict="ERROR",
            confidence=0.0,
            error_message=str(exc),
        )
