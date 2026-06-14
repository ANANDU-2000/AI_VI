import base64
import json
import os
import uuid
from datetime import datetime
from typing import Any

import cv2
import numpy as np
from sqlalchemy.orm import Session

from config.settings import get_settings
from audit_service import log_audit
from db_models import Detection, InspectionRun, InspectionSession, ProductCategory, Setting, Ticket, User
from engines.analysis.auto_crop import apply_crop_box, auto_crop_product, crop_box_to_dict
from engines.analysis.diff_heatmap import extract_diff_boxes, generate_diff_and_heatmap
from engines.fusion.confidence_engine import fuse_results, LLM_ALGO_IDS
from engines.without_ai.rule_based import _align_orb, align_with_template_gate
from engines.with_ai.llm_explain import run_llm_explain
from engines.without_ai.algorithm_registry import RULE_ALGORITHMS, run_algorithm
from session_utils import detect_category_heuristic
from validation_service import aggregate_validation_metrics, create_validation_label, human_label_from_status
from models.detection_result import BoundingBox, DetectionResult
from models.metrics import AlgorithmMetrics, SessionMetrics

settings = get_settings()


PRODUCT_CATEGORIES = [
    {
        "name": "Automotive Parts",
        "description": "Materia parts, Resin parts, Fabric",
        "defect_types": ["Scratch", "Burr/Chip", "Crack", "Dirt", "Dent"],
    },
    {
        "name": "Electronic Parts",
        "description": "PCB, Electronic parts, Electrical component, Panel",
        "defect_types": ["Scratch", "Crack", "Burr/Chip"],
    },
    {
        "name": "Building Materials",
        "description": "Wood board, Sash, Metal fitting, Tile",
        "defect_types": ["Scratch", "Surface Pattern", "Crack", "Dirt", "Dent"],
    },
    {
        "name": "Nonferrous Metals",
        "description": "Wire/Cable, Aluminium, Stainless, Steel",
        "defect_types": ["Scratch", "Crack", "Dirt", "Dent"],
    },
    {
        "name": "Raw Materials",
        "description": "Chemical fiber, Rubber, Glass, Paper/Pulp",
        "defect_types": ["Scratch", "Crack", "Dirt", "Dent"],
    },
    {
        "name": "Food",
        "description": "Processed Food, Beverage",
        "defect_types": ["Foreign Object", "Wrong Print", "Leak"],
    },
    {
        "name": "Medical",
        "description": "Medicine",
        "defect_types": ["Foreign Object", "Wrong Print", "Crack"],
    },
    {
        "name": "Others",
        "description": "Materia parts, Resin parts",
        "defect_types": ["Defect Classification", "Shape Check"],
    },
]


def seed_database(db: Session) -> None:
    expected_names = {c["name"] for c in PRODUCT_CATEGORIES}
    existing = db.query(ProductCategory).all()
    existing_names = {c.name for c in existing}
    if existing_names != expected_names:
        db.query(Ticket).delete()
        db.query(Detection).delete()
        db.query(InspectionSession).delete()
        db.query(ProductCategory).delete()
        db.flush()
        for cat_data in PRODUCT_CATEGORIES:
            db.add(
                ProductCategory(
                    name=cat_data["name"],
                    description=cat_data["description"],
                    defect_types=json.dumps(cat_data["defect_types"]),
                )
            )
    defaults = {
        "ssim_threshold": str(settings.default_ssim_threshold),
        "color_threshold": str(settings.default_color_threshold),
        "min_defect_area": str(settings.default_min_defect_area),
        "confidence_threshold": str(settings.default_confidence_threshold),
        "default_algorithms": "rule_pipeline",
        "algorithm_overrides": "{}",
        "category_algorithm_assignments": "{}",
        "fusion_strategy": "ANY_FAIL",
        "openai_api_key": settings.openai_api_key,
        "gemini_api_key": settings.gemini_api_key,
        "active_model": settings.active_model,
        "openai_model_name": settings.openai_model_name,
        "gemini_model_name": settings.gemini_model_name,
        "local_model_path": settings.local_model_path,
    }
    for key, value in defaults.items():
        if not db.query(Setting).filter(Setting.key == key).first():
            db.add(Setting(key=key, value=value))
    if db.query(User).count() == 0:
        db.add(User(username="admin", display_name="Administrator", role="admin"))
        db.add(User(username="operator", display_name="Line Operator", role="operator"))
        db.add(User(username="viewer", display_name="Quality Viewer", role="viewer"))
    db.commit()


