from collections.abc import Callable
from typing import Any

import numpy as np

from engines.without_ai.extended_cv import (
    run_background_subtraction,
    run_blob_detection,
    run_canny_edge,
    run_color_hsv,
    run_connected_components,
    run_contour_analysis,
    run_histogram_anomaly,
    run_hough_transform,
    run_morphological,
    run_pixel_diff,
    run_roi_inspection,
    run_texture_glcm,
    run_texture_lbp,
    run_threshold_adaptive,
    run_threshold_otsu,
)
from engines.without_ai.rule_based import (
    run_akaze,
    run_brisk,
    run_canny_contour,
    run_color_hist,
    run_orb_align,
    run_rule_pipeline,
    run_sift,
    run_ssim,
    run_surf,
    run_template_match,
)
from models.detection_result import DetectionResult
from models.session import AlgorithmInfo

AlgorithmRunner = Callable[[np.ndarray, np.ndarray, dict[str, Any]], DetectionResult]

ALGORITHM_REGISTRY: dict[str, dict[str, Any]] = {
    "canny_edge": {
        "name": "Canny Edge Detection",
        "mode": "without_ai",
        "description": "Edge / crack / scratch detection via Canny on reference diff",
        "detection_type": "edge",
        "runner": run_canny_edge,
        "default_params": {"low_threshold": 80, "high_threshold": 180, "min_defect_area": 400, "aperture_size": 3},
        "best_for": ["metal_part", "precision_component"],
        "detects": ["scratch", "crack", "edge_defect"],
        "requires_reference": True,
    },
    "contour_analysis": {
        "name": "Contour Analysis",
        "mode": "without_ai",
        "description": "Shape deviation and dimensional error via contour comparison",
        "detection_type": "shape",
        "runner": run_contour_analysis,
        "default_params": {"min_contour_area": 100, "epsilon": 0.02},
        "best_for": ["metal_part", "machined_component"],
        "detects": ["dimensional_error", "shape_defect"],
        "requires_reference": True,
    },
    "threshold_otsu": {
        "name": "Thresholding (Otsu)",
        "mode": "without_ai",
        "description": "Surface defects, dirt, stains via Otsu threshold on diff",
        "detection_type": "surface",
        "runner": run_threshold_otsu,
        "default_params": {"threshold_type": "otsu"},
        "best_for": ["any"],
        "detects": ["dirt", "stain", "surface_defect"],
        "requires_reference": True,
    },
    "threshold_adaptive": {
        "name": "Thresholding (Adaptive)",
        "mode": "without_ai",
        "description": "Surface defects via adaptive Gaussian threshold on diff",
        "detection_type": "surface",
        "runner": run_threshold_adaptive,
        "default_params": {"threshold_type": "adaptive", "block_size": 11},
        "best_for": ["any", "variable_lighting"],
        "detects": ["dirt", "stain", "surface_defect"],
        "requires_reference": True,
    },
    "morphological": {
        "name": "Morphological Operations",
        "mode": "without_ai",
        "description": "Noise filtering and small defect isolation via morph open/close",
        "detection_type": "preprocess",
        "runner": run_morphological,
        "default_params": {"kernel_size": 3, "iterations": 2},
        "best_for": ["any"],
        "detects": ["small_defect", "noise"],
        "requires_reference": True,
    },
    "blob_detection": {
        "name": "Blob Detection",
        "mode": "without_ai",
        "description": "Circular defects, pits, holes, bubbles",
        "detection_type": "blob",
        "runner": run_blob_detection,
        "default_params": {"min_area": 50, "max_area": 5000, "circularity": 0.3},
        "best_for": ["pcb_chip", "precision_metal"],
        "detects": ["pit", "hole", "bubble"],
        "requires_reference": True,
    },
    "template_match": {
        "name": "Template Matching",
        "mode": "without_ai",
        "description": "Exact shape comparison to reference via normalized cross-correlation",
        "detection_type": "presence",
        "runner": run_template_match,
        "default_params": {"match_method": "TM_CCOEFF_NORMED", "template_threshold": 0.7},
        "best_for": ["pcb_chip", "fixed_geometry"],
        "detects": ["missing_part", "misalignment"],
        "requires_reference": True,
    },
    "histogram_anomaly": {
        "name": "Histogram-Based Anomaly",
        "mode": "without_ai",
        "description": "Color / brightness deviation from reference histogram",
        "detection_type": "color",
        "runner": run_histogram_anomaly,
        "default_params": {"bin_count": 8, "deviation_threshold": 0.9},
        "best_for": ["painted_surface", "coating"],
        "detects": ["discoloration", "brightness_shift"],
        "requires_reference": True,
    },
    "ssim": {
        "name": "SSIM Structural Similarity",
        "mode": "without_ai",
        "description": "Structural deviation from golden reference image",
        "detection_type": "structural",
        "runner": run_ssim,
        "default_params": {"win_size": 11, "ssim_threshold": 0.85},
        "best_for": ["any"],
        "detects": ["structural_deviation"],
        "requires_reference": True,
    },
    "background_subtraction": {
        "name": "Background Subtraction",
        "mode": "without_ai",
        "description": "Foreground change detection (MOG2-style diff for static reference)",
        "detection_type": "motion",
        "runner": run_background_subtraction,
        "default_params": {"history": 500, "var_threshold": 16},
        "best_for": ["conveyor", "video_stream"],
        "detects": ["foreign_object", "missing_part"],
        "requires_reference": True,
    },
    "hough_transform": {
        "name": "Hough Line / Circle Transform",
        "mode": "without_ai",
        "description": "Straightness check and circular geometry validation",
        "detection_type": "geometry",
        "runner": run_hough_transform,
        "default_params": {"rho": 1, "theta": 0.017, "threshold": 80},
        "best_for": ["machined_part", "round_component"],
        "detects": ["straightness", "geometry_error", "circle_defect"],
        "requires_reference": True,
    },
    "texture_lbp": {
        "name": "Texture Analysis (LBP)",
        "mode": "without_ai",
        "description": "Surface texture defects via local binary pattern comparison",
        "detection_type": "texture",
        "runner": run_texture_lbp,
        "default_params": {"radius": 3, "n_points": 24, "texture_threshold": 0.15},
        "best_for": ["cast_metal", "painted_surface"],
        "detects": ["roughness", "texture_anomaly"],
        "requires_reference": True,
    },
    "texture_glcm": {
        "name": "Texture Analysis (GLCM)",
        "mode": "without_ai",
        "description": "Surface roughness anomaly via gray-level co-occurrence matrix",
        "detection_type": "texture",
        "runner": run_texture_glcm,
        "default_params": {"distances": [1], "angles": [0, 0.785, 1.571, 2.356], "glcm_threshold": 0.2},
        "best_for": ["cast_metal", "painted_surface"],
        "detects": ["roughness", "texture_anomaly"],
        "requires_reference": True,
    },
    "color_hsv": {
        "name": "Color HSV Masking",
        "mode": "without_ai",
        "description": "Discoloration, rust, corrosion via HSV range masking",
        "detection_type": "color",
        "runner": run_color_hsv,
        "default_params": {"hue_min": 0, "hue_max": 179, "saturation_min": 50},
        "best_for": ["metal_part", "painted_surface"],
        "detects": ["discoloration", "rust", "corrosion"],
        "requires_reference": True,
    },
    "pixel_diff": {
        "name": "Pixel Difference",
        "mode": "without_ai",
        "description": "Absolute pixel diff from reference for quick comparison",
        "detection_type": "diff",
        "runner": run_pixel_diff,
        "default_params": {"diff_threshold": 30, "min_defect_area": 100},
        "best_for": ["any"],
        "detects": ["any_change"],
        "requires_reference": True,
    },
    "connected_components": {
        "name": "Connected Components Labeling",
        "mode": "without_ai",
        "description": "Count and measure distinct defect regions",
        "detection_type": "measurement",
        "runner": run_connected_components,
        "default_params": {"connectivity": 8, "min_label_area": 100},
        "best_for": ["post_process"],
        "detects": ["defect_regions"],
        "requires_reference": True,
    },
    "roi_inspection": {
        "name": "ROI-Based Inspection",
        "mode": "without_ai",
        "description": "Inspect specific zones of the product only",
        "detection_type": "roi",
        "runner": run_roi_inspection,
        "default_params": {"ssim_threshold": 0.85, "roi_polygons": []},
        "best_for": ["precision_component"],
        "detects": ["zone_defect"],
        "requires_reference": True,
    },
    "orb_align": {
        "name": "ORB Alignment",
        "mode": "without_ai",
        "description": "Feature-based alignment check before other algorithms",
        "detection_type": "alignment",
        "runner": run_orb_align,
        "default_params": {},
        "best_for": ["any"],
        "detects": ["misalignment"],
        "requires_reference": True,
    },
    "sift": {
        "name": "SIFT Feature Matching",
        "mode": "without_ai",
        "description": "Scale-invariant keypoint alignment and diff",
        "detection_type": "alignment",
        "runner": run_sift,
        "default_params": {"min_matches": 10, "match_threshold": 0.6},
        "best_for": ["any"],
        "detects": ["misalignment", "structural_deviation"],
        "requires_reference": True,
    },
    "surf": {
        "name": "SURF",
        "mode": "without_ai",
        "description": "Speeded-up robust features alignment",
        "detection_type": "alignment",
        "runner": run_surf,
        "default_params": {"min_matches": 10},
        "best_for": ["texture"],
        "detects": ["misalignment"],
        "requires_reference": True,
    },
    "akaze": {
        "name": "AKAZE",
        "mode": "without_ai",
        "description": "AKAZE keypoint alignment and defect diff",
        "detection_type": "alignment",
        "runner": run_akaze,
        "default_params": {"min_matches": 10},
        "best_for": ["alignment"],
        "detects": ["misalignment"],
        "requires_reference": True,
    },
    "brisk": {
        "name": "BRISK",
        "mode": "without_ai",
        "description": "Binary keypoint alignment and diff",
        "detection_type": "alignment",
        "runner": run_brisk,
        "default_params": {"min_matches": 10},
        "best_for": ["any"],
        "detects": ["misalignment"],
        "requires_reference": True,
    },
    "color_hist": {
        "name": "Color Histogram",
        "mode": "without_ai",
        "description": "Detects color shift between reference and captured frame",
        "detection_type": "color",
        "runner": run_color_hist,
        "default_params": {"color_threshold": 0.9},
        "best_for": ["painted_surface", "packaging"],
        "detects": ["color_shift"],
        "requires_reference": True,
    },
    "canny_contour": {
        "name": "Canny Contour",
        "mode": "without_ai",
        "description": "Combined edge + contour defect detection",
        "detection_type": "edge",
        "runner": run_canny_contour,
        "default_params": {"low_threshold": 50, "high_threshold": 150},
        "best_for": ["metal_part", "electronics"],
        "detects": ["crack", "shape_change"],
        "requires_reference": True,
    },
    "rule_pipeline": {
        "name": "Rule Pipeline (ORB+SSIM+Color)",
        "mode": "without_ai",
        "description": "Combined classical pipeline: align, compare structure, check color",
        "detection_type": "pipeline",
        "runner": run_rule_pipeline,
        "default_params": {},
        "best_for": ["general"],
        "detects": ["structural_deviation", "color_shift"],
        "requires_reference": True,
    },
}

