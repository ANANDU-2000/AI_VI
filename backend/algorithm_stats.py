"""Algorithm performance stats from validation outcomes (ground truth)."""

from typing import Any

from sqlalchemy.orm import Session

from db_models import Detection, ValidationOutcome
from validation_service import MIN_SAMPLE_SIZE

MIN_ALGO_SAMPLE = MIN_SAMPLE_SIZE


def _algo_display_name(algo_id: str) -> str:
    try:
        from engines.without_ai.algorithm_registry import ALGORITHM_REGISTRY

        if algo_id in ALGORITHM_REGISTRY:
            return ALGORITHM_REGISTRY[algo_id]["name"]
    except Exception:
        pass
    try:
        from engines.with_ai.algorithm_registry import AI_REGISTRY

        if algo_id in AI_REGISTRY:
            return AI_REGISTRY[algo_id]["name"]
    except Exception:
        pass
    try:
        from engines.combined.fusion import FUSION_STRATEGIES

        if algo_id in FUSION_STRATEGIES:
            return FUSION_STRATEGIES[algo_id]["name"]
    except Exception:
        pass
    return algo_id


def _latency_stats(db: Session, algo_id: str, limit: int = 100) -> dict[str, Any]:
    detections = (
        db.query(Detection)
        .filter(Detection.algorithm_id == algo_id)
        .order_by(Detection.id.desc())
        .limit(limit)
        .all()
    )
    total = len(detections)
    failed = sum(1 for d in detections if d.verdict == "FAIL")
    errors = sum(1 for d in detections if d.verdict == "ERROR")
    ms_list: list[int] = []
    for d in detections:
        try:
            import json

            params = json.loads(d.parameters or "{}")
            if "processing_time_ms" in params:
                ms_list.append(int(params["processing_time_ms"]))
        except Exception:
            pass
    avg_ms = sum(ms_list) / len(ms_list) if ms_list else None
    return {
        "total": total,
        "failed": failed,
        "errors": errors,
        "avg_ms": round(avg_ms, 1) if avg_ms is not None else None,
        "fail_rate": round(failed / total, 3) if total else None,
    }


def compute_algorithm_stats(db: Session, limit: int = 100) -> dict[str, dict[str, Any]]:
    """Per-algorithm metrics from ValidationOutcome (same source as dashboard)."""
    rows = db.query(ValidationOutcome).all()
    by_algo: dict[str, dict[str, int]] = {}
    for row in rows:
        algo = row.algorithm_id
        if algo not in by_algo:
            by_algo[algo] = {"tp": 0, "fp": 0, "tn": 0, "fn": 0}
        by_algo[algo]["tp"] += row.tp
        by_algo[algo]["fp"] += row.fp
        by_algo[algo]["tn"] += row.tn
        by_algo[algo]["fn"] += row.fn

    result: dict[str, dict[str, Any]] = {}
    all_algos = set(by_algo.keys())
    recent = db.query(Detection.algorithm_id).distinct().all()
    for (algo_id,) in recent:
        all_algos.add(algo_id)

    for algo_id in all_algos:
        counts = by_algo.get(algo_id, {"tp": 0, "fp": 0, "tn": 0, "fn": 0})
        tp, fp, tn, fn = counts["tp"], counts["fp"], counts["tn"], counts["fn"]
        n = tp + fp + tn + fn
        latency = _latency_stats(db, algo_id, limit)
        insufficient = n < MIN_ALGO_SAMPLE
        precision = tp / (tp + fp) if (tp + fp) > 0 and not insufficient else None
        recall = tp / (tp + fn) if (tp + fn) > 0 and not insufficient else None
        f1 = (
            (2 * precision * recall) / (precision + recall)
            if precision is not None and recall is not None and (precision + recall) > 0
            else None
        )
        fpr = fp / (fp + tn) if (fp + tn) > 0 and not insufficient else None
        result[algo_id] = {
            **latency,
            "tp": tp,
            "fp": fp,
            "tn": tn,
            "fn": fn,
            "sample_size": n,
            "reviewed_count": n,
            "insufficient_data": insufficient,
            "precision": round(precision, 3) if precision is not None else None,
            "recall": round(recall, 3) if recall is not None else None,
            "f1": round(f1, 3) if f1 is not None else None,
            "false_positive_rate": round(fpr, 3) if fpr is not None else None,
            "true_positives": tp,
            "false_positives": fp,
        }
    return result


def generate_suggestions(db: Session, config: dict[str, Any]) -> list[dict[str, Any]]:
    stats = compute_algorithm_stats(db)
    suggestions: list[dict[str, Any]] = []
    threshold_map = {
        "canny_edge": ("high_threshold", 150, 180),
        "ssim": ("ssim_threshold", 0.85, 0.90),
        "color_hist": ("color_threshold", 0.9, 0.93),
        "histogram_anomaly": ("deviation_threshold", 0.9, 0.93),
        "pixel_diff": ("diff_threshold", 30, 40),
    }
    for algo_id, st in stats.items():
        if st.get("insufficient_data") or st.get("reviewed_count", 0) < MIN_ALGO_SAMPLE:
            continue
        name = _algo_display_name(algo_id)
        fpr = st.get("false_positive_rate")
        fail_rate = st.get("fail_rate")
        reviewed = st.get("reviewed_count", 0)
        if fpr is not None and fpr >= 0.2:
            param_hint = threshold_map.get(algo_id)
            if param_hint:
                param_name, current_default, suggested = param_hint
                current = config.get(param_name, current_default)
                suggestions.append(
                    {
                        "algorithm_id": algo_id,
                        "type": "high_false_positive",
                        "message": (
                            f"{name} FPR {int(fpr * 100)}% over {reviewed} validated outcomes. "
                            f"Suggested: raise {param_name} from {current} → {suggested}."
                        ),
                        "suggested_param": param_name,
                        "current_value": current,
                        "suggested_value": suggested,
                    }
                )
            else:
                suggestions.append(
                    {
                        "algorithm_id": algo_id,
                        "type": "high_false_positive",
                        "message": f"{name} FPR {int(fpr * 100)}% over {reviewed} validated outcomes.",
                    }
                )
        if fail_rate is not None and fail_rate < 0.05 and st.get("true_positives", 0) == 0 and st.get("failed", 0) > 0:
            suggestions.append(
                {
                    "algorithm_id": algo_id,
                    "type": "high_false_negative",
                    "message": f"{name} may miss defects (fail rate {fail_rate:.0%}). Lower threshold or add complementary algorithm.",
                }
            )
    return suggestions