def get_settings_dict(db: Session) -> dict[str, Any]:
    rows = db.query(Setting).all()
    result: dict[str, Any] = {}
    for row in rows:
        key = row.key
        val = row.value
        if key in ("ssim_threshold", "color_threshold", "confidence_threshold"):
            result[key] = float(val)
        elif key == "min_defect_area":
            result[key] = int(val)
        else:
            result[key] = val
    if not result.get("openai_api_key") and settings.openai_api_key:
        result["openai_api_key"] = settings.openai_api_key
    if not result.get("gemini_api_key") and settings.gemini_api_key:
        result["gemini_api_key"] = settings.gemini_api_key
    if not result.get("openai_model_name"):
        result["openai_model_name"] = settings.openai_model_name
    if not result.get("gemini_model_name"):
        result["gemini_model_name"] = settings.gemini_model_name
    if not result.get("active_model"):
        result["active_model"] = settings.active_model
    return result


def update_setting(db: Session, key: str, value: str) -> None:
    row = db.query(Setting).filter(Setting.key == key).first()
    if row:
        row.value = value
    else:
        db.add(Setting(key=key, value=value))
    db.commit()


def session_upload_dir(session_id: int) -> str:
    path = os.path.join(settings.uploads_dir, str(session_id))
    os.makedirs(path, exist_ok=True)
    return path


def decode_image_b64(data: str) -> np.ndarray:
    if "," in data:
        data = data.split(",", 1)[1]
    raw = base64.b64decode(data)
    arr = np.frombuffer(raw, dtype=np.uint8)
    image = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if image is None:
        raise ValueError("Invalid image data")
    return image


def save_image(image: np.ndarray, directory: str, prefix: str) -> str:
    filename = f"{prefix}_{uuid.uuid4().hex[:8]}.jpg"
    path = os.path.join(directory, filename)
    cv2.imwrite(path, image)
    return path


def get_selected_algorithms(session: InspectionSession) -> list[str]:
    if not session.selected_algorithms:
        return ["rule_pipeline"]
    return [a.strip() for a in session.selected_algorithms.split(",") if a.strip()]


def _enrich_result_params(result: DetectionResult) -> None:
    red = [b for b in result.bounding_boxes if b.color == "red"]
    result.parameters["box_count"] = len(result.bounding_boxes)
    if result.parameters.get("defect_count") is None:
        result.parameters["defect_count"] = len(red)


def _box_iou(a: BoundingBox, b: BoundingBox) -> float:
    x1 = max(a.x, b.x)
    y1 = max(a.y, b.y)
    x2 = min(a.x + a.w, b.x + b.w)
    y2 = min(a.y + a.h, b.y + b.h)
    inter_w = max(0, x2 - x1)
    inter_h = max(0, y2 - y1)
    inter = inter_w * inter_h
    if inter <= 0:
        return 0.0
    union = a.w * a.h + b.w * b.h - inter
    return inter / union if union > 0 else 0.0


def _merge_extra_boxes(existing: list[BoundingBox], extra: list[BoundingBox], cap: int = 20) -> list[BoundingBox]:
    merged = list(existing)
    for box in extra:
        if any(_box_iou(box, e) >= 0.5 for e in merged):
            continue
        merged.append(box)
        if len(merged) >= cap:
            break
    return merged


def _red_boxes(boxes: list[BoundingBox]) -> list[BoundingBox]:
    return [b for b in boxes if b.color == "red" and b.w < 9000 and b.h < 9000]


def _dedupe_boxes_list(boxes: list[BoundingBox]) -> list[BoundingBox]:
    merged: list[BoundingBox] = []
    for box in boxes:
        if not any(_box_iou(box, e) >= 0.5 for e in merged):
            merged.append(box)
    return merged


def _llm_extra_count(rule_boxes: list[BoundingBox], llm_boxes: list[BoundingBox]) -> int:
    return sum(1 for lb in llm_boxes if not any(_box_iou(lb, rb) >= 0.5 for rb in rule_boxes))