RULE_ALGORITHMS = ALGORITHM_REGISTRY

CATEGORY_ALGORITHM_MAP: dict[str, list[str]] = {
    "metal_part": ["canny_edge", "contour_analysis", "ssim", "color_hsv", "texture_lbp"],
    "pcb_chip": ["blob_detection", "template_match", "pixel_diff", "roi_inspection"],
    "precision_component": ["ssim", "hough_transform", "contour_analysis", "roi_inspection"],
    "painted_surface": ["color_hsv", "histogram_anomaly", "texture_lbp", "texture_glcm", "morphological"],
    "general": ["ssim", "pixel_diff", "threshold_otsu", "threshold_adaptive", "rule_pipeline"],
}


def get_algorithms_for_category(category_slug: str) -> list[str]:
    slug = category_slug.lower().replace(" ", "_").replace("/", "_")
    if slug in CATEGORY_ALGORITHM_MAP:
        return CATEGORY_ALGORITHM_MAP[slug]
    for key, algos in CATEGORY_ALGORITHM_MAP.items():
        if key in slug or slug in key:
            return algos
    return CATEGORY_ALGORITHM_MAP["general"]


def _merge_params(config: dict[str, Any], algo_id: str) -> dict[str, Any]:
    merged = dict(config)
    overrides = config.get("algorithm_overrides", {})
    if isinstance(overrides, str):
        import json

        try:
            overrides = json.loads(overrides)
        except json.JSONDecodeError:
            overrides = {}
    algo_override = overrides.get(algo_id, {}) if isinstance(overrides, dict) else {}
    if isinstance(algo_override, dict):
        merged.update(algo_override.get("params", {}))
    defaults = ALGORITHM_REGISTRY.get(algo_id, {}).get("default_params", {})
    for k, v in defaults.items():
        merged.setdefault(k, v)
    return merged


