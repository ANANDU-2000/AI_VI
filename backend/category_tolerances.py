"""Category-specific tolerance defaults and check toggles for golden profile inspection."""

from __future__ import annotations

CATEGORY_TOLERANCE_DEFAULTS: dict[str, dict] = {
    "Electronic Parts": {
        "contour_area_tolerance_pct": 3.0,
        "color_delta_e_max": 8.0,
        "min_defect_size_px": 12,
        "template_match_min": 0.85,
        "ssim_min": 0.92,
        "contour_iou_min": 0.90,
        "fusion_threshold": 0.65,
        "rule_weight": 0.6,
        "llm_weight": 0.4,
        "checks": ["surface_finish", "connector_count"],
    },
    "Automotive Parts": {
        "contour_area_tolerance_pct": 4.0,
        "color_delta_e_max": 10.0,
        "min_defect_size_px": 15,
        "template_match_min": 0.85,
        "ssim_min": 0.90,
        "contour_iou_min": 0.88,
        "fusion_threshold": 0.60,
        "rule_weight": 0.65,
        "llm_weight": 0.35,
        "checks": ["surface_coating", "bore_geometry"],
    },
    "Food": {
        "contour_area_tolerance_pct": 5.0,
        "color_delta_e_max": 12.0,
        "min_defect_size_px": 10,
        "template_match_min": 0.80,
        "ssim_min": 0.88,
        "contour_iou_min": 0.85,
        "fusion_threshold": 0.55,
        "rule_weight": 0.55,
        "llm_weight": 0.45,
        "checks": ["color_uniformity", "mold_spots"],
    },
    "Medical": {
        "contour_area_tolerance_pct": 2.0,
        "color_delta_e_max": 6.0,
        "min_defect_size_px": 8,
        "template_match_min": 0.88,
        "ssim_min": 0.94,
        "contour_iou_min": 0.92,
        "fusion_threshold": 0.70,
        "rule_weight": 0.7,
        "llm_weight": 0.3,
        "checks": ["seal_continuity", "label_presence", "foreign_object"],
    },
    "Building Materials": {
        "contour_area_tolerance_pct": 6.0,
        "color_delta_e_max": 14.0,
        "min_defect_size_px": 20,
        "template_match_min": 0.80,
        "ssim_min": 0.85,
        "contour_iou_min": 0.82,
        "fusion_threshold": 0.55,
        "rule_weight": 0.6,
        "llm_weight": 0.4,
        "checks": ["crack_detection", "texture_uniformity"],
    },
    "Raw Materials": {
        "contour_area_tolerance_pct": 5.0,
        "color_delta_e_max": 12.0,
        "min_defect_size_px": 15,
        "template_match_min": 0.82,
        "ssim_min": 0.87,
        "contour_iou_min": 0.85,
        "fusion_threshold": 0.58,
        "rule_weight": 0.55,
        "llm_weight": 0.45,
        "checks": ["color_uniformity", "weight_proxy"],
    },
    "Nonferrous Metals": {
        "contour_area_tolerance_pct": 4.0,
        "color_delta_e_max": 9.0,
        "min_defect_size_px": 14,
        "template_match_min": 0.85,
        "ssim_min": 0.90,
        "contour_iou_min": 0.88,
        "fusion_threshold": 0.62,
        "rule_weight": 0.65,
        "llm_weight": 0.35,
        "checks": ["surface_coating", "rust_detection"],
    },
}

DEFAULT_TOLERANCE = {
    "contour_area_tolerance_pct": 5.0,
    "color_delta_e_max": 10.0,
    "min_defect_size_px": 12,
    "template_match_min": 0.85,
    "ssim_min": 0.90,
    "contour_iou_min": 0.88,
    "fusion_threshold": 0.60,
    "rule_weight": 0.6,
    "llm_weight": 0.4,
    "checks": [],
}

CHECK_LABELS: dict[str, str] = {
    "surface_finish": "Check surface finish",
    "connector_count": "Check connector pin count",
    "surface_coating": "Check surface coating",
    "bore_geometry": "Check bore geometry",
    "color_uniformity": "Check color uniformity",
    "mold_spots": "Detect mold spots",
    "seal_continuity": "Check seal continuity",
    "label_presence": "Check label presence",
    "foreign_object": "Foreign object detection",
    "crack_detection": "Crack detection",
    "texture_uniformity": "Texture uniformity",
    "weight_proxy": "Weight proxy (pixel area)",
    "rust_detection": "Rust / corrosion detection",
}


def get_tolerance_defaults(category_name: str) -> dict:
    base = dict(DEFAULT_TOLERANCE)
    overrides = CATEGORY_TOLERANCE_DEFAULTS.get(category_name, {})
    base.update({k: v for k, v in overrides.items() if k != "checks"})
    return base


def get_category_checks(category_name: str) -> list[str]:
    overrides = CATEGORY_TOLERANCE_DEFAULTS.get(category_name, {})
    return list(overrides.get("checks", []))


def default_category_checks_json(category_name: str) -> dict[str, bool]:
    return {check: True for check in get_category_checks(category_name)}