def _is_rule_result(result: DetectionResult) -> bool:
    if result.algorithm_id in ("rule_pipeline", "canny_edge", "ssim", "template_match", "contour_analysis", "pixel_diff", "blob_detect"):
        return True
    mode = result.parameters.get("detection_mode") or result.parameters.get("mode") or result.mode
    return mode == "without_ai" or result.mode == "without_ai"


def _is_llm_vision_result(result: DetectionResult) -> bool:
    return result.algorithm_id in ("openai_vision", "gemini_vision", "claude_vision", "llm_reasoning")


def _build_comparison_summary(
    algo_results: list[DetectionResult],
    fusion_boxes: list[BoundingBox],
    diff_boxes: list[BoundingBox],
) -> dict[str, Any]:
    rule_boxes: list[BoundingBox] = []
    llm_boxes: list[BoundingBox] = []
    cv_boxes: list[BoundingBox] = []
    for result in algo_results:
        if result.verdict != "FAIL":
            continue
        reds = _red_boxes(result.bounding_boxes)
        if _is_llm_vision_result(result):
            llm_boxes.extend(reds)
        elif _is_rule_result(result):
            rule_boxes.extend(reds)
        else:
            cv_boxes.extend(reds)

    rule_deduped = _dedupe_boxes_list(rule_boxes)
    llm_deduped = _dedupe_boxes_list(llm_boxes)
    cv_deduped = _dedupe_boxes_list(cv_boxes)
    all_red = _dedupe_boxes_list(rule_boxes + llm_boxes + cv_boxes + _red_boxes(fusion_boxes))
    labels = list(dict.fromkeys(b.label for b in all_red if b.label))[:20]

    return {
        "rule_region_count": len(rule_deduped),
        "llm_region_count": len(llm_deduped),
        "cv_region_count": len(cv_deduped),
        "merged_unique_count": len(all_red),
        "llm_extra_count": _llm_extra_count(rule_deduped, llm_deduped),
        "diff_region_count": len(diff_boxes),
        "shape_labels": labels,
    }


def _prepare_inspection_frame(
    session: InspectionSession,
    frame: np.ndarray,
    upload_dir: str,
    save_images: bool,
) -> tuple[np.ndarray, dict[str, int], str | None]:
    """Crop frame for inspection. Image mode re-crops; camera/video reuse session crop box."""
    input_mode = session.input_mode or "image"
    cropped_path: str | None = None

    if input_mode == "image":
        cropped, box = auto_crop_product(frame)
    elif session.reference_crop_box:
        box_dict = json.loads(session.reference_crop_box)
        cropped = apply_crop_box(frame, box_dict)
        box = (box_dict["x"], box_dict["y"], box_dict["w"], box_dict["h"])
    else:
        cropped, box = auto_crop_product(frame)

    box_dict = crop_box_to_dict(box)
    if save_images:
        cropped_path = save_image(cropped, upload_dir, "cropped")
    return cropped, box_dict, cropped_path


