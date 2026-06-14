"""Honest algorithm catalog — implementation_status and sourced metadata only."""

from __future__ import annotations

from typing import Any

from engines.without_ai.algorithm_registry import ALGORITHM_REGISTRY

ImplementationStatus = str  # live | requires_model | requires_api_key | planned

FAMILIES = (
    "rule_based",
    "object_detection",
    "anomaly_detection",
    "classification",
    "segmentation",
    "multimodal",
    "fusion",
)

_LIVE_RULE = {k: "live" for k in ALGORITHM_REGISTRY.keys()}

_CATALOG_EXTRA: dict[str, dict[str, Any]] = {
  "sift": {"family": "rule_based", "implementation_status": "live", "name": "SIFT Feature Matching", "license": "OpenCV (patent expired)", "docs_url": "https://docs.opencv.org/4.x/da/df5/tutorial_py_sift_intro.html", "github_url": "https://github.com/opencv/opencv", "supported_defects": ["misalignment", "missing_part"], "pros": ["Scale invariant"], "cons": ["Slower than ORB"], "limitations": ["Requires sufficient texture"]},
  "surf": {"family": "rule_based", "implementation_status": "live", "name": "SURF", "license": "OpenCV (non-free module)", "docs_url": "https://docs.opencv.org/", "supported_defects": ["texture"], "limitations": ["Requires opencv-contrib for SURF"]},
  "akaze": {"family": "rule_based", "implementation_status": "live", "name": "AKAZE", "license": "BSD", "docs_url": "https://docs.opencv.org/4.x/db/d70/tutorial_akaze_matching.html", "supported_defects": ["alignment"], "limitations": []},
  "brisk": {"family": "rule_based", "implementation_status": "live", "name": "BRISK", "license": "BSD", "docs_url": "https://docs.opencv.org/", "limitations": []},
  "yolov11": {"family": "object_detection", "implementation_status": "planned", "name": "YOLOv11", "license": "AGPL-3.0", "docs_url": "https://docs.ultralytics.com/", "github_url": "https://github.com/ultralytics/ultralytics", "published_benchmark": {"metric": "mAP@0.5", "range": [0.85, 0.92], "source": "Ultralytics docs", "note": "Requires ONNX export"}},
  "faster_rcnn": {"family": "object_detection", "implementation_status": "planned", "name": "Faster R-CNN", "license": "MIT", "docs_url": "https://github.com/rbgirshick/py-faster-rcnn", "limitations": ["Not implemented"]},
  "mask_rcnn": {"family": "object_detection", "implementation_status": "planned", "name": "Mask R-CNN", "license": "MIT", "docs_url": "https://github.com/matterport/Mask_RCNN", "limitations": ["Not implemented"]},
  "detectron2": {"family": "object_detection", "implementation_status": "planned", "name": "Detectron2", "license": "Apache 2.0", "docs_url": "https://github.com/facebookresearch/detectron2", "limitations": ["Not implemented"]},
  "padim": {"family": "anomaly_detection", "implementation_status": "planned", "name": "PaDiM", "license": "MIT", "paper_url": "https://arxiv.org/abs/2011.08785", "limitations": ["Not implemented"]},
  "efficientad": {"family": "anomaly_detection", "implementation_status": "planned", "name": "EfficientAD", "license": "Research", "limitations": ["Not implemented"]},
  "fastflow": {"family": "anomaly_detection", "implementation_status": "planned", "name": "FastFlow", "license": "Apache 2.0", "limitations": ["Not implemented"]},
  "draem": {"family": "anomaly_detection", "implementation_status": "planned", "name": "DRAEM", "license": "MIT", "limitations": ["Not implemented"]},
  "reverse_distillation": {"family": "anomaly_detection", "implementation_status": "planned", "name": "Reverse Distillation", "license": "Research", "limitations": ["Not implemented"]},
  "convnext": {"family": "classification", "implementation_status": "planned", "name": "ConvNeXt", "license": "BSD", "docs_url": "https://github.com/facebookresearch/ConvNeXt", "limitations": ["Not implemented"]},
  "vit": {"family": "classification", "implementation_status": "planned", "name": "Vision Transformer", "license": "Apache 2.0", "limitations": ["Not implemented"]},
  "sam": {"family": "segmentation", "implementation_status": "planned", "name": "SAM", "license": "Apache 2.0", "docs_url": "https://github.com/facebookresearch/segment-anything", "limitations": ["Not implemented"]},
  "fastsam": {"family": "segmentation", "implementation_status": "planned", "name": "FastSAM", "license": "AGPL-3.0", "limitations": ["Not implemented"]},
  "mobilesam": {"family": "segmentation", "implementation_status": "planned", "name": "MobileSAM", "license": "Apache 2.0", "limitations": ["Not implemented"]},
  "deeplabv3": {"family": "segmentation", "implementation_status": "planned", "name": "DeepLabV3", "license": "Apache 2.0", "limitations": ["Not implemented"]},
  "claude_vision": {"family": "multimodal", "implementation_status": "planned", "name": "Claude Vision", "license": "Commercial", "docs_url": "https://docs.anthropic.com/", "limitations": ["Not implemented"]},
  "llm_explain": {"family": "multimodal", "implementation_status": "requires_api_key", "name": "LLM Explain (Advisory)", "license": "Commercial", "description": "Explains fusion verdict — does NOT decide PASS/FAIL", "supported_defects": [], "limitations": ["Advisory only"]},
}

