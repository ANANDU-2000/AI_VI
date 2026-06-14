"""Unit tests for fusion confidence engine."""

from engines.fusion.confidence_engine import fuse_results
from models.detection_result import DetectionResult


def _result(algo_id: str, verdict: str, confidence: float, mode: str = "without_ai") -> DetectionResult:
    return DetectionResult(
        algorithm_id=algo_id,
        algorithm_name=algo_id,
        verdict=verdict,
        confidence=confidence,
        mode=mode,
        parameters={},
        bounding_boxes=[],
    )


def test_any_fail_strategy():
    results = [
        _result("rule_pipeline", "PASS", 0.9),
        _result("ssim", "FAIL", 0.8),
    ]
    fusion = fuse_results(results, {"fusion_strategy": "ANY_FAIL", "fusion_mode": "hybrid"})
    assert fusion["final_verdict"] == "FAIL"
    assert len(fusion["constituent_results"]) == 2


def test_llm_excluded_from_verdict():
    results = [
        _result("rule_pipeline", "PASS", 0.9),
        _result("openai_vision", "FAIL", 0.95, mode="with_ai"),
    ]
    fusion = fuse_results(results, {"fusion_strategy": "ANY_FAIL", "fusion_mode": "hybrid"})
    assert fusion["final_verdict"] == "PASS"


def test_rule_only_mode():
    results = [
        _result("rule_pipeline", "PASS", 0.9),
        _result("yolov8", "FAIL", 0.8, mode="with_ai"),
    ]
    fusion = fuse_results(results, {"fusion_strategy": "ANY_FAIL", "fusion_mode": "rule_only"})
    assert fusion["final_verdict"] == "PASS"
