"""Ground-truth validation and confusion-matrix computation."""

from __future__ import annotations

import json
from datetime import datetime
from typing import Any

from sqlalchemy.orm import Session

from db_models import Detection, InspectionRun, Ticket, ValidationLabel, ValidationOutcome

MIN_SAMPLE_SIZE = 10

ROOT_CAUSES = ("assembly", "painting", "packaging", "machining", "labeling", "unknown")
VALID_TICKET_STATUSES = (
    "open",
    "under_review",
    "approved",
    "rejected",
    "resolved",
    "escalated",
    "reviewed",  # legacy
)


def human_label_from_status(status: str, action_taken: str | None = None) -> str | None:
    """Map review outcome to ground-truth label."""
    if status == "approved":
        return "defect"
    if status == "rejected":
        return "no_defect"
    if status == "resolved" and action_taken in ("pass_product", "PASS_THROUGH", "RECHECK"):
        return "no_defect"
    if status == "resolved" and action_taken in ("reject_product", "REMOVE_PRODUCT"):
        return "defect"
    return None


def algo_predicted_defect(verdict: str) -> bool:
    return verdict == "FAIL"


def compute_outcome_row(predicted_defect: bool, human_label: str) -> dict[str, int]:
    actual_defect = human_label == "defect"
    if predicted_defect and actual_defect:
        return {"tp": 1, "fp": 0, "tn": 0, "fn": 0}
    if predicted_defect and not actual_defect:
        return {"tp": 0, "fp": 1, "tn": 0, "fn": 0}
    if not predicted_defect and not actual_defect:
        return {"tp": 0, "fp": 0, "tn": 1, "fn": 0}
    return {"tp": 0, "fp": 0, "tn": 0, "fn": 1}


def upsert_validation_outcome(
    db: Session,
    inspection_run_id: int,
    algorithm_id: str,
    predicted_defect: bool,
    human_label: str,
) -> ValidationOutcome:
    row = compute_outcome_row(predicted_defect, human_label)
    existing = (
        db.query(ValidationOutcome)
        .filter(
            ValidationOutcome.inspection_run_id == inspection_run_id,
            ValidationOutcome.algorithm_id == algorithm_id,
        )
        .first()
    )
    if existing:
        existing.tp = row["tp"]
        existing.fp = row["fp"]
        existing.tn = row["tn"]
        existing.fn = row["fn"]
        return existing
    outcome = ValidationOutcome(
        inspection_run_id=inspection_run_id,
        algorithm_id=algorithm_id,
        tp=row["tp"],
        fp=row["fp"],
        tn=row["tn"],
        fn=row["fn"],
    )
    db.add(outcome)
    return outcome


def create_validation_label(
    db: Session,
    inspection_run: InspectionRun,
    label: str,
    reviewed_by: str,
    defect_type: str | None = None,
    root_cause: str | None = None,
    owner_team: str | None = None,
    review_status: str = "approved",
    department: str | None = None,
    shift: str | None = None,
) -> ValidationLabel:
    vl = ValidationLabel(
        inspection_run_id=inspection_run.id,
        label=label,
        defect_type=defect_type,
        root_cause=root_cause or "unknown",
        owner_team=owner_team,
        reviewed_by=reviewed_by,
        review_status=review_status,
        algorithm_verdict_at_review=inspection_run.final_verdict,
        final_verdict_at_review=inspection_run.final_verdict,
        department=department,
        shift=shift,
    )
    db.add(vl)
    db.flush()
    predicted = algo_predicted_defect(inspection_run.final_verdict or "PASS")
    upsert_validation_outcome(db, inspection_run.id, "fusion_final", predicted, label)
    for det in inspection_run.detections:
        upsert_validation_outcome(
            db,
            inspection_run.id,
            det.algorithm_id,
            algo_predicted_defect(det.verdict),
            label,
        )
    return vl


def aggregate_validation_metrics(db: Session, session_id: int | None = None) -> dict[str, Any]:
    query = db.query(ValidationOutcome)
    if session_id is not None:
        run_ids = [
            rid
            for (rid,) in db.query(InspectionRun.id).filter(InspectionRun.session_id == session_id).all()
        ]
        if not run_ids:
            return _empty_metrics()
        query = query.filter(ValidationOutcome.inspection_run_id.in_(run_ids))
    rows = query.all()
    tp = sum(r.tp for r in rows)
    fp = sum(r.fp for r in rows)
    tn = sum(r.tn for r in rows)
    fn = sum(r.fn for r in rows)
    n = tp + fp + tn + fn
    if n < MIN_SAMPLE_SIZE:
        return {
            "tp": tp,
            "fp": fp,
            "tn": tn,
            "fn": fn,
            "sample_size": n,
            "insufficient_data": True,
            "precision": None,
            "recall": None,
            "f1": None,
            "accuracy": None,
            "false_positive_rate": None,
            "false_negative_rate": None,
        }
    precision = tp / (tp + fp) if (tp + fp) > 0 else None
    recall = tp / (tp + fn) if (tp + fn) > 0 else None
    f1 = (
        (2 * precision * recall) / (precision + recall)
        if precision is not None and recall is not None and (precision + recall) > 0
        else None
    )
    accuracy = (tp + tn) / n if n > 0 else None
    fpr = fp / (fp + tn) if (fp + tn) > 0 else None
    fnr = fn / (fn + tp) if (fn + tp) > 0 else None
    return {
        "tp": tp,
        "fp": fp,
        "tn": tn,
        "fn": fn,
        "sample_size": n,
        "insufficient_data": False,
        "precision": precision,
        "recall": recall,
        "f1": f1,
        "accuracy": accuracy,
        "false_positive_rate": fpr,
        "false_negative_rate": fnr,
    }


def _empty_metrics() -> dict[str, Any]:
    return {
        "tp": 0,
        "fp": 0,
        "tn": 0,
        "fn": 0,
        "sample_size": 0,
        "insufficient_data": True,
        "precision": None,
        "recall": None,
        "f1": None,
        "accuracy": None,
        "false_positive_rate": None,
        "false_negative_rate": None,
    }


def inspection_run_to_dict(run: InspectionRun) -> dict[str, Any]:
    return {
        "id": run.id,
        "session_id": run.session_id,
        "product_id": run.product_id,
        "input_type": run.input_type,
        "detected_category": run.detected_category,
        "final_verdict": run.final_verdict,
        "final_confidence": run.final_confidence,
        "fusion_strategy": run.fusion_strategy,
        "constituent_results": json.loads(run.constituent_results or "[]"),
        "llm_explanation": json.loads(run.llm_explanation or "{}"),
        "raw_image_path": run.raw_image_path,
        "reference_image_path": run.reference_image_path,
        "diff_image_path": run.diff_image_path,
        "heatmap_path": run.heatmap_path,
        "created_at": run.created_at.isoformat(),
    }
