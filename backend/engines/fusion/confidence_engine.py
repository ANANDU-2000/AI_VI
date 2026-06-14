"""Fusion confidence engine — weighted multi-algorithm verdict."""

from __future__ import annotations

import json
from typing import Any

from models.detection_result import BoundingBox, DetectionResult

STRATEGY_MAP = {
    "ANY_FAIL": "combined_any_fail",
    "MAJORITY_VOTE": "combined_majority",
    "ALL_FAIL": "combined_all_fail",
    "WEIGHTED": "combined_weighted",
    "rule_only": "rule_only",
    "ai_only": "ai_only",
    "hybrid": "hybrid",
}

LLM_ALGO_IDS = frozenset({"openai_vision", "gemini_vision", "llm_reasoning", "llm_explain"})


def _is_llm(algo_id: str) -> bool:
    return algo_id in LLM_ALGO_IDS


def _is_rule(algo_id: str, mode: str) -> bool:
    if _is_llm(algo_id):
        return False
    return mode == "without_ai" or algo_id == "rule_pipeline"


def _is_ai(algo_id: str, mode: str) -> bool:
    if _is_llm(algo_id):
        return False
    return mode in ("with_ai", "combined") and not _is_rule(algo_id, mode)


def fuse_results(
    results: list[DetectionResult],
    config: dict[str, Any],
    mode: str | None = None,
) -> dict[str, Any]:
    """Fuse algorithm results into final verdict. LLM results excluded from verdict."""
    detect_results = [r for r in results if not _is_llm(r.algorithm_id)]
    if not detect_results:
        detect_results = results

    fusion_mode = mode or config.get("fusion_mode", "hybrid")
    strategy = config.get("fusion_strategy", "ANY_FAIL")
    weights: dict[str, float] = {}
    raw_weights = config.get("fusion_weights", "{}")
    if isinstance(raw_weights, str):
        try:
            weights = json.loads(raw_weights)
        except json.JSONDecodeError:
            weights = {}
    elif isinstance(raw_weights, dict):
        weights = raw_weights

    if fusion_mode == "rule_only":
        detect_results = [r for r in detect_results if _is_rule(r.algorithm_id, r.mode)]
    elif fusion_mode == "ai_only":
        detect_results = [r for r in detect_results if _is_ai(r.algorithm_id, r.mode)]

    if not detect_results:
        return {
            "final_verdict": "ERROR",
            "final_confidence": 0.0,
            "fusion_strategy": fusion_mode,
            "constituent_results": [],
            "bounding_boxes": [],
            "error_message": "No detection results to fuse",
        }

    fails = sum(1 for r in detect_results if r.verdict == "FAIL")
    errors = sum(1 for r in detect_results if r.verdict == "ERROR")

    if strategy == "MAJORITY_VOTE":
        verdict = "FAIL" if fails >= 2 else ("ERROR" if errors == len(detect_results) else "PASS")
    elif strategy == "ALL_FAIL":
        verdict = "FAIL" if fails == len(detect_results) and fails > 0 else ("ERROR" if errors == len(detect_results) else "PASS")
    elif strategy == "WEIGHTED":
        score = 0.0
        total_w = 0.0
        for r in detect_results:
            if r.verdict == "ERROR":
                continue
            w = float(weights.get(r.algorithm_id, weights.get(r.mode, 1.0)))
            sign = -1.0 if r.verdict == "FAIL" else 1.0
            score += sign * r.confidence * w
            total_w += w
        verdict = "FAIL" if total_w > 0 and score / total_w < 0 else "PASS"
    else:  # ANY_FAIL default
        verdict = "FAIL" if fails >= 1 else ("ERROR" if errors == len(detect_results) else "PASS")

    conf_parts: list[float] = []
    weighted_sum = 0.0
    weight_total = 0.0
    for r in detect_results:
        if r.verdict == "ERROR":
            continue
        w = float(weights.get(r.algorithm_id, weights.get(r.mode, 1.0)))
        weighted_sum += r.confidence * w
        weight_total += w
        conf_parts.append(r.confidence)
    final_confidence = weighted_sum / weight_total if weight_total > 0 else (
        sum(conf_parts) / len(conf_parts) if conf_parts else 0.0
    )

    boxes: list[BoundingBox] = []
    for r in detect_results:
        if r.verdict == "FAIL":
            boxes.extend(r.bounding_boxes)

    constituents = [
        {
            "algorithm_id": r.algorithm_id,
            "verdict": r.verdict,
            "confidence": r.confidence,
            "error_message": r.error_message,
            "error_code": r.parameters.get("error_code"),
            "defect_type": r.parameters.get("defect_type"),
            "runner": r.parameters.get("runner"),
        }
        for r in detect_results
    ]

    return {
        "final_verdict": verdict,
        "final_confidence": round(final_confidence, 4),
        "fusion_strategy": fusion_mode,
        "constituent_results": constituents,
        "bounding_boxes": boxes[:10],
        "fail_count": fails,
    }
