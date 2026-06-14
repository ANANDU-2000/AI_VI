"""Combined mode fusion strategies."""

from typing import Any

import numpy as np

from engines.without_ai.algorithm_registry import run_algorithm
from models.detection_result import BoundingBox, DetectionResult
from models.session import AlgorithmInfo

FUSION_STRATEGIES = {
    "combined_majority": {
        "name": "Combined — Majority Vote",
        "description": "FAIL if 2 out of 3 modes say FAIL",
        "strategy": "MAJORITY_VOTE",
        "modes": ["without_ai", "with_ai"],
    },
    "combined_any_fail": {
        "name": "Combined — Any Fail (Strict)",
        "description": "FAIL if any selected mode says FAIL",
        "strategy": "ANY_FAIL",
        "modes": ["without_ai", "with_ai"],
    },
    "combined_all_fail": {
        "name": "Combined — All Fail (Lenient)",
        "description": "FAIL only if all modes agree FAIL",
        "strategy": "ALL_FAIL",
        "modes": ["without_ai", "with_ai"],
    },
    "combined_weighted": {
        "name": "Combined — Weighted Fusion",
        "description": "Weighted average of mode confidences decides verdict",
        "strategy": "WEIGHTED",
        "modes": ["without_ai", "with_ai"],
    },
}


def list_combined_algorithms(config: dict[str, Any] | None = None) -> list[AlgorithmInfo]:
    config = config or {}
    return [
        AlgorithmInfo(
            id=algo_id,
            name=meta["name"],
            mode="combined",
            description=meta["description"],
            enabled=True,
            available=True,
            detection_type="fusion",
            best_for=["multi_mode_inspection"],
            detects=["aggregated_verdict"],
            requires_reference=True,
            default_params={"strategy": meta["strategy"]},
        )
        for algo_id, meta in FUSION_STRATEGIES.items()
    ]


def _pick_representatives(config: dict[str, Any]) -> list[str]:
    defaults = str(config.get("default_algorithms", "rule_pipeline")).split(",")
    selected = [a.strip() for a in defaults if a.strip()]
    without = [a for a in selected if a in _without_ai_ids()]
    with_ai = [a for a in selected if a in _ai_ids()]
    if not without:
        without = ["rule_pipeline"]
    if not with_ai:
        with_ai = ["openai_vision"] if config.get("openai_api_key") else []
    reps: list[str] = []
    if without:
        reps.append(without[0])
    if with_ai:
        reps.append(with_ai[0])
    if len(reps) < 3 and len(without) > 1:
        reps.append(without[1])
    return reps[:3]


def _without_ai_ids() -> set[str]:
    from engines.without_ai.algorithm_registry import ALGORITHM_REGISTRY

    return set(ALGORITHM_REGISTRY.keys())


def _ai_ids() -> set[str]:
    from engines.with_ai.algorithm_registry import AI_REGISTRY

    return set(AI_REGISTRY.keys())


def run_combined_algorithm(
    algorithm_id: str,
    reference: np.ndarray,
    frame: np.ndarray,
    config: dict[str, Any],
) -> DetectionResult | None:
    meta = FUSION_STRATEGIES.get(algorithm_id)
    if not meta:
        return None
    reps = _pick_representatives(config)
    results: list[DetectionResult] = []
    for rep_id in reps:
        if rep_id.startswith("combined_"):
            continue
        try:
            results.append(run_algorithm(rep_id, reference, frame, config))
        except Exception as exc:
            results.append(
                DetectionResult(
                    algorithm_id=rep_id,
                    algorithm_name=rep_id,
                    verdict="ERROR",
                    confidence=0.0,
                    error_message=str(exc),
                )
            )
    if not results:
        return DetectionResult(
            algorithm_id=algorithm_id,
            algorithm_name=meta["name"],
            mode="without_ai",
            verdict="ERROR",
            confidence=0.0,
            error_message="No algorithms to fuse",
        )
    fails = sum(1 for r in results if r.verdict == "FAIL")
    strategy = meta["strategy"]
    if strategy == "MAJORITY_VOTE":
        verdict = "FAIL" if fails >= 2 else "PASS"
    elif strategy == "ANY_FAIL":
        verdict = "FAIL" if fails >= 1 else "PASS"
    elif strategy == "ALL_FAIL":
        verdict = "FAIL" if fails == len(results) else "PASS"
    else:
        weights = config.get("fusion_weights", {"without_ai": 0.4, "with_ai": 0.6})
        score = 0.0
        total_w = 0.0
        for r in results:
            w = float(weights.get(r.mode, 0.5))
            score += r.confidence * w * (-1 if r.verdict == "FAIL" else 1)
            total_w += w
        verdict = "FAIL" if score / max(total_w, 0.01) < 0 else "PASS"
    conf = sum(r.confidence for r in results) / len(results)
    boxes: list[BoundingBox] = []
    for r in results:
        if r.verdict == "FAIL":
            boxes.extend(r.bounding_boxes)
    if not boxes and verdict == "PASS":
        boxes = [BoundingBox(x=0, y=0, w=reference.shape[1], h=reference.shape[0], label="FUSED PASS", color="green")]
    annotated = results[0].annotated_image_b64 if results else ""
    return DetectionResult(
        algorithm_id=algorithm_id,
        algorithm_name=meta["name"],
        mode="without_ai",
        verdict=verdict,
        confidence=conf,
        bounding_boxes=boxes[:5],
        annotated_image_b64=annotated,
        parameters={
            "strategy": strategy,
            "constituent_results": [
                {"algorithm_id": r.algorithm_id, "verdict": r.verdict, "confidence": r.confidence}
                for r in results
            ],
            "fail_count": fails,
        },
    )
