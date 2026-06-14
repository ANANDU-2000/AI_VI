"""LLM explain-only layer — never decides verdict."""

from __future__ import annotations

import json
import re
from typing import Any

import cv2
import numpy as np

from engines.with_ai.vision_prompt import build_explain_prompt
from models.detection_result import DetectionResult


def _encode_image(image: np.ndarray) -> str:
    import base64

    _, buffer = cv2.imencode(".jpg", image)
    return base64.b64encode(buffer).decode("utf-8")


def run_llm_explain(
    reference: np.ndarray,
    frame: np.ndarray,
    fusion_result: dict[str, Any],
    config: dict[str, Any],
) -> dict[str, Any]:
    """Generate advisory explanation after fusion verdict is fixed."""
    api_key = config.get("openai_api_key") or ""
    active = config.get("active_model", "openai")
    if not api_key and active == "openai":
        return {"available": False, "error_code": "OPENAI_KEY_MISSING", "message": "OpenAI API key not configured"}

    verdict = fusion_result.get("final_verdict", "PASS")
    confidence = fusion_result.get("final_confidence", 0.0)
    constituents = fusion_result.get("constituent_results", [])
    defect_type = ""
    for c in constituents:
        if c.get("defect_type"):
            defect_type = str(c["defect_type"])
            break

    prompt = build_explain_prompt(
        verdict=verdict,
        confidence=confidence,
        defect_type=defect_type or "unknown",
        product_category=config.get("product_category", "General"),
        constituent_summary=json.dumps(constituents),
    )

    try:
        if active == "gemini" and config.get("gemini_api_key"):
            return _explain_gemini(reference, frame, prompt, config)
        return _explain_openai(reference, frame, prompt, config)
    except Exception as exc:
        return {"available": False, "error_code": "LLM_EXPLAIN_FAILED", "message": str(exc)}


def _explain_openai(reference: np.ndarray, frame: np.ndarray, prompt: str, config: dict[str, Any]) -> dict[str, Any]:
    from openai import OpenAI

    client = OpenAI(api_key=config.get("openai_api_key"))
    ref_b64 = _encode_image(reference)
    frame_b64 = _encode_image(frame)
    response = client.chat.completions.create(
        model=config.get("openai_model_name", "gpt-4o"),
        messages=[
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{ref_b64}"}},
                    {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{frame_b64}"}},
                ],
            }
        ],
        max_tokens=800,
    )
    text = response.choices[0].message.content or "{}"
    return _parse_explain_response(text)


def _explain_gemini(reference: np.ndarray, frame: np.ndarray, prompt: str, config: dict[str, Any]) -> dict[str, Any]:
    import google.generativeai as genai

    genai.configure(api_key=config.get("gemini_api_key"))
    model_name = config.get("gemini_model_name", "gemini-1.5-flash")
    model = genai.GenerativeModel(model_name)
    response = model.generate_content([prompt, "Reference and inspection images provided separately."])
    text = response.text or "{}"
    return _parse_explain_response(text)


def _parse_explain_response(text: str) -> dict[str, Any]:
    match = re.search(r"\{.*\}", text, re.DOTALL)
    data = json.loads(match.group() if match else text)
    return {
        "available": True,
        "advisory_only": True,
        "explanation": data.get("explanation", ""),
        "issue_signs": data.get("issue_signs", []),
        "recommended_action": data.get("recommended_action", ""),
        "corrective_action": data.get("corrective_action", ""),
        "ticket_summary": data.get("ticket_summary", ""),
        "management_summary": data.get("management_summary", ""),
        "root_cause_hypothesis": data.get("root_cause_hypothesis", ""),
        "comparison_to_reference": data.get("comparison_to_reference", ""),
        "raw_response": text,
    }


def explain_to_detection_result(explain: dict[str, Any]) -> DetectionResult:
    return DetectionResult(
        algorithm_id="llm_explain",
        algorithm_name="LLM Advisory (Explain Only)",
        mode="with_ai",
        verdict="PASS",
        confidence=0.0,
        parameters=explain,
        error_message=explain.get("message") if not explain.get("available") else None,
    )
