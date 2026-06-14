import base64
import json
import re
from typing import Any

import cv2
import numpy as np

from engines.with_ai.vision_prompt import build_vision_prompt
from models.detection_result import BoundingBox, DetectionResult


def _encode_image(image: np.ndarray) -> str:
    _, buffer = cv2.imencode(".jpg", image)
    return base64.b64encode(buffer).decode("utf-8")


def run_gemini_vision(reference: np.ndarray, frame: np.ndarray, config: dict[str, Any]) -> DetectionResult:
    api_key = config.get("gemini_api_key", "")
    if not api_key:
        return DetectionResult(
            algorithm_id="gemini_vision",
            algorithm_name="Google Gemini Vision",
            mode="with_ai",
            verdict="ERROR",
            confidence=0.0,
            error_message="Gemini API key not configured",
        )
    try:
        import google.generativeai as genai

        genai.configure(api_key=api_key)
        model_name = config.get("gemini_model_name", "gemini-1.5-flash")
        model = genai.GenerativeModel(model_name)
        prompt = build_vision_prompt(config.get("product_category", "General"))
        ref_part = {"mime_type": "image/jpeg", "data": base64.b64decode(_encode_image(reference))}
        frame_part = {"mime_type": "image/jpeg", "data": base64.b64decode(_encode_image(frame))}
        response = model.generate_content([prompt, ref_part, frame_part])
        text = response.text or "{}"
        match = re.search(r"\{.*\}", text, re.DOTALL)
        data = json.loads(match.group() if match else text)
        verdict = data.get("result") or data.get("verdict", "ERROR")
        confidence = float(data.get("confidence", 0.0))
        boxes: list[BoundingBox] = []
        for d in data.get("defects", []):
            color = "red" if verdict == "FAIL" else "green"
            boxes.append(
                BoundingBox(
                    x=int(d.get("x", 0)),
                    y=int(d.get("y", 0)),
                    w=int(d.get("w", 0)),
                    h=int(d.get("h", 0)),
                    label=d.get("label", ""),
                    color=color,
                )
            )
        if not boxes and verdict == "PASS":
            boxes = [
                BoundingBox(x=0, y=0, w=frame.shape[1], h=frame.shape[0], label="PASS", color="green")
            ]
        annotated = frame.copy()
        for box in boxes:
            color = (0, 255, 0) if box.color == "green" else (0, 0, 255)
            cv2.rectangle(annotated, (box.x, box.y), (box.x + box.w, box.y + box.h), color, 2)
        return DetectionResult(
            algorithm_id="gemini_vision",
            algorithm_name="Google Gemini Vision",
            mode="with_ai",
            verdict=verdict,
            confidence=confidence,
            bounding_boxes=boxes,
            annotated_image_b64=_encode_image(annotated),
            parameters={
                "reason": data.get("reasoning") or data.get("reason", ""),
                "defect_type": data.get("defect_type"),
                "severity": data.get("severity"),
                "defect_location": data.get("defect_location"),
                "raw_response": text,
            },
        )
    except Exception as exc:
        return DetectionResult(
            algorithm_id="gemini_vision",
            algorithm_name="Google Gemini Vision",
            mode="with_ai",
            verdict="ERROR",
            confidence=0.0,
            error_message=str(exc),
        )