def run_inspection(
    db: Session,
    session: InspectionSession,
    frame: np.ndarray,
    save_images: bool = True,
    input_type: str | None = None,
) -> dict[str, Any]:
    reference = cv2.imread(session.cropped_reference_path or session.reference_image_path)
    if reference is None:
        raise ValueError("Reference image not found")
    config = dict(get_settings_dict(db))
    category = None
    if session.category_id:
        category = db.query(ProductCategory).filter(ProductCategory.id == session.category_id).first()
    if category:
        config["product_category"] = category.name
        config["defect_types"] = json.loads(category.defect_types or "[]")
    elif session.detected_category:
        config["product_category"] = session.detected_category
    else:
        detected = detect_category_heuristic(frame)
        session.detected_category = detected
        config["product_category"] = detected

    if session.golden_profile_json:
        try:
            config["golden_profile"] = json.loads(session.golden_profile_json)
        except json.JSONDecodeError:
            config["golden_profile"] = None
    if session.tolerance_config_json:
        try:
            tolerances = json.loads(session.tolerance_config_json)
            config.update(tolerances)
        except json.JSONDecodeError:
            tolerances = {}
    else:
        tolerances = {}

    import time as _time

    inspect_start = _time.perf_counter()
    upload_dir = session_upload_dir(session.id)
    cropped_frame, crop_box, cropped_image_path = _prepare_inspection_frame(session, frame, upload_dir, save_images)
    raw_path = save_image(frame, upload_dir, "raw") if save_images else None

    aligned_frame, alignment_info = align_with_template_gate(reference, cropped_frame, config)
    if aligned_frame is None:
        aligned_frame, _ = _align_orb(reference, cropped_frame)
        alignment_info = alignment_info or {"alignment_ok": False, "match_score": 0.0}
    aligned_image_path = None
    if save_images and aligned_frame is not None:
        aligned_image_path = save_image(aligned_frame, upload_dir, "aligned")

    diff_path = heatmap_path = None
    diff_boxes: list[BoundingBox] = []
    compare_frame = aligned_frame if aligned_frame is not None else cropped_frame
    diff_boxes = extract_diff_boxes(reference, compare_frame, min_area=int(config.get("min_defect_area", 50) // 2 or 50))
    if save_images:
        diff_img, heat_img = generate_diff_and_heatmap(reference, compare_frame)
        diff_path = save_image(diff_img, upload_dir, "diff")
        heatmap_path = save_image(heat_img, upload_dir, "heat")

    algos = [a for a in get_selected_algorithms(session) if a != "llm_explain"]
    run_count = db.query(InspectionRun).filter(InspectionRun.session_id == session.id).count()
    product_id = f"#{str(run_count + 1).zfill(4)}"

    algo_results: list[DetectionResult] = []
    for algo_id in algos:
        compare_input = compare_frame if compare_frame is not None else cropped_frame
        result = run_algorithm(algo_id, reference, compare_input, config)
        if not config.get("openai_api_key") and algo_id == "openai_vision":
            result.parameters["error_code"] = "OPENAI_KEY_MISSING"
        defect_type = _extract_defect_type(result)
        result.parameters["defect_type"] = defect_type
        result.parameters["product_id"] = product_id
        if result.algorithm_id == "canny_edge" and result.parameters.get("noisy_edge_diff"):
            result.parameters["noisy_edge_diff"] = True
        _enrich_result_params(result)
        algo_results.append(result)

    for result in algo_results:
        heat_b64 = result.parameters.get("heatmap_b64")
        if heat_b64 and save_images:
            heat_bytes = base64.b64decode(heat_b64)
            arr = np.frombuffer(heat_bytes, dtype=np.uint8)
            heat_img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
            if heat_img is not None:
                heatmap_path = save_image(heat_img, upload_dir, "heat_algo")
                break

    fusion = fuse_results(algo_results, config)
    existing_fusion_boxes = [
        b if isinstance(b, BoundingBox) else BoundingBox(**b)
        for b in fusion.get("bounding_boxes", [])
    ]
    fusion["bounding_boxes"] = _merge_extra_boxes(existing_fusion_boxes, diff_boxes)
    fusion["diff_region_count"] = len(diff_boxes)
    comparison_summary = _build_comparison_summary(algo_results, fusion["bounding_boxes"], diff_boxes)
    fusion["comparison_summary"] = comparison_summary

    from engines.analysis.profile_compare import build_run_metrics, merge_region_findings

    profile = config.get("golden_profile")
    product_area = float((profile or {}).get("shape", {}).get("pixel_area") or reference.shape[0] * reference.shape[1])
    process_ms = int((_time.perf_counter() - inspect_start) * 1000)
    region_findings = merge_region_findings(algo_results, product_area)
    run_metrics = build_run_metrics(
        reference, compare_frame, profile, tolerances, algo_results, fusion, alignment_info, process_ms
    )
    fusion["region_findings"] = region_findings
    fusion["run_metrics"] = run_metrics
    fusion["alignment"] = alignment_info

    llm_explain = {}
    want_explain = any(a in get_selected_algorithms(session) for a in LLM_ALGO_IDS | {"llm_explain"})
    if want_explain:
        llm_explain = run_llm_explain(reference, cropped_frame, fusion, config)

    inspection_run = InspectionRun(
        session_id=session.id,
        product_id=product_id,
        input_type=input_type or session.input_mode or "image",
        detected_category=session.detected_category,
        final_verdict=fusion["final_verdict"],
        final_confidence=fusion["final_confidence"],
        fusion_strategy=fusion.get("fusion_strategy", config.get("fusion_strategy", "hybrid")),
        constituent_results=json.dumps(fusion.get("constituent_results", [])),
        llm_explanation=json.dumps(llm_explain),
        raw_image_path=raw_path,
        aligned_image_path=aligned_image_path,
        reference_image_path=session.reference_image_path,
        diff_image_path=diff_path,
        heatmap_path=heatmap_path,
    )
    db.add(inspection_run)
    db.flush()

    stored_results: list[DetectionResult] = []
    primary_detection_id = None
    for result in algo_results:
        defect_type = _extract_defect_type(result)
        result.parameters["defect_type"] = defect_type
        result.parameters["product_id"] = product_id
        result.parameters["inspection_run_id"] = inspection_run.id
        annotated_path = None
        if save_images and result.annotated_image_b64:
            annotated_bytes = base64.b64decode(result.annotated_image_b64)
            arr = np.frombuffer(annotated_bytes, dtype=np.uint8)
            annotated = cv2.imdecode(arr, cv2.IMREAD_COLOR)
            if annotated is not None:
                annotated_path = save_image(annotated, upload_dir, f"ann_{result.algorithm_id}")
        detection = Detection(
            session_id=session.id,
            inspection_run_id=inspection_run.id,
            algorithm_id=result.algorithm_id,
            verdict=result.verdict,
            confidence=result.confidence,
            parameters=json.dumps(result.parameters),
            raw_image_path=raw_path,
            annotated_image_path=annotated_path,
            bounding_boxes=json.dumps([b.model_dump() for b in result.bounding_boxes]),
            error_message=result.error_message,
        )
        db.add(detection)
        db.flush()
        if primary_detection_id is None:
            primary_detection_id = detection.id
        stored_results.append(result)

    fusion_detection = Detection(
        session_id=session.id,
        inspection_run_id=inspection_run.id,
        algorithm_id="fusion_final",
        verdict=fusion["final_verdict"],
        confidence=fusion["final_confidence"],
        parameters=json.dumps(
            {
                "product_id": product_id,
                "constituent_results": fusion.get("constituent_results", []),
                "fusion_strategy": fusion.get("fusion_strategy"),
                "llm_advisory": llm_explain,
                "aligned_image_path": aligned_image_path,
                "diff_region_count": fusion.get("diff_region_count", 0),
                "comparison_summary": fusion.get("comparison_summary", {}),
                "run_metrics": fusion.get("run_metrics", {}),
                "region_findings": fusion.get("region_findings", []),
                "alignment": fusion.get("alignment", {}),
            }
        ),
        raw_image_path=raw_path,
        annotated_image_path=None,
        bounding_boxes=json.dumps([b.model_dump() if hasattr(b, "model_dump") else b for b in fusion.get("bounding_boxes", [])]),
        error_message=fusion.get("error_message"),
    )
    db.add(fusion_detection)
    db.flush()
    primary_detection_id = fusion_detection.id

    if fusion["final_verdict"] == "FAIL":
        severity = "HIGH" if fusion["final_confidence"] >= 0.85 else "MEDIUM"
        defect_type = "Other"
        for c in fusion.get("constituent_results", []):
            if c.get("defect_type"):
                defect_type = str(c["defect_type"]).replace("_", " ").title()
                break
        trail = [{"action": "Ticket raised (Fusion FAIL)", "actor": "System", "timestamp": datetime.utcnow().isoformat()}]
        db.add(
            Ticket(
                detection_id=primary_detection_id,
                inspection_run_id=inspection_run.id,
                status="open",
                severity=severity,
                defect_type=defect_type,
                audit_trail=json.dumps(trail),
            )
        )

    log_audit(db, "inspection_run", "system", "inspection_run", inspection_run.id, {"verdict": fusion["final_verdict"]})
    db.commit()
    return {
        "inspection_run_id": inspection_run.id,
        "results": stored_results,
        "fusion": fusion,
        "llm_explanation": llm_explain,
        "crop_box": crop_box,
        "cropped_image_path": cropped_image_path,
        "aligned_image_path": aligned_image_path,
        "alignment": alignment_info,
    }


def compute_metrics(db: Session, session_id: int) -> SessionMetrics:
    runs = db.query(InspectionRun).filter(InspectionRun.session_id == session_id).all()
    detections = db.query(Detection).filter(Detection.session_id == session_id).all()
    tickets = (
        db.query(Ticket)
        .join(Detection, Ticket.detection_id == Detection.id)
        .filter(Detection.session_id == session_id)
        .all()
    )
    fusion_dets = [d for d in detections if d.algorithm_id == "fusion_final"]
    total = len(runs) if runs else len({d.parameters for d in fusion_dets})
    passed = sum(1 for r in runs if r.final_verdict == "PASS") if runs else sum(1 for d in fusion_dets if d.verdict == "PASS")
    failed = sum(1 for r in runs if r.final_verdict == "FAIL") if runs else sum(1 for d in fusion_dets if d.verdict == "FAIL")
    errors = sum(1 for r in runs if r.final_verdict == "ERROR") if runs else sum(1 for d in fusion_dets if d.verdict == "ERROR")

    val = aggregate_validation_metrics(db, session_id)
    precision = val.get("precision")
    recall = val.get("recall")
    f1 = val.get("f1")
    accuracy = val.get("accuracy")

    confidences = [r.final_confidence for r in runs] if runs else [d.confidence for d in fusion_dets]
    avg_confidence = sum(confidences) / len(confidences) if confidences else None
    proc_times: list[float] = []
    for d in detections:
        params = json.loads(d.parameters or "{}")
        ms = params.get("processing_time_ms")
        if ms is not None:
            proc_times.append(float(ms))
    avg_processing_ms = sum(proc_times) / len(proc_times) if proc_times else None

    open_tickets = sum(1 for t in tickets if t.status in ("open", "under_review", "escalated"))
    pending_review = open_tickets
    reviewed_sample = val.get("sample_size", 0)

    per_algo: dict[str, AlgorithmMetrics] = {}
    for d in detections:
        if d.algorithm_id not in per_algo:
            per_algo[d.algorithm_id] = AlgorithmMetrics(algorithm_id=d.algorithm_id)
        m = per_algo[d.algorithm_id]
        m.total += 1
        if d.verdict == "PASS":
            m.passed += 1
        elif d.verdict == "FAIL":
            m.failed += 1
        else:
            m.errors += 1

    return SessionMetrics(
        session_id=session_id,
        total=total or len(detections),
        passed=passed,
        failed=failed,
        errors=errors,
        ticket_count=len(tickets),
        pending_review=pending_review,
        precision=precision,
        recall=recall,
        f1=f1,
        accuracy=accuracy,
        assured_precision=precision,
        assured_recall=recall,
        false_positive_rate=val.get("false_positive_rate"),
        false_negative_rate=val.get("false_negative_rate"),
        avg_confidence=avg_confidence,
        avg_processing_ms=avg_processing_ms,
        reviewed_sample_size=reviewed_sample,
        tickets_to_review=open_tickets,
        insufficient_data=val.get("insufficient_data", True),
        per_algorithm=list(per_algo.values()),
    )


def detection_to_dict(detection: Detection) -> dict[str, Any]:
    params = json.loads(detection.parameters or "{}")
    return {
        "id": detection.id,
        "session_id": detection.session_id,
        "algorithm_id": detection.algorithm_id,
        "verdict": detection.verdict,
        "confidence": detection.confidence,
        "parameters": params,
        "product_id": params.get("product_id"),
        "inspection_run_id": detection.inspection_run_id,
        "raw_image_path": detection.raw_image_path,
        "annotated_image_path": detection.annotated_image_path,
        "bounding_boxes": json.loads(detection.bounding_boxes or "[]"),
        "error_message": detection.error_message,
        "created_at": detection.created_at.isoformat(),
    }


def _extract_defect_type(result: DetectionResult) -> str:
    if result.parameters.get("defect_type"):
        return str(result.parameters["defect_type"])
    reasons = result.parameters.get("reasons", [])
    if isinstance(reasons, list) and reasons:
        return "scratch"
    if "color" in str(result.parameters).lower():
        return "discoloration"
    if result.algorithm_id in ("canny_contour", "canny_edge", "template_match"):
        return "scratch"
    return "other"


def _infer_severity_and_defect(result: DetectionResult) -> tuple[str, str]:
    defect_count = int(result.parameters.get("defect_count", 0) or 0)
    if result.confidence >= 0.9 and defect_count > 1:
        severity = "HIGH"
    elif result.confidence >= 0.7:
        severity = "MEDIUM"
    else:
        severity = "LOW"
    raw = result.parameters.get("defect_type", "")
    if raw:
        defect_type = str(raw).replace("_", " ").title()
    else:
        defect_type = "Other"
    return severity, defect_type


def _detection_mode(algorithm_id: str) -> str:
    if algorithm_id.startswith("combined_"):
        return "combined"
    if algorithm_id in RULE_ALGORITHMS:
        return "without_ai"
    return "with_ai"


def _build_defect_params(detection: Detection, params: dict, boxes: list) -> dict[str, Any]:
    area = 0
    location = "N/A"
    if boxes:
        b = boxes[0]
        area = int(b.get("w", 0) * b.get("h", 0))
        location = f"x:{b.get('x', 0)}, y:{b.get('y', 0)}"
    defect_count = int(params.get("defect_count", 0) or 0)
    if defect_count and not area:
        area = defect_count * 100
    return {
        "defect_area_px": area,
        "defect_location": location,
        "severity_score": round(1.0 - detection.confidence, 3),
        "tolerance_exceeded": detection.verdict == "FAIL",
        "dimension_error_mm": None,
    }


def append_audit_entry(ticket: Ticket, action: str, actor: str, notes: str | None = None) -> None:
    trail = json.loads(ticket.audit_trail or "[]")
    trail.append(
        {
            "action": action,
            "actor": actor,
            "timestamp": datetime.utcnow().isoformat(),
            "notes": notes,
        }
    )
    ticket.audit_trail = json.dumps(trail)


def ticket_to_dict(
    ticket: Ticket,
    detection: Detection | None = None,
    session: InspectionSession | None = None,
    category: ProductCategory | None = None,
    run: InspectionRun | None = None,
) -> dict[str, Any]:
    params = json.loads(detection.parameters or "{}") if detection else {}
    boxes = json.loads(detection.bounding_boxes or "[]") if detection else []
    algo_id = detection.algorithm_id if detection else None
    algo_name = RULE_ALGORITHMS.get(algo_id, {}).get("name", algo_id) if algo_id else None
    return {
        "id": ticket.id,
        "ticket_id": f"TKT-{ticket.id:04d}",
        "detection_id": ticket.detection_id,
        "status": ticket.status,
        "severity": getattr(ticket, "severity", "MEDIUM") or "MEDIUM",
        "defect_type": getattr(ticket, "defect_type", "Other") or "Other",
        "inspector_notes": ticket.inspector_notes,
        "action_taken": getattr(ticket, "action_taken", None),
        "reviewed_by": getattr(ticket, "reviewed_by", None),
        "created_at": ticket.created_at.isoformat(),
        "reviewed_at": ticket.reviewed_at.isoformat() if ticket.reviewed_at else None,
        "algorithm_id": algo_id,
        "algorithm_used": algo_name or algo_id,
        "detection_mode": _detection_mode(algo_id) if algo_id else None,
        "confidence": detection.confidence if detection else None,
        "verdict": detection.verdict if detection else None,
        "product_id": (
            json.loads(detection.parameters or "{}").get("product_id")
            if detection
            else None
        )
        or (f"#{detection.id:04d}" if detection else None),
        "product_category": category.name if category else None,
        "raw_image_path": detection.raw_image_path if detection else None,
        "annotated_image_path": detection.annotated_image_path if detection else None,
        "diff_image_path": run.diff_image_path if run else None,
        "heatmap_path": run.heatmap_path if run else None,
        "session_id": detection.session_id if detection else None,
        "defect_params": _build_defect_params(detection, params, boxes) if detection else {},
        "audit_trail": json.loads(getattr(ticket, "audit_trail", None) or "[]"),
        "processing_time_ms": int(params.get("processing_time_ms", 0)) if params.get("processing_time_ms") else None,
        "root_cause": getattr(ticket, "root_cause", None),
        "owner_team": getattr(ticket, "owner_team", None),
        "inspection_run_id": getattr(ticket, "inspection_run_id", None),
    }


def resolve_ticket_context(db: Session, ticket: Ticket) -> tuple[Detection | None, InspectionSession | None, ProductCategory | None]:
    detection = db.query(Detection).filter(Detection.id == ticket.detection_id).first()
    session = None
    category = None
    if detection:
        session = db.query(InspectionSession).filter(InspectionSession.id == detection.session_id).first()
        if session:
            category = db.query(ProductCategory).filter(ProductCategory.id == session.category_id).first()
    return detection, session, category
