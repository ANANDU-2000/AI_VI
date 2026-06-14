import base64
from typing import Any

import cv2
import numpy as np
from skimage.metrics import structural_similarity as ssim

from models.detection_result import BoundingBox, DetectionResult


def _encode_image(image: np.ndarray) -> str:
    _, buffer = cv2.imencode(".jpg", image)
    return base64.b64encode(buffer).decode("utf-8")


def _draw_boxes(image: np.ndarray, boxes: list[BoundingBox]) -> np.ndarray:
    annotated = image.copy()
    for box in boxes:
        color = (0, 255, 0) if box.color == "green" else (0, 0, 255)
        cv2.rectangle(annotated, (box.x, box.y), (box.x + box.w, box.y + box.h), color, 2)
        if box.label:
            cv2.putText(
                annotated,
                box.label,
                (box.x, max(box.y - 5, 10)),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.5,
                color,
                1,
            )
    return annotated


def _align_orb(reference: np.ndarray, frame: np.ndarray) -> tuple[np.ndarray | None, dict[str, Any]]:
    ref_gray = cv2.cvtColor(reference, cv2.COLOR_BGR2GRAY)
    frame_gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    orb = cv2.ORB_create(nfeatures=2000)
    kp1, des1 = orb.detectAndCompute(ref_gray, None)
    kp2, des2 = orb.detectAndCompute(frame_gray, None)
    if des1 is None or des2 is None:
        return None, {"alignment_ok": False, "match_count": 0}
    matcher = cv2.BFMatcher(cv2.NORM_HAMMING, crossCheck=True)
    matches = matcher.match(des1, des2)
    matches = sorted(matches, key=lambda x: x.distance)[:50]
    if len(matches) < 10:
        return None, {"alignment_ok": False, "match_count": len(matches)}
    src_pts = np.float32([kp1[m.queryIdx].pt for m in matches]).reshape(-1, 1, 2)
    dst_pts = np.float32([kp2[m.trainIdx].pt for m in matches]).reshape(-1, 1, 2)
    H, _ = cv2.findHomography(dst_pts, src_pts, cv2.RANSAC, 5.0)
    if H is None:
        return None, {"alignment_ok": False, "match_count": len(matches)}
    aligned = cv2.warpPerspective(frame, H, (reference.shape[1], reference.shape[0]))
    return aligned, {"alignment_ok": True, "match_count": len(matches)}


def _align_keypoint(
    reference: np.ndarray,
    frame: np.ndarray,
    detector: str,
    min_matches: int = 10,
) -> tuple[np.ndarray | None, dict[str, Any]]:
    ref_gray = cv2.cvtColor(reference, cv2.COLOR_BGR2GRAY)
    frame_gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    detector_fn = None
    norm = cv2.NORM_HAMMING
    if detector == "sift":
        detector_fn = cv2.SIFT_create(nfeatures=2000)
        norm = cv2.NORM_L2
    elif detector == "akaze":
        detector_fn = cv2.AKAZE_create()
    elif detector == "brisk":
        detector_fn = cv2.BRISK_create()
    elif detector == "surf":
        try:
            detector_fn = cv2.xfeatures2d.SURF_create(400)  # type: ignore[attr-defined]
            norm = cv2.NORM_L2
        except AttributeError:
            return None, {"alignment_ok": False, "detector": detector, "error": "SURF requires opencv-contrib"}
    if detector_fn is None:
        return None, {"alignment_ok": False, "detector": detector}
    kp1, des1 = detector_fn.detectAndCompute(ref_gray, None)
    kp2, des2 = detector_fn.detectAndCompute(frame_gray, None)
    if des1 is None or des2 is None or len(kp1) < min_matches or len(kp2) < min_matches:
        return None, {"alignment_ok": False, "match_count": 0, "detector": detector}
    if norm == cv2.NORM_L2:
        matcher = cv2.BFMatcher(norm, crossCheck=True)
        matches = matcher.match(des1, des2)
    else:
        matcher = cv2.BFMatcher(norm, crossCheck=True)
        matches = matcher.match(des1, des2)
    matches = sorted(matches, key=lambda x: x.distance)[:50]
    if len(matches) < min_matches:
        return None, {"alignment_ok": False, "match_count": len(matches), "detector": detector}
    src_pts = np.float32([kp1[m.queryIdx].pt for m in matches]).reshape(-1, 1, 2)
    dst_pts = np.float32([kp2[m.trainIdx].pt for m in matches]).reshape(-1, 1, 2)
    H, _ = cv2.findHomography(dst_pts, src_pts, cv2.RANSAC, 5.0)
    if H is None:
        return None, {"alignment_ok": False, "match_count": len(matches), "detector": detector}
    aligned = cv2.warpPerspective(frame, H, (reference.shape[1], reference.shape[0]))
    return aligned, {"alignment_ok": True, "match_count": len(matches), "detector": detector}


