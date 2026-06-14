"""LLM post-detection reasoning layer."""

from typing import Any

import numpy as np

from models.detection_result import BoundingBox, DetectionResult


def run_llm_reasoning(reference: np.ndarray, frame: np.ndarray, config: dict[str, Any]) -> DetectionResult:
    active = config.get("active_model", "openai")
    if active == "gemini" and config.get("gemini_api_key"):
        from engines.with_ai.gemini_vision import run_gemini_vision

        result = run_gemini_vision(reference, frame, config)
    elif config.get("openai_api_key"):
        from engines.with_ai.openai_vision import run_openai_vision

        result = run_openai_vision(reference, frame, config)
    else:
        return DetectionResult(
            algorithm_id="llm_reasoning",
            algorithm_name="LLM Quality Reasoning",
            mode="with_ai",
            verdict="ERROR",
            confidence=0.0,
            error_message="Configure OpenAI or Gemini API key in Admin",
        )
    reasoning = result.parameters.get("reasoning") or result.parameters.get("raw_response", "")
    result.algorithm_id = "llm_reasoning"
    result.algorithm_name = "LLM Quality Reasoning"
    result.parameters["reasoning_layer"] = True
    result.parameters["reasoning"] = reasoning
    if not result.bounding_boxes:
        h, w = frame.shape[:2]
        color = "green" if result.verdict == "PASS" else "red"
        result.bounding_boxes = [
            BoundingBox(x=0, y=0, w=w, h=h, label=result.verdict, color=color)
        ]
    return result
