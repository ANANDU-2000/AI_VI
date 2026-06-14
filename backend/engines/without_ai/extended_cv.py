"""Additional classical CV algorithms for the AIVI registry."""

import os
import time
from typing import Any

import cv2
import numpy as np
from skimage.feature import graycomatrix, graycoprops, local_binary_pattern
from skimage.metrics import structural_similarity as ssim

from engines.without_ai.rule_based import _align_orb, _draw_boxes, _encode_image
from models.detection_result import BoundingBox, DetectionResult


def _timed(result: DetectionResult, start: float) -> DetectionResult:
    ms = int((time.perf_counter() - start) * 1000)
    result.parameters["processing_time_ms"] = ms
    return result


def _aligned_or_error(
    reference: np.ndarray, frame: np.ndarray, algo_id: str, name: str
) -> tuple[np.ndarray | None, dict[str, Any], DetectionResult | None]:
    aligned, params = _align_orb(reference, frame)
    if aligned is None:
        return None, params, DetectionResult(
            algorithm_id=algo_id,
            algorithm_name=name,
            verdict="ERROR",
            confidence=0.0,
            parameters=params,
            error_message="alignment_failed",
        )
    return aligned, params, None


def _boxes_from_contours(contours, min_area: int) -> list[BoundingBox]:
    boxes: list[BoundingBox] = []
    for c in contours:
        area = cv2.contourArea(c)
        if area > min_area:
            x, y, w, h = cv2.boundingRect(c)
            boxes.append(BoundingBox(x=x, y=y, w=w, h=h, label="DEFECT", color="red"))
    return boxes


