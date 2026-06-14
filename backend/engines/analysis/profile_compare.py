"""Profile-aware comparison helpers: metrics, region fusion, IoU."""

from __future__ import annotations

from typing import Any

import cv2
import numpy as np
from skimage.metrics import structural_similarity as ssim_metric

from models.detection_result import BoundingBox, DetectionResult

LLM_IDS = frozenset({"openai_vision", "gemini_vision", "claude_vision"})


def box_iou(a: BoundingBox, b: BoundingBox) -> float:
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


def delta_e_lab(image: np.ndarray, ref_colors: list[list[float]]) -> float:
    if not ref_colors:
        return 0.0
    lab = cv2.cvtColor(image, cv2.COLOR_BGR2LAB).astype(np.float32)
    mean_lab = np.mean(lab.reshape(-1, 3), axis=0)
    ref = np.array(ref_colors[0], dtype=np.float32)
    return float(np.linalg.norm(mean_lab - ref))


def contour_iou_from_profile(reference: np.ndarray, frame: np.ndarray, profile: dict | None) -> float:
    if not profile:
        return 1.0
    shape = profile.get("shape", {})
    ref_pts = np.array(shape.get("contour_points") or [], dtype=np.int32)
    if len(ref_pts) < 3:
        return 1.0
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    _, binary = cv2.threshold(gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    cnts, _ = cv2.findContours(binary, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    if not cnts:
        return 0.0
    cap = max(cnts, key=cv2.contourArea)
    ref_mask = np.zeros(reference.shape[:2], dtype=np.uint8)
    cap_mask = np.zeros(frame.shape[:2], dtype=np.uint8)
    cv2.drawContours(ref_mask, [ref_pts.reshape(-1, 1, 2)], -1, 255, -1)
    cv2.drawContours(cap_mask, [cap], -1, 255, -1)
    h = min(ref_mask.shape[0], cap_mask.shape[0])
    w = min(ref_mask.shape[1], cap_mask.shape[1])
    inter = np.count_nonzero(cv2.bitwise_and(ref_mask[:h, :w], cap_mask[:h, :w]))
    union = np.count_nonzero(cv2.bitwise_or(ref_mask[:h, :w], cap_mask[:h, :w]))
    return inter / union if union > 0 else 0.0


def build_run_metrics(
    reference: np.ndarray,
    compare_frame: np.ndarray,
    profile: dict | None,
    tolerances: dict | None,
    algo_results: list[DetectionResult],
    fusion: dict[str, Any],
    alignment: dict[str, Any],
    process_ms: int,
) -> dict[str, Any]:
    tol = tolerances or {}
    shape = (profile or {}).get("shape", {})
    ref_area = float(shape.get("pixel_area") or reference.shape[0] * reference.shape[1])
    cap_gray = cv2.cvtColor(compare_frame, cv2.COLOR_BGR2GRAY)
    ref_gray = cv2.cvtColor(reference, cv2.COLOR_BGR2GRAY)
    h = min(ref_gray.shape[0], cap_gray.shape[0])
    w = min(ref_gray.shape[1], cap_gray.shape[1])
    ssim_score = float(ssim_metric(ref_gray[:h, :w], cap_gray[:h, :w]))
    ciou = contour_iou_from_profile(reference, compare_frame, profile)
    delta_e = delta_e_lab(compare_frame, (profile or {}).get("color", {}).get("dominant_lab", []))

    cap_cnts, _ = cv2.findContours(
        cv2.threshold(cap_gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)[1],
        cv2.RETR_EXTERNAL,
        cv2.CHAIN_APPROX_SIMPLE,
    )
    cap_area = float(cv2.contourArea(max(cap_cnts, key=cv2.contourArea))) if cap_cnts else ref_area
    area_diff = abs(cap_area - ref_area)
    area_pct = (area_diff / ref_area * 100) if ref_area > 0 else 0

    contour_res = next((r for r in algo_results if r.algorithm_id == "contour_analysis"), None)
    canny_res = next((r for r in algo_results if r.algorithm_id == "canny_edge"), None)
    blob_res = next((r for r in algo_results if r.algorithm_id == "blob_detection"), None)
    llm_res = next((r for r in algo_results if r.algorithm_id in LLM_IDS), None)

    edge_regions = len([b for b in (canny_res.bounding_boxes if canny_res else []) if b.color == "red"])
    blob_count = int(blob_res.parameters.get("blob_count", 0)) if blob_res else 0
    llm_count = len(llm_res.parameters.get("llm_findings", [])) if llm_res else 0

    rect = shape.get("min_area_rect", {})
    cap_angle = float(contour_res.parameters.get("metrics", {}).get("angle_delta", 0)) if contour_res else 0

    sev = "LOW"
    if fusion.get("final_verdict") == "FAIL":
        sev = "HIGH" if fusion.get("final_confidence", 0) > 0.7 else "MEDIUM"

    return {
        "shape_match_pct": round(ciou * 100, 1),
        "contour_iou": round(ciou, 3),
        "area_diff_px2": round(area_diff, 1),
        "area_diff_pct": round(area_pct, 2),
        "side_count_ref": shape.get("side_count"),
        "side_count_cap": contour_res.parameters.get("metrics", {}).get("side_count_cap") if contour_res else None,
        "min_area_rect_angle_delta": cap_angle,
        "color_delta_e": round(delta_e, 2),
        "ssim_score": round(ssim_score, 3),
        "edge_diff_regions": edge_regions,
        "blob_count": blob_count,
        "llm_finding_count": llm_count,
        "fusion_confidence": round(float(fusion.get("final_confidence", 0)) * 100, 1),
        "defect_severity": sev,
        "process_time_ms": process_ms,
        "alignment_ok": alignment.get("alignment_ok", True),
        "template_match_score": alignment.get("match_score"),
        "within_tolerance": {
            "contour_iou": ciou >= float(tol.get("contour_iou_min", 0.88)),
            "ssim": ssim_score >= float(tol.get("ssim_min", 0.9)),
            "delta_e": delta_e <= float(tol.get("color_delta_e_max", 10)),
            "area_pct": area_pct <= float(tol.get("contour_area_tolerance_pct", 5)),
        },
    }


def _severity_score(severity: str, algo_count: int) -> int:
    base = {"low": 35, "medium": 60, "high": 85}.get(severity.lower(), 50)
    return min(100, base + algo_count * 8)


def merge_region_findings(
    algo_results: list[DetectionResult],
    product_area: float,
    iou_threshold: float = 0.4,
) -> list[dict[str, Any]]:
    regions: list[dict[str, Any]] = []
    idx = 0

    for result in algo_results:
        if result.verdict not in ("FAIL", "ERROR"):
            continue
        llm_findings = result.parameters.get("llm_findings")
        if isinstance(llm_findings, list) and result.algorithm_id in LLM_IDS:
            for f in llm_findings:
                bbox = f.get("bbox") or {}
                box = BoundingBox(
                    x=int(bbox.get("x", 0)),
                    y=int(bbox.get("y", 0)),
                    w=int(bbox.get("w", 0)),
                    h=int(bbox.get("h", 0)),
                    label=str(f.get("type", "defect")),
                    color="red",
                )
                if box.w <= 0 or box.h <= 0:
                    continue
                regions.append(
                    {
                        "id": f"r{idx}",
                        "bbox": box.model_dump() if hasattr(box, "model_dump") else box.__dict__,
                        "type": str(f.get("type", "defect")),
                        "severity": str(f.get("severity", "medium")),
                        "area_px2": box.w * box.h,
                        "area_pct": round((box.w * box.h / product_area) * 100, 2) if product_area > 0 else 0,
                        "algorithms": [result.algorithm_id],
                        "severity_score": _severity_score(str(f.get("severity", "medium")), 1),
                        "llm_description": str(f.get("description", "")),
                        "metrics": {},
                    }
                )
                idx += 1
            continue

        for box in result.bounding_boxes:
            if box.color != "red" or box.w >= 9000:
                continue
            merged = False
            for reg in regions:
                rb = reg["bbox"]
                existing = BoundingBox(x=rb["x"], y=rb["y"], w=rb["w"], h=rb["h"], label=rb.get("label", ""), color="red")
                if box_iou(box, existing) >= iou_threshold:
                    if result.algorithm_id not in reg["algorithms"]:
                        reg["algorithms"].append(result.algorithm_id)
                    if result.algorithm_id in LLM_IDS:
                        reg["severity"] = "high" if reg["severity"] != "high" else reg["severity"]
                    reg["severity_score"] = _severity_score(reg["severity"], len(reg["algorithms"]))
                    merged = True
                    break
            if merged:
                continue
            regions.append(
                {
                    "id": f"r{idx}",
                    "bbox": {"x": box.x, "y": box.y, "w": box.w, "h": box.h, "label": box.label, "color": box.color},
                    "type": box.label or "defect",
                    "severity": "high" if result.algorithm_id in ("canny_edge", "blob_detection") else "medium",
                    "area_px2": box.w * box.h,
                    "area_pct": round((box.w * box.h / product_area) * 100, 2) if product_area > 0 else 0,
                    "algorithms": [result.algorithm_id],
                    "severity_score": _severity_score("medium", 1),
                    "llm_description": "",
                    "metrics": result.parameters.get("metrics", {}),
                }
            )
            idx += 1

    for reg in regions:
        if len(reg["algorithms"]) >= 2:
            reg["severity"] = "high"
            reg["severity_score"] = min(100, reg["severity_score"] + 15)
        elif len(reg["algorithms"]) == 1 and reg["algorithms"][0] in LLM_IDS:
            reg["severity"] = "medium"

    return regions