def _is_enabled(algo_id: str, config: dict[str, Any]) -> bool:
    overrides = config.get("algorithm_overrides", {})
    if isinstance(overrides, str):
        import json

        try:
            overrides = json.loads(overrides)
        except json.JSONDecodeError:
            overrides = {}
    if isinstance(overrides, dict) and algo_id in overrides:
        return bool(overrides[algo_id].get("enabled", True))
    return True


def list_algorithms(
    mode: str | None = None,
    config: dict[str, Any] | None = None,
    stats: dict[str, dict[str, Any]] | None = None,
) -> list[AlgorithmInfo]:
    config = config or {}
    stats = stats or {}
    results: list[AlgorithmInfo] = []
    if mode in (None, "without_ai"):
        for algo_id, meta in ALGORITHM_REGISTRY.items():
            st = stats.get(algo_id, {})
            from algorithm_metadata import enrich_algorithm_info

            info = enrich_algorithm_info(
                algo_id,
                {
                    "id": algo_id,
                    "name": meta["name"],
                    "mode": "without_ai",
                    "description": meta["description"],
                    "enabled": _is_enabled(algo_id, config),
                    "available": True,
                    "detection_type": meta.get("detection_type"),
                    "best_for": meta.get("best_for", []),
                    "detects": meta.get("detects", []),
                    "requires_reference": meta.get("requires_reference", True),
                    "default_params": meta.get("default_params", {}),
                    "avg_ms": st.get("avg_ms"),
                    "fail_rate": st.get("fail_rate"),
                    "false_positive_rate": st.get("false_positive_rate"),
                    "precision": st.get("precision"),
                    "recall": st.get("recall"),
                },
            )
            results.append(AlgorithmInfo(**info))
    if mode in (None, "with_ai", "combined"):
        from engines.with_ai.algorithm_registry import list_ai_algorithms

        results.extend(list_ai_algorithms(config=config, stats=stats))
    if mode in (None, "combined"):
        from engines.combined.fusion import list_combined_algorithms

        results.extend(list_combined_algorithms(config=config))
    return results


def run_algorithm(
    algorithm_id: str,
    reference: np.ndarray,
    frame: np.ndarray,
    config: dict[str, Any],
) -> DetectionResult:
    if algorithm_id in ALGORITHM_REGISTRY:
        if not _is_enabled(algorithm_id, config):
            meta = ALGORITHM_REGISTRY[algorithm_id]
            return DetectionResult(
                algorithm_id=algorithm_id,
                algorithm_name=meta["name"],
                verdict="ERROR",
                confidence=0.0,
                error_message="algorithm_disabled",
            )
        merged = _merge_params(config, algorithm_id)
        return ALGORITHM_REGISTRY[algorithm_id]["runner"](reference, frame, merged)
    from engines.combined.fusion import run_combined_algorithm

    combined = run_combined_algorithm(algorithm_id, reference, frame, config)
    if combined is not None:
        return combined
    from engines.with_ai.algorithm_registry import run_ai_algorithm

    return run_ai_algorithm(algorithm_id, reference, frame, config)