def run_canny_edge(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    start = time.perf_counter()
    aligned, align_params, err = _aligned_or_error(reference, frame, "canny_edge", "Canny Edge Detection")
    if err:
        return _timed(err, start)
    low = int(config.get("low_threshold", 80))
    high = int(config.get("high_threshold", 180))
    min_area = int(config.get("min_defect_area", config.get("min_defect_size_px", 400)))
    profile = config.get("golden_profile") or {}
    edge_path = (profile.get("edges") or {}).get("edge_map_path")
    ref_gray = cv2.cvtColor(reference, cv2.COLOR_BGR2GRAY)
    aln_gray = cv2.cvtColor(aligned, cv2.COLOR_BGR2GRAY)
    if edge_path and os.path.isfile(str(edge_path)):
        ref_edges = cv2.imread(str(edge_path), cv2.IMREAD_GRAYSCALE)
        if ref_edges is not None:
            ref_edges = cv2.resize(ref_edges, (aln_gray.shape[1], aln_gray.shape[0]))
            cap_edges = cv2.Canny(aln_gray, low, high)
            edges = cv2.bitwise_xor(ref_edges, cap_edges)
        else:
            diff = cv2.absdiff(ref_gray, aln_gray)
            edges = cv2.Canny(diff, low, high)
    else:
        diff = cv2.absdiff(ref_gray, aln_gray)
        edges = cv2.Canny(diff, low, high)
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
    edges = cv2.morphologyEx(edges, cv2.MORPH_OPEN, kernel)
    contours, _ = cv2.findContours(edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    boxes = _boxes_from_contours(contours, min_area)
    boxes.sort(key=lambda b: b.w * b.h, reverse=True)
    max_boxes = int(config.get("max_defect_boxes", 5))
    noisy_edge_diff = len(boxes) > max_boxes
    if len(boxes) > max_boxes:
        boxes = boxes[:max_boxes]
    frame_area = reference.shape[0] * reference.shape[1]
    defect_area = sum(b.w * b.h for b in boxes)
    area_ratio = defect_area / max(frame_area, 1)
    verdict = "FAIL" if boxes else "PASS"
    if verdict == "PASS":
        boxes = [BoundingBox(x=0, y=0, w=reference.shape[1], h=reference.shape[0], label="PASS", color="green")]
        confidence = 1.0
    else:
        confidence = max(0.05, min(0.95, area_ratio * 4.0))
    return _timed(
        DetectionResult(
            algorithm_id="canny_edge",
            algorithm_name="Canny Edge Detection",
            verdict=verdict,
            confidence=confidence,
            bounding_boxes=boxes,
            annotated_image_b64=_encode_image(_draw_boxes(aligned, boxes)),
            parameters={
                "defect_count": len([b for b in boxes if b.color == "red"]),
                "noisy_edge_diff": noisy_edge_diff,
                **align_params,
            },
        ),
        start,
    )


def run_contour_analysis(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    start = time.perf_counter()
    aligned, align_params, err = _aligned_or_error(reference, frame, "contour_analysis", "Contour Analysis")
    if err:
        return _timed(err, start)
    profile = config.get("golden_profile") or {}
    shape = profile.get("shape", {})
    tol_pct = float(config.get("contour_area_tolerance_pct", 5.0))
    min_area = int(config.get("min_contour_area", config.get("min_defect_area", 100)))
    epsilon = float(config.get("epsilon", 0.02))
    ref_gray = cv2.cvtColor(reference, cv2.COLOR_BGR2GRAY)
    aln_gray = cv2.cvtColor(aligned, cv2.COLOR_BGR2GRAY)
    _, aln_bin = cv2.threshold(aln_gray, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    aln_cnts, _ = cv2.findContours(aln_bin, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    ref_area = float(shape.get("pixel_area") or 0)
    ref_sides = int(shape.get("side_count") or 0)
    ref_solidity = float(shape.get("solidity") or 1.0)
    ref_aspect = float(shape.get("aspect_ratio") or 1.0)
    boxes: list[BoundingBox] = []
    cap_sides = 0
    cap_area = 0.0
    if aln_cnts:
        largest = max(aln_cnts, key=cv2.contourArea)
        cap_area = float(cv2.contourArea(largest))
        peri = cv2.arcLength(largest, True)
        approx = cv2.approxPolyDP(largest, epsilon * peri, True)
        cap_sides = len(approx)
        hull = cv2.convexHull(largest)
        cap_solidity = float(cv2.contourArea(largest) / max(cv2.contourArea(hull), 1))
        rect = cv2.minAreaRect(largest)
        rw, rh = rect[1]
        cap_aspect = float(max(rw, rh) / max(min(rw, rh), 1e-6))
        fail = False
        if ref_area > 0 and abs(cap_area - ref_area) / ref_area * 100 > tol_pct:
            fail = True
        if ref_sides > 0 and cap_sides != ref_sides:
            fail = True
        if ref_solidity > 0 and abs(cap_solidity - ref_solidity) > 0.08:
            fail = True
        if ref_aspect > 0 and abs(cap_aspect - ref_aspect) / ref_aspect > 0.12:
            fail = True
        if fail:
            x, y, w, h = cv2.boundingRect(largest)
            boxes.append(BoundingBox(x=x, y=y, w=w, h=h, label="SHAPE", color="red"))
    else:
        for c in aln_cnts:
            area = cv2.contourArea(c)
            if area < min_area:
                continue
            x, y, w, h = cv2.boundingRect(c)
            boxes.append(BoundingBox(x=x, y=y, w=w, h=h, label="SHAPE", color="red"))
    verdict = "FAIL" if boxes else "PASS"
    if verdict == "PASS":
        boxes = [BoundingBox(x=0, y=0, w=reference.shape[1], h=reference.shape[0], label="PASS", color="green")]
    metrics = {
        "side_count_ref": ref_sides,
        "side_count_cap": cap_sides,
        "area_diff_pct": abs(cap_area - ref_area) / ref_area * 100 if ref_area > 0 else 0,
        "angle_delta": 0,
    }
    return _timed(
        DetectionResult(
            algorithm_id="contour_analysis",
            algorithm_name="Contour Analysis",
            verdict=verdict,
            confidence=0.85 if verdict == "PASS" else 0.4,
            bounding_boxes=boxes,
            annotated_image_b64=_encode_image(_draw_boxes(aligned, boxes)),
            parameters={"defect_count": len([b for b in boxes if b.color == "red"]), "metrics": metrics, **align_params},
        ),
        start,
    )


def run_threshold_otsu(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    start = time.perf_counter()
    aligned, align_params, err = _aligned_or_error(reference, frame, "threshold_otsu", "Thresholding (Otsu)")
    if err:
        return _timed(err, start)
    min_area = int(config.get("min_defect_area", 100))
    ref_gray = cv2.cvtColor(reference, cv2.COLOR_BGR2GRAY)
    aln_gray = cv2.cvtColor(aligned, cv2.COLOR_BGR2GRAY)
    diff = cv2.absdiff(ref_gray, aln_gray)
    _, thresh = cv2.threshold(diff, 0, 255, cv2.THRESH_BINARY + cv2.THRESH_OTSU)
    contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    boxes = _boxes_from_contours(contours, min_area)
    verdict = "FAIL" if boxes else "PASS"
    if verdict == "PASS":
        boxes = [BoundingBox(x=0, y=0, w=reference.shape[1], h=reference.shape[0], label="PASS", color="green")]
    return _timed(
        DetectionResult(
            algorithm_id="threshold_otsu",
            algorithm_name="Thresholding (Otsu)",
            verdict=verdict,
            confidence=0.9 if verdict == "PASS" else 0.35,
            bounding_boxes=boxes,
            annotated_image_b64=_encode_image(_draw_boxes(aligned, boxes)),
            parameters={"defect_count": len([b for b in boxes if b.color == "red"]), **align_params},
        ),
        start,
    )


def run_threshold_adaptive(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    start = time.perf_counter()
    aligned, align_params, err = _aligned_or_error(
        reference, frame, "threshold_adaptive", "Thresholding (Adaptive)"
    )
    if err:
        return _timed(err, start)
    block_size = int(config.get("block_size", 11))
    if block_size % 2 == 0:
        block_size += 1
    min_area = int(config.get("min_defect_area", 100))
    ref_gray = cv2.cvtColor(reference, cv2.COLOR_BGR2GRAY)
    aln_gray = cv2.cvtColor(aligned, cv2.COLOR_BGR2GRAY)
    diff = cv2.absdiff(ref_gray, aln_gray)
    thresh = cv2.adaptiveThreshold(diff, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY, block_size, 2)
    contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    boxes = _boxes_from_contours(contours, min_area)
    verdict = "FAIL" if boxes else "PASS"
    if verdict == "PASS":
        boxes = [BoundingBox(x=0, y=0, w=reference.shape[1], h=reference.shape[0], label="PASS", color="green")]
    return _timed(
        DetectionResult(
            algorithm_id="threshold_adaptive",
            algorithm_name="Thresholding (Adaptive)",
            verdict=verdict,
            confidence=0.88 if verdict == "PASS" else 0.36,
            bounding_boxes=boxes,
            annotated_image_b64=_encode_image(_draw_boxes(aligned, boxes)),
            parameters={"defect_count": len([b for b in boxes if b.color == "red"]), "block_size": block_size, **align_params},
        ),
        start,
    )


def run_morphological(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    start = time.perf_counter()
    aligned, align_params, err = _aligned_or_error(reference, frame, "morphological", "Morphological Operations")
    if err:
        return _timed(err, start)
    kernel_size = int(config.get("kernel_size", 3))
    iterations = int(config.get("iterations", 2))
    min_area = int(config.get("min_defect_area", 100))
    ref_gray = cv2.cvtColor(reference, cv2.COLOR_BGR2GRAY)
    aln_gray = cv2.cvtColor(aligned, cv2.COLOR_BGR2GRAY)
    diff = cv2.absdiff(ref_gray, aln_gray)
    kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (kernel_size, kernel_size))
    opened = cv2.morphologyEx(diff, cv2.MORPH_OPEN, kernel, iterations=iterations)
    _, thresh = cv2.threshold(opened, 25, 255, cv2.THRESH_BINARY)
    contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    boxes = _boxes_from_contours(contours, min_area)
    verdict = "FAIL" if boxes else "PASS"
    if verdict == "PASS":
        boxes = [BoundingBox(x=0, y=0, w=reference.shape[1], h=reference.shape[0], label="PASS", color="green")]
    return _timed(
        DetectionResult(
            algorithm_id="morphological",
            algorithm_name="Morphological Operations",
            verdict=verdict,
            confidence=0.88 if verdict == "PASS" else 0.42,
            bounding_boxes=boxes,
            annotated_image_b64=_encode_image(_draw_boxes(aligned, boxes)),
            parameters={"defect_count": len([b for b in boxes if b.color == "red"]), **align_params},
        ),
        start,
    )


def run_blob_detection(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    start = time.perf_counter()
    aligned, align_params, err = _aligned_or_error(reference, frame, "blob_detection", "Blob Detection")
    if err:
        return _timed(err, start)
    min_area = float(config.get("min_area", config.get("min_defect_size_px", 50)))
    max_area = float(config.get("max_area", 5000))
    aln_gray = cv2.cvtColor(aligned, cv2.COLOR_BGR2GRAY)
    ref_gray = cv2.cvtColor(reference, cv2.COLOR_BGR2GRAY)
    diff = cv2.absdiff(ref_gray, aln_gray)
    params_blob = cv2.SimpleBlobDetector_Params()
    params_blob.filterByArea = True
    params_blob.minArea = min_area
    params_blob.maxArea = max_area
    params_blob.filterByCircularity = True
    params_blob.minCircularity = float(config.get("circularity", 0.3))
    detector = cv2.SimpleBlobDetector_create(params_blob)
    keypoints = detector.detect(diff)
    boxes = [
        BoundingBox(x=int(k.pt[0]) - 10, y=int(k.pt[1]) - 10, w=20, h=20, label="BLOB", color="red")
        for k in keypoints
    ]
    verdict = "FAIL" if boxes else "PASS"
    if verdict == "PASS":
        boxes = [BoundingBox(x=0, y=0, w=reference.shape[1], h=reference.shape[0], label="PASS", color="green")]
    return _timed(
        DetectionResult(
            algorithm_id="blob_detection",
            algorithm_name="Blob Detection",
            verdict=verdict,
            confidence=0.9 if verdict == "PASS" else 0.5,
            bounding_boxes=boxes,
            annotated_image_b64=_encode_image(_draw_boxes(aligned, boxes)),
            parameters={"blob_count": len(keypoints), **align_params},
        ),
        start,
    )


def run_histogram_anomaly(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    start = time.perf_counter()
    aligned, align_params, err = _aligned_or_error(reference, frame, "histogram_anomaly", "Histogram-Based Anomaly")
    if err:
        return _timed(err, start)
    threshold = float(config.get("deviation_threshold", config.get("color_threshold", 0.9)))
    bins = int(config.get("bin_count", 8))
    hist_ref = cv2.calcHist([reference], [0, 1, 2], None, [bins, bins, bins], [0, 256, 0, 256, 0, 256])
    hist_new = cv2.calcHist([aligned], [0, 1, 2], None, [bins, bins, bins], [0, 256, 0, 256, 0, 256])
    score = float(cv2.compareHist(hist_ref, hist_new, cv2.HISTCMP_CORREL))
    verdict = "PASS" if score >= threshold else "FAIL"
    color = "green" if verdict == "PASS" else "red"
    boxes = [BoundingBox(x=0, y=0, w=reference.shape[1], h=reference.shape[0], label=f"hist={score:.2f}", color=color)]
    return _timed(
        DetectionResult(
            algorithm_id="histogram_anomaly",
            algorithm_name="Histogram-Based Anomaly",
            verdict=verdict,
            confidence=score,
            bounding_boxes=boxes,
            annotated_image_b64=_encode_image(_draw_boxes(aligned, boxes)),
            parameters={"histogram_correlation": score, **align_params},
        ),
        start,
    )


def run_background_subtraction(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    start = time.perf_counter()
    aligned, align_params, err = _aligned_or_error(
        reference, frame, "background_subtraction", "Background Subtraction"
    )
    if err:
        return _timed(err, start)
    var_threshold = float(config.get("var_threshold", 16))
    min_area = int(config.get("min_defect_area", 100))
    ref_gray = cv2.cvtColor(reference, cv2.COLOR_BGR2GRAY)
    aln_gray = cv2.cvtColor(aligned, cv2.COLOR_BGR2GRAY)
    diff = cv2.absdiff(ref_gray, aln_gray)
    _, fg = cv2.threshold(diff, int(var_threshold), 255, cv2.THRESH_BINARY)
    contours, _ = cv2.findContours(fg, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    boxes = _boxes_from_contours(contours, min_area)
    verdict = "FAIL" if boxes else "PASS"
    if verdict == "PASS":
        boxes = [BoundingBox(x=0, y=0, w=reference.shape[1], h=reference.shape[0], label="PASS", color="green")]
    return _timed(
        DetectionResult(
            algorithm_id="background_subtraction",
            algorithm_name="Background Subtraction",
            verdict=verdict,
            confidence=0.87 if verdict == "PASS" else 0.45,
            bounding_boxes=boxes,
            annotated_image_b64=_encode_image(_draw_boxes(aligned, boxes)),
            parameters={"defect_count": len([b for b in boxes if b.color == "red"]), **align_params},
        ),
        start,
    )


def run_hough_transform(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    start = time.perf_counter()
    aligned, align_params, err = _aligned_or_error(
        reference, frame, "hough_transform", "Hough Line / Circle Transform"
    )
    if err:
        return _timed(err, start)
    aln_gray = cv2.cvtColor(aligned, cv2.COLOR_BGR2GRAY)
    ref_gray = cv2.cvtColor(reference, cv2.COLOR_BGR2GRAY)
    ref_edges = cv2.Canny(ref_gray, 50, 150)
    aln_edges = cv2.Canny(aln_gray, 50, 150)
    hough_threshold = int(config.get("threshold", 80))
    ref_lines = cv2.HoughLinesP(ref_edges, 1, np.pi / 180, hough_threshold, minLineLength=50, maxLineGap=10)
    aln_lines = cv2.HoughLinesP(aln_edges, 1, np.pi / 180, hough_threshold, minLineLength=50, maxLineGap=10)
    ref_circles = cv2.HoughCircles(ref_gray, cv2.HOUGH_GRADIENT, 1, 50, param1=80, param2=30, minRadius=10, maxRadius=200)
    aln_circles = cv2.HoughCircles(aln_gray, cv2.HOUGH_GRADIENT, 1, 50, param1=80, param2=30, minRadius=10, maxRadius=200)
    ref_line_count = len(ref_lines) if ref_lines is not None else 0
    aln_line_count = len(aln_lines) if aln_lines is not None else 0
    ref_circle_count = len(ref_circles[0]) if ref_circles is not None else 0
    aln_circle_count = len(aln_circles[0]) if aln_circles is not None else 0
    line_dev = abs(ref_line_count - aln_line_count) / max(ref_line_count, 1)
    circle_dev = abs(ref_circle_count - aln_circle_count) / max(ref_circle_count, 1)
    deviation = max(line_dev, circle_dev)
    verdict = "FAIL" if deviation > 0.25 else "PASS"
    color = "green" if verdict == "PASS" else "red"
    boxes = [
        BoundingBox(
            x=0, y=0, w=reference.shape[1], h=reference.shape[0],
            label=f"lines={aln_line_count} circles={aln_circle_count}", color=color,
        )
    ]
    return _timed(
        DetectionResult(
            algorithm_id="hough_transform",
            algorithm_name="Hough Line / Circle Transform",
            verdict=verdict,
            confidence=max(0.0, 1.0 - deviation),
            bounding_boxes=boxes,
            annotated_image_b64=_encode_image(_draw_boxes(aligned, boxes)),
            parameters={
                "ref_lines": ref_line_count,
                "aln_lines": aln_line_count,
                "ref_circles": ref_circle_count,
                "aln_circles": aln_circle_count,
                **align_params,
            },
        ),
        start,
    )


def run_texture_lbp(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    start = time.perf_counter()
    aligned, align_params, err = _aligned_or_error(reference, frame, "texture_lbp", "Texture Analysis (LBP)")
    if err:
        return _timed(err, start)
    radius = int(config.get("radius", 3))
    n_points = int(config.get("n_points", 24))
    threshold = float(config.get("texture_threshold", 0.15))
    ref_gray = cv2.cvtColor(reference, cv2.COLOR_BGR2GRAY)
    aln_gray = cv2.cvtColor(aligned, cv2.COLOR_BGR2GRAY)
    ref_lbp = local_binary_pattern(ref_gray, n_points, radius, method="uniform")
    aln_lbp = local_binary_pattern(aln_gray, n_points, radius, method="uniform")
    diff = float(np.mean(np.abs(ref_lbp - aln_lbp)) / 255.0)
    verdict = "FAIL" if diff > threshold else "PASS"
    color = "green" if verdict == "PASS" else "red"
    boxes = [BoundingBox(x=0, y=0, w=reference.shape[1], h=reference.shape[0], label=f"lbp_diff={diff:.3f}", color=color)]
    return _timed(
        DetectionResult(
            algorithm_id="texture_lbp",
            algorithm_name="Texture Analysis (LBP)",
            verdict=verdict,
            confidence=max(0.0, 1.0 - diff),
            bounding_boxes=boxes,
            annotated_image_b64=_encode_image(_draw_boxes(aligned, boxes)),
            parameters={"lbp_diff": diff, **align_params},
        ),
        start,
    )


def run_texture_glcm(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    start = time.perf_counter()
    aligned, align_params, err = _aligned_or_error(reference, frame, "texture_glcm", "Texture Analysis (GLCM)")
    if err:
        return _timed(err, start)
    distances = config.get("distances", [1])
    if isinstance(distances, int):
        distances = [distances]
    angles = config.get("angles", [0, np.pi / 4, np.pi / 2, 3 * np.pi / 4])
    threshold = float(config.get("glcm_threshold", 0.2))
    ref_gray = cv2.cvtColor(reference, cv2.COLOR_BGR2GRAY)
    aln_gray = cv2.cvtColor(aligned, cv2.COLOR_BGR2GRAY)
    ref_glcm = graycomatrix(ref_gray, distances=distances, angles=angles, levels=256, symmetric=True, normed=True)
    aln_glcm = graycomatrix(aln_gray, distances=distances, angles=angles, levels=256, symmetric=True, normed=True)
    ref_contrast = float(np.mean(graycoprops(ref_glcm, "contrast")))
    aln_contrast = float(np.mean(graycoprops(aln_glcm, "contrast")))
    diff = abs(ref_contrast - aln_contrast) / max(ref_contrast, 1.0)
    verdict = "FAIL" if diff > threshold else "PASS"
    color = "green" if verdict == "PASS" else "red"
    boxes = [BoundingBox(x=0, y=0, w=reference.shape[1], h=reference.shape[0], label=f"glcm_diff={diff:.3f}", color=color)]
    return _timed(
        DetectionResult(
            algorithm_id="texture_glcm",
            algorithm_name="Texture Analysis (GLCM)",
            verdict=verdict,
            confidence=max(0.0, 1.0 - diff),
            bounding_boxes=boxes,
            annotated_image_b64=_encode_image(_draw_boxes(aligned, boxes)),
            parameters={"glcm_contrast_diff": diff, **align_params},
        ),
        start,
    )


def run_color_hsv(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    start = time.perf_counter()
    aligned, align_params, err = _aligned_or_error(reference, frame, "color_hsv", "Color HSV Masking")
    if err:
        return _timed(err, start)
    hue_min = int(config.get("hue_min", 0))
    hue_max = int(config.get("hue_max", 179))
    sat_min = int(config.get("saturation_min", 50))
    ref_hsv = cv2.cvtColor(reference, cv2.COLOR_BGR2HSV)
    aln_hsv = cv2.cvtColor(aligned, cv2.COLOR_BGR2HSV)
    ref_mask = cv2.inRange(ref_hsv, (hue_min, sat_min, 50), (hue_max, 255, 255))
    aln_mask = cv2.inRange(aln_hsv, (hue_min, sat_min, 50), (hue_max, 255, 255))
    diff = cv2.absdiff(ref_mask, aln_mask)
    min_area = int(config.get("min_defect_area", 100))
    contours, _ = cv2.findContours(diff, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    boxes = _boxes_from_contours(contours, min_area)
    verdict = "FAIL" if boxes else "PASS"
    if verdict == "PASS":
        boxes = [BoundingBox(x=0, y=0, w=reference.shape[1], h=reference.shape[0], label="PASS", color="green")]
    return _timed(
        DetectionResult(
            algorithm_id="color_hsv",
            algorithm_name="Color HSV Masking",
            verdict=verdict,
            confidence=0.86 if verdict == "PASS" else 0.44,
            bounding_boxes=boxes,
            annotated_image_b64=_encode_image(_draw_boxes(aligned, boxes)),
            parameters={"defect_count": len([b for b in boxes if b.color == "red"]), **align_params},
        ),
        start,
    )


def run_pixel_diff(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    start = time.perf_counter()
    aligned, align_params, err = _aligned_or_error(reference, frame, "pixel_diff", "Pixel Difference")
    if err:
        return _timed(err, start)
    diff_threshold = int(config.get("diff_threshold", 30))
    min_area = int(config.get("min_defect_area", 100))
    diff = cv2.absdiff(reference, aligned)
    gray_diff = cv2.cvtColor(diff, cv2.COLOR_BGR2GRAY)
    _, thresh = cv2.threshold(gray_diff, diff_threshold, 255, cv2.THRESH_BINARY)
    contours, _ = cv2.findContours(thresh, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    boxes = _boxes_from_contours(contours, min_area)
    verdict = "FAIL" if boxes else "PASS"
    if verdict == "PASS":
        boxes = [BoundingBox(x=0, y=0, w=reference.shape[1], h=reference.shape[0], label="PASS", color="green")]
    return _timed(
        DetectionResult(
            algorithm_id="pixel_diff",
            algorithm_name="Pixel Difference",
            verdict=verdict,
            confidence=0.91 if verdict == "PASS" else 0.38,
            bounding_boxes=boxes,
            annotated_image_b64=_encode_image(_draw_boxes(aligned, boxes)),
            parameters={"defect_count": len([b for b in boxes if b.color == "red"]), **align_params},
        ),
        start,
    )


def run_connected_components(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    start = time.perf_counter()
    aligned, align_params, err = _aligned_or_error(reference, frame, "connected_components", "Connected Components")
    if err:
        return _timed(err, start)
    min_label_area = int(config.get("min_label_area", config.get("min_defect_area", 100)))
    connectivity = int(config.get("connectivity", 8))
    ref_gray = cv2.cvtColor(reference, cv2.COLOR_BGR2GRAY)
    aln_gray = cv2.cvtColor(aligned, cv2.COLOR_BGR2GRAY)
    diff = cv2.absdiff(ref_gray, aln_gray)
    _, thresh = cv2.threshold(diff, 25, 255, cv2.THRESH_BINARY)
    num, labels, stats, _ = cv2.connectedComponentsWithStats(thresh, connectivity=connectivity)
    boxes: list[BoundingBox] = []
    for i in range(1, num):
        area = stats[i, cv2.CC_STAT_AREA]
        if area >= min_label_area:
            x, y, w, h = stats[i, cv2.CC_STAT_LEFT], stats[i, cv2.CC_STAT_TOP], stats[i, cv2.CC_STAT_WIDTH], stats[i, cv2.CC_STAT_HEIGHT]
            boxes.append(BoundingBox(x=x, y=y, w=w, h=h, label="REGION", color="red"))
    verdict = "FAIL" if boxes else "PASS"
    if verdict == "PASS":
        boxes = [BoundingBox(x=0, y=0, w=reference.shape[1], h=reference.shape[0], label="PASS", color="green")]
    return _timed(
        DetectionResult(
            algorithm_id="connected_components",
            algorithm_name="Connected Components Labeling",
            verdict=verdict,
            confidence=0.89 if verdict == "PASS" else 0.41,
            bounding_boxes=boxes,
            annotated_image_b64=_encode_image(_draw_boxes(aligned, boxes)),
            parameters={"region_count": len(boxes), **align_params},
        ),
        start,
    )


def run_roi_inspection(reference: np.ndarray, frame: np.ndarray, config: dict) -> DetectionResult:
    start = time.perf_counter()
    aligned, align_params, err = _aligned_or_error(reference, frame, "roi_inspection", "ROI-Based Inspection")
    if err:
        return _timed(err, start)
    threshold = float(config.get("ssim_threshold", 0.85))
    h, w = reference.shape[:2]
    roi_polygons = config.get("roi_polygons")
    boxes: list[BoundingBox] = []
    scores: list[float] = []
    if isinstance(roi_polygons, list) and roi_polygons:
        for roi in roi_polygons:
            if isinstance(roi, dict):
                x, y, rw, rh = int(roi.get("x", 0)), int(roi.get("y", 0)), int(roi.get("w", w // 2)), int(roi.get("h", h // 2))
            elif isinstance(roi, (list, tuple)) and len(roi) >= 4:
                x, y, rw, rh = int(roi[0]), int(roi[1]), int(roi[2]), int(roi[3])
            else:
                continue
            x2, y2 = min(x + rw, w), min(y + rh, h)
            ref_roi = reference[y:y2, x:x2]
            aln_roi = aligned[y:y2, x:x2]
            if ref_roi.size == 0:
                continue
            ref_gray = cv2.cvtColor(ref_roi, cv2.COLOR_BGR2GRAY)
            aln_gray = cv2.cvtColor(aln_roi, cv2.COLOR_BGR2GRAY)
            score = float(ssim(ref_gray, aln_gray))
            scores.append(score)
            color = "green" if score >= threshold else "red"
            boxes.append(BoundingBox(x=x, y=y, w=x2 - x, h=y2 - y, label=f"ROI={score:.2f}", color=color))
    else:
        margin = int(min(h, w) * 0.2)
        ref_roi = reference[margin : h - margin, margin : w - margin]
        aln_roi = aligned[margin : h - margin, margin : w - margin]
        ref_gray = cv2.cvtColor(ref_roi, cv2.COLOR_BGR2GRAY)
        aln_gray = cv2.cvtColor(aln_roi, cv2.COLOR_BGR2GRAY)
        score = float(ssim(ref_gray, aln_gray))
        scores.append(score)
        color = "green" if score >= threshold else "red"
        boxes = [BoundingBox(x=margin, y=margin, w=w - 2 * margin, h=h - 2 * margin, label=f"ROI={score:.2f}", color=color)]
    min_score = min(scores) if scores else 0.0
    verdict = "PASS" if min_score >= threshold else "FAIL"
    return _timed(
        DetectionResult(
            algorithm_id="roi_inspection",
            algorithm_name="ROI-Based Inspection",
            verdict=verdict,
            confidence=min_score,
            bounding_boxes=boxes,
            annotated_image_b64=_encode_image(_draw_boxes(aligned, boxes)),
            parameters={"roi_scores": scores, "roi_count": len(scores), **align_params},
        ),
        start,
    )