_STATUS_OVERRIDES: dict[str, str] = {
    **{k: "live" for k in ALGORITHM_REGISTRY},
    "yolov8": "requires_model",
    "yolov8n": "requires_model",
    "yolov8s": "requires_model",
    "resnet_classifier": "requires_model",
    "efficientnet": "requires_model",
    "autoencoder": "requires_model",
    "unet_segmentation": "requires_model",
    "patchcore": "requires_model",
    "cutpaste": "requires_model",
    "rf_detr": "requires_model",
    "deep_learning": "requires_model",
    "openai_vision": "requires_api_key",
    "gemini_vision": "requires_api_key",
    "llm_reasoning": "requires_api_key",
    "combined_majority": "live",
    "combined_any_fail": "live",
    "combined_all_fail": "live",
    "combined_weighted": "live",
    "sift": "live",
    "surf": "live",
    "akaze": "live",
    "brisk": "live",
}


def get_implementation_status(algo_id: str) -> str:
    if algo_id in _STATUS_OVERRIDES:
        return _STATUS_OVERRIDES[algo_id]
    if algo_id in _CATALOG_EXTRA:
        return _CATALOG_EXTRA[algo_id].get("implementation_status", "planned")
    if algo_id in ALGORITHM_REGISTRY:
        return "live"
    return "planned"


def get_catalog_entry(algo_id: str, registry_meta: dict[str, Any] | None = None) -> dict[str, Any]:
    extra = _CATALOG_EXTRA.get(algo_id, {})
    reg = registry_meta or {}
    status = get_implementation_status(algo_id)
    entry: dict[str, Any] = {
        "id": algo_id,
        "name": extra.get("name") or reg.get("name", algo_id),
        "family": extra.get("family") or _family_for(algo_id, reg),
        "implementation_status": status,
        "description": extra.get("description") or reg.get("description", ""),
        "license": extra.get("license"),
        "docs_url": extra.get("docs_url"),
        "paper_url": extra.get("paper_url"),
        "github_url": extra.get("github_url"),
        "supported_defects": extra.get("supported_defects") or reg.get("detects", []),
        "hardware": extra.get("hardware") or {"gpu_required": reg.get("requires_gpu", False), "ram_mb": reg.get("ram_mb")},
        "pros": extra.get("pros", []),
        "cons": extra.get("cons", []),
        "limitations": extra.get("limitations", []),
        "published_benchmark": extra.get("published_benchmark"),
        "measured_stats": None,
        "pipeline_stage": extra.get("pipeline_stage"),
        "weights_source": extra.get("weights_source"),
        "training_dataset": extra.get("training_dataset"),
        "known_bias": extra.get("known_bias"),
        "mitigation": extra.get("mitigation"),
    }
    return entry


def _family_for(algo_id: str, reg: dict[str, Any]) -> str:
    dt = reg.get("detection_type", "")
    if dt == "object_detection":
        return "object_detection"
    if dt == "anomaly":
        return "anomaly_detection"
    if dt == "classification":
        return "classification"
    if dt == "segmentation":
        return "segmentation"
    if dt == "fusion":
        return "fusion"
    if algo_id in ("openai_vision", "gemini_vision", "llm_explain", "claude_vision"):
        return "multimodal"
    return "rule_based"


def list_catalog_entries(all_registry_ids: list[str]) -> list[dict[str, Any]]:
    ids = set(all_registry_ids) | set(_CATALOG_EXTRA.keys())
    return [get_catalog_entry(aid) for aid in sorted(ids)]


def filter_catalog(
    entries: list[dict[str, Any]],
    family: str | None = None,
    implementation_status: str | None = None,
    defect_type: str | None = None,
    search: str | None = None,
    gpu_required: bool | None = None,
) -> list[dict[str, Any]]:
    out = entries
    if family:
        out = [e for e in out if e.get("family") == family]
    if implementation_status:
        out = [e for e in out if e.get("implementation_status") == implementation_status]
    if defect_type:
        out = [e for e in out if defect_type.lower() in [d.lower() for d in e.get("supported_defects", [])]]
    if search:
        q = search.lower()
        out = [e for e in out if q in e.get("name", "").lower() or q in e.get("id", "").lower()]
    if gpu_required is not None:
        out = [e for e in out if (e.get("hardware") or {}).get("gpu_required") == gpu_required]
    return out