def _run_keypoint_match(algorithm_id: str, name: str, detector: str, reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    min_matches = int(config.get("min_matches", 10))
    match_threshold = float(config.get("match_threshold", 0.6))
    aligned, params = _align_keypoint(reference, frame, detector, min_matches)
    if aligned is None:
        err = params.get("error", "alignment_failed")
        return DetectionResult(
            algorithm_id=algorithm_id,
            algorithm_name=name,
            verdict="ERROR",
            confidence=0.0,
            parameters=params,
            error_message=str(err),
        )
    ref_gray = cv2.cvtColor(reference, cv2.COLOR_BGR2GRAY)
    aln_gray = cv2.cvtColor(aligned, cv2.COLOR_BGR2GRAY)
    diff = cv2.absdiff(ref_gray, aln_gray)
    score = float(np.mean(diff) / 255.0)
    confidence = min(params["match_count"] / 50.0, 1.0)
    verdict = "FAIL" if score >= (1.0 - match_threshold) else "PASS"
    boxes: list[BoundingBox] = []
    if verdict == "FAIL":
        _, thresh = cv2.threshold(diff, 30, 255, cv2.THRESH_BINARY)
        contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        for c in contours:
            if cv2.contourArea(c) < int(config.get("min_defect_area", 100)):
                continue
            x, y, w, h = cv2.boundingRect(c)
            boxes.append(BoundingBox(x=x, y=y, w=w, h=h, label=f"{detector}_defect", color="red"))
        if not boxes:
            x, y, w, h = 0, 0, frame.shape[1], frame.shape[0]
            boxes.append(BoundingBox(x=x, y=y, w=w, h=h, label="structural_diff", color="red"))
    else:
        boxes.append(BoundingBox(x=0, y=0, w=frame.shape[1], h=frame.shape[0], label="PASS", color="green"))
    params["diff_score"] = score
    annotated = _draw_boxes(aligned if verdict == "FAIL" else frame, boxes)
    return DetectionResult(
        algorithm_id=algorithm_id,
        algorithm_name=name,
        verdict=verdict,
        confidence=confidence,
        bounding_boxes=boxes,
        annotated_image_b64=_encode_image(annotated),
        parameters=params,
    )


def run_sift(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    return _run_keypoint_match("sift", "SIFT Feature Matching", "sift", reference, frame, config)


def run_surf(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    return _run_keypoint_match("surf", "SURF", "surf", reference, frame, config)


def run_akaze(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    return _run_keypoint_match("akaze", "AKAZE", "akaze", reference, frame, config)


def run_brisk(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    return _run_keypoint_match("brisk", "BRISK", "brisk", reference, frame, config)


def run_orb_align(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    aligned, params = _align_orb(reference, frame)
    if aligned is None:
        return DetectionResult(
            algorithm_id="orb_align",
            algorithm_name="ORB Alignment",
            verdict="ERROR",
            confidence=0.0,
            parameters=params,
            error_message="alignment_failed",
        )
    boxes = [BoundingBox(x=0, y=0, w=reference.shape[1], h=reference.shape[0], label="ALIGNED", color="green")]
    annotated = _draw_boxes(aligned, boxes)
    return DetectionResult(
        algorithm_id="orb_align",
        algorithm_name="ORB Alignment",
        verdict="PASS",
        confidence=min(params["match_count"] / 50.0, 1.0),
        bounding_boxes=boxes,
        annotated_image_b64=_encode_image(annotated),
        parameters=params,
    )


def run_ssim(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    aligned, align_params = _align_orb(reference, frame)
    if aligned is None:
        return DetectionResult(
            algorithm_id="ssim",
            algorithm_name="SSIM Structural Similarity",
            verdict="ERROR",
            confidence=0.0,
            parameters=align_params,
            error_message="alignment_failed",
        )
    threshold = config.get("ssim_threshold", 0.85)
    min_area = config.get("min_defect_area", 100)
    ref_gray = cv2.cvtColor(reference, cv2.COLOR_BGR2GRAY)
    aln_gray = cv2.cvtColor(aligned, cv2.COLOR_BGR2GRAY)
    score, diff_map = ssim(ref_gray, aln_gray, full=True)
    diff_uint8 = (diff_map * 255).astype(np.uint8)
    _, thresh = cv2.threshold(255 - diff_uint8, 30, 255, cv2.THRESH_BINARY)
    contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    boxes: list[BoundingBox] = []
    for c in contours:
        area = cv2.contourArea(c)
        if area > min_area:
            x, y, w, h = cv2.boundingRect(c)
            boxes.append(BoundingBox(x=x, y=y, w=w, h=h, label="DEFECT", color="red"))
    verdict = "PASS" if score >= threshold and not boxes else "FAIL"
    if verdict == "PASS" and not boxes:
        boxes = [BoundingBox(x=0, y=0, w=reference.shape[1], h=reference.shape[0], label="PASS", color="green")]
    annotated = _draw_boxes(aligned, boxes)
    return DetectionResult(
        algorithm_id="ssim",
        algorithm_name="SSIM Structural Similarity",
        verdict=verdict,
        confidence=float(score),
        bounding_boxes=boxes,
        annotated_image_b64=_encode_image(annotated),
        parameters={"ssim": float(score), "defect_count": len([b for b in boxes if b.color == "red"]), **align_params},
    )


def run_template_match(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    aligned, align_params = _align_orb(reference, frame)
    if aligned is None:
        return DetectionResult(
            algorithm_id="template_match",
            algorithm_name="Template Matching",
            verdict="ERROR",
            confidence=0.0,
            parameters={**align_params, "alignment_ok": False, "match_score": 0.0},
            error_message="alignment_failed",
        )
    ref_gray = cv2.cvtColor(reference, cv2.COLOR_BGR2GRAY)
    aln_gray = cv2.cvtColor(aligned, cv2.COLOR_BGR2GRAY)
    h, w = ref_gray.shape
    result = cv2.matchTemplate(aln_gray, ref_gray, cv2.TM_CCOEFF_NORMED)
    _, max_val, _, max_loc = cv2.minMaxLoc(result)
    threshold = float(config.get("template_match_min", config.get("template_threshold", 0.85)))
    alignment_ok = max_val >= threshold
    verdict = "PASS" if alignment_ok else "FAIL"
    color = "green" if verdict == "PASS" else "red"
    boxes = [BoundingBox(x=max_loc[0], y=max_loc[1], w=w, h=h, label=verdict, color=color)]
    annotated = _draw_boxes(aligned, boxes)
    return DetectionResult(
        algorithm_id="template_match",
        algorithm_name="Template Matching",
        verdict=verdict,
        confidence=float(max_val),
        bounding_boxes=boxes,
        annotated_image_b64=_encode_image(annotated),
        parameters={
            "match_score": float(max_val),
            "alignment_ok": alignment_ok,
            "metrics": {"template_match_score": float(max_val)},
            **align_params,
        },
    )


def align_with_template_gate(
    reference: np.ndarray, frame: np.ndarray, config: dict
) -> tuple[np.ndarray | None, dict[str, Any]]:
    """Global alignment + template match score gate."""
    aligned, params = _align_orb(reference, frame)
    if aligned is None:
        return None, {**params, "alignment_ok": False, "match_score": 0.0}
    ref_gray = cv2.cvtColor(reference, cv2.COLOR_BGR2GRAY)
    aln_gray = cv2.cvtColor(aligned, cv2.COLOR_BGR2GRAY)
    h, w = ref_gray.shape
    if aln_gray.shape[0] >= h and aln_gray.shape[1] >= w:
        tm = cv2.matchTemplate(aln_gray, ref_gray, cv2.TM_CCOEFF_NORMED)
        score = float(cv2.minMaxLoc(tm)[1])
    else:
        score = 0.0
    min_score = float(config.get("template_match_min", config.get("template_threshold", 0.85)))
    return aligned, {**params, "match_score": score, "alignment_ok": score >= min_score}


def run_color_hist(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    aligned, align_params = _align_orb(reference, frame)
    if aligned is None:
        return DetectionResult(
            algorithm_id="color_hist",
            algorithm_name="Color Histogram",
            verdict="ERROR",
            confidence=0.0,
            parameters=align_params,
            error_message="alignment_failed",
        )
    threshold = config.get("color_threshold", 0.90)
    hist_ref = cv2.calcHist([reference], [0, 1, 2], None, [8, 8, 8], [0, 256, 0, 256, 0, 256])
    hist_new = cv2.calcHist([aligned], [0, 1, 2], None, [8, 8, 8], [0, 256, 0, 256, 0, 256])
    score = float(cv2.compareHist(hist_ref, hist_new, cv2.HISTCMP_CORREL))
    verdict = "PASS" if score >= threshold else "FAIL"
    color = "green" if verdict == "PASS" else "red"
    boxes = [BoundingBox(x=0, y=0, w=reference.shape[1], h=reference.shape[0], label=f"color={score:.2f}", color=color)]
    annotated = _draw_boxes(aligned, boxes)
    return DetectionResult(
        algorithm_id="color_hist",
        algorithm_name="Color Histogram",
        verdict=verdict,
        confidence=score,
        bounding_boxes=boxes,
        annotated_image_b64=_encode_image(annotated),
        parameters={"color_similarity": score, **align_params},
    )


def run_canny_contour(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    aligned, align_params = _align_orb(reference, frame)
    if aligned is None:
        return DetectionResult(
            algorithm_id="canny_contour",
            algorithm_name="Canny Contour",
            verdict="ERROR",
            confidence=0.0,
            parameters=align_params,
            error_message="alignment_failed",
        )
    min_area = config.get("min_defect_area", 100)
    ref_gray = cv2.cvtColor(reference, cv2.COLOR_BGR2GRAY)
    aln_gray = cv2.cvtColor(aligned, cv2.COLOR_BGR2GRAY)
    diff = cv2.absdiff(ref_gray, aln_gray)
    edges = cv2.Canny(diff, 50, 150)
    contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    boxes: list[BoundingBox] = []
    for c in contours:
        area = cv2.contourArea(c)
        if area > min_area:
            x, y, w, h = cv2.boundingRect(c)
            boxes.append(BoundingBox(x=x, y=y, w=w, h=h, label="EDGE_DEFECT", color="red"))
    verdict = "FAIL" if boxes else "PASS"
    if verdict == "PASS":
        boxes = [BoundingBox(x=0, y=0, w=reference.shape[1], h=reference.shape[0], label="PASS", color="green")]
    annotated = _draw_boxes(aligned, boxes)
    return DetectionResult(
        algorithm_id="canny_contour",
        algorithm_name="Canny Contour",
        verdict=verdict,
        confidence=1.0 - min(len(boxes) / 10.0, 1.0) if verdict == "FAIL" else 1.0,
        bounding_boxes=boxes,
        annotated_image_b64=_encode_image(annotated),
        parameters={"defect_count": len([b for b in boxes if b.color == "red"]), **align_params},
    )


def run_rule_pipeline(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    from engines.without_ai.extended_cv import run_blob_detection, run_canny_edge, run_contour_analysis

    tm = run_template_match(reference, frame, config)
    contour = run_contour_analysis(reference, frame, config)
    canny = run_canny_edge(reference, frame, config)
    blob = run_blob_detection(reference, frame, config)

    sub_results = [tm, contour, canny, blob]
    weights = {"template_match": 0.2, "contour_analysis": 0.3, "canny_edge": 0.3, "blob_detection": 0.2}
    score = 0.0
    for r in sub_results:
        if r.verdict == "ERROR":
            continue
        w = weights.get(r.algorithm_id, 0.25)
        score += r.confidence * w

    fails = [r for r in sub_results if r.verdict == "FAIL"]
    errors = [r for r in sub_results if r.verdict == "ERROR"]
    threshold = float(config.get("fusion_threshold", 0.65))
    if errors and len(errors) == len(sub_results):
        return DetectionResult(
            algorithm_id="rule_pipeline",
            algorithm_name="Rule Pipeline (TM+Contour+Canny+Blob)",
            verdict="ERROR",
            confidence=0.0,
            parameters=tm.parameters,
            error_message="alignment_failed",
        )
    verdict = "FAIL" if fails or score < threshold else "PASS"
    boxes: list[BoundingBox] = []
    for r in fails:
        boxes.extend([b for b in r.bounding_boxes if b.color == "red" and b.w < 9000])
    if verdict == "PASS":
        boxes = [BoundingBox(x=0, y=0, w=reference.shape[1], h=reference.shape[0], label="PASS", color="green")]
    aligned, _ = _align_orb(reference, frame)
    annotated = _draw_boxes(aligned if aligned is not None else frame, boxes[:20])
    return DetectionResult(
        algorithm_id="rule_pipeline",
        algorithm_name="Rule Pipeline (TM+Contour+Canny+Blob)",
        verdict=verdict,
        confidence=round(score, 4),
        bounding_boxes=boxes[:20],
        annotated_image_b64=_encode_image(annotated),
        parameters={
            "weighted_score": round(score, 4),
            "template_score": tm.parameters.get("match_score"),
            "defect_count": len(boxes),
            "metrics": {
                "template_match": tm.parameters.get("match_score"),
                "contour": contour.parameters.get("metrics", {}),
                "canny_defects": contour.parameters.get("defect_count"),
            },
        },
    )
