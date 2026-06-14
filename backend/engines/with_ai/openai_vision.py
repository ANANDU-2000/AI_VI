import base64
import json
import re
from typing import Any

import cv2
import numpy as np

from engines.with_ai.vision_prompt import build_vision_diff_prompt
from models.detection_result import BoundingBox, DetectionResult


def _encode_image(image: np.ndarray) -> str:
    _, buffer = cv2.imencode(".jpg", image)
    return base64.b64encode(buffer).decode("utf-8")


def _parse_findings(data: dict, frame_shape: tuple[int, ...]) -> tuple[list[BoundingBox], list[dict]]:
    h, w = frame_shape[:2]
    boxes: list[BoundingBox] = []
    findings: list[dict] = []
    for f in data.get("findings", []):
        est = f.get("bbox_estimate") or {}
        x_pct = float(est.get("x_pct", est.get("x", 0)))
        y_pct = float(est.get("y_pct", est.get("y", 0)))
        w_pct = float(est.get("w_pct", est.get("w", 5)))
        h_pct = float(est.get("h_pct", est.get("h", 5)))
        if x_pct <= 1 and y_pct <= 1:
            x_pct, y_pct, w_pct, h_pct = x_pct * 100, y_pct * 100, w_pct * 100, h_pct * 100
        bx = int(x_pct / 100 * w)
        by = int(y_pct / 100 * h)
        bw = max(4, int(w_pct / 100 * w))
        bh = max(4, int(h_pct / 100 * h))
        label = str(f.get("type", "defect"))
        boxes.append(BoundingBox(x=bx, y=by, w=bw, h=bh, label=label, color="red"))
        findings.append(
            {
                "type": label,
                "severity": str(f.get("severity", "medium")),
                "description": str(f.get("description", "")),
                "location": str(f.get("location", "")),
                "bbox": {"x": bx, "y": by, "w": bw, "h": bh},
            }
        )
    return boxes, findings


def run_openai_vision(reference: np.ndarray, frame: np.ndarray, config: dict[str, Any]) -> DetectionResult:
    api_key = config.get("openai_api_key", "")
    if not api_key:
        return DetectionResult(
            algorithm_id="openai_vision",
            algorithm_name="OpenAI GPT-4o Vision",
            mode="with_ai",
            verdict="ERROR",
            confidence=0.0,
            error_message="OpenAI API key not configured",
        )
    try:
        from openai import OpenAI

        client = OpenAI(api_key=api_key)
        ref_b64 = _encode_image(reference)
        frame_b64 = _encode_image(frame)
        types_list = config.get("defect_types") or ["scratch", "crack", "dent"]
        prompt = build_vision_diff_prompt(
            str(config.get("product_category", "General")),
            ", ".join(types_list) if isinstance(types_list, list) else str(types_list),
        )
        response = client.chat.completions.create(
            model=config.get("openai_model_name", "gpt-4o"),
            messages=[
                {
                    "role": "system",
                    "content": "You are a quality inspection AI. Compare two product images and return ONLY JSON.",
                },
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": prompt},
                        {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{ref_b64}"}},
                        {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{frame_b64}"}},
                    ],
                }
            ],
            max_tokens=1200,
        )
        text = response.choices[0].message.content or "{}"
        match = re.search(r"\{.*\}", text, re.DOTALL)
        data = json.loads(match.group() if match else text)
        verdict = str(data.get("verdict", "PASS")).upper()
        if verdict not in ("PASS", "FAIL"):
            verdict = "FAIL" if data.get("findings") else "PASS"
        confidence = float(data.get("confidence", 0.0))
        if confidence > 1:
            confidence = confidence / 100.0
        boxes, llm_findings = _parse_findings(data, frame.shape)
        if not boxes and verdict == "FAIL":
            boxes = [BoundingBox(x=0, y=0, w=frame.shape[1], h=frame.shape[0], label="FAIL", color="red")]
        if not boxes and verdict == "PASS":
            boxes = [BoundingBox(x=0, y=0, w=frame.shape[1], h=frame.shape[0], label="PASS", color="green")]
        annotated = frame.copy()
        for box in boxes:
            color = (0, 255, 0) if box.color == "green" else (128, 0, 255)
            cv2.rectangle(annotated, (box.x, box.y), (box.x + box.w, box.y + box.h), color, 2)
        return DetectionResult(
            algorithm_id="openai_vision",
            algorithm_name="OpenAI GPT-4o Vision",
            mode="with_ai",
            verdict=verdict,
            confidence=min(1.0, max(0.0, confidence)),
            bounding_boxes=boxes,
            annotated_image_b64=_encode_image(annotated),
            parameters={
                "llm_findings": llm_findings,
                "shape_match": data.get("shape_match"),
                "color_match": data.get("color_match"),
                "surface_condition": data.get("surface_condition"),
                "defect_count": len(llm_findings),
                "raw_response": text,
            },
        )
    except Exception as exc:
        return DetectionResult(
            algorithm_id="openai_vision",
            algorithm_name="OpenAI GPT-4o Vision",
            mode="with_ai",
            verdict="ERROR",
            confidence=0.0,
            error_message=str(exc),
        )
