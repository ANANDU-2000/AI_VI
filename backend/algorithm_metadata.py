"""Supplemental benchmark metadata for algorithm registry display."""

from typing import Any

BIAS_DEFAULTS: dict[str, str] = {
    "weights_source": "Pretrained / rule-based (no learned weights)",
    "training_dataset": "General industrial inspection benchmarks",
    "known_bias": "Performance varies with lighting and camera angle",
    "mitigation": "Consistent lighting, fixed camera position, color normalization",
    "pipeline_stage": "Detection → Verdict → Ticket",
}

ALGORITHM_METADATA: dict[str, dict[str, Any]] = {
    "ssim": {
        "license": "BSD (scikit-image)",
        "requires_gpu": False,
        "ram_mb": 50,
        "speed_ms": "~5ms",
        "precision_range": [0.78, 0.85],
        "recall_range": [0.70, 0.80],
    },
    "pixel_diff": {
        "license": "OpenCV (Apache 2)",
        "requires_gpu": False,
        "ram_mb": 30,
        "speed_ms": "~3ms",
        "precision_range": [0.70, 0.78],
        "recall_range": [0.65, 0.75],
    },
    "canny_edge": {
        "license": "OpenCV (Apache 2)",
        "requires_gpu": False,
        "ram_mb": 20,
        "speed_ms": "~4ms",
        "precision_range": [0.75, 0.82],
        "recall_range": [0.68, 0.77],
    },
    "contour_analysis": {
        "license": "OpenCV (Apache 2)",
        "requires_gpu": False,
        "ram_mb": 25,
        "speed_ms": "~6ms",
        "precision_range": [0.72, 0.80],
        "recall_range": [0.66, 0.74],
    },
    "orb_align": {
        "license": "OpenCV (Apache 2)",
        "requires_gpu": False,
        "ram_mb": 40,
        "speed_ms": "~15ms",
        "precision_range": [0.65, 0.72],
        "recall_range": [0.60, 0.70],
    },
    "blob_detection": {
        "license": "OpenCV (Apache 2)",
        "requires_gpu": False,
        "ram_mb": 20,
        "speed_ms": "~3ms",
        "precision_range": [0.68, 0.76],
        "recall_range": [0.63, 0.72],
    },
    "template_match": {
        "license": "OpenCV (Apache 2)",
        "requires_gpu": False,
        "ram_mb": 30,
        "speed_ms": "~8ms",
        "precision_range": [0.74, 0.81],
        "recall_range": [0.67, 0.75],
    },
    "histogram_anomaly": {
        "license": "OpenCV (Apache 2)",
        "requires_gpu": False,
        "ram_mb": 15,
        "speed_ms": "~2ms",
        "precision_range": [0.62, 0.70],
        "recall_range": [0.55, 0.65],
    },
    "hough_transform": {
        "license": "OpenCV (Apache 2)",
        "requires_gpu": False,
        "ram_mb": 20,
        "speed_ms": "~5ms",
        "precision_range": [0.70, 0.78],
        "recall_range": [0.63, 0.71],
    },
    "texture_lbp": {
        "license": "scikit-image (BSD)",
        "requires_gpu": False,
        "ram_mb": 30,
        "speed_ms": "~10ms",
        "precision_range": [0.71, 0.79],
        "recall_range": [0.64, 0.73],
    },
    "color_hsv": {
        "license": "OpenCV (Apache 2)",
        "requires_gpu": False,
        "ram_mb": 15,
        "speed_ms": "~3ms",
        "precision_range": [0.67, 0.74],
        "recall_range": [0.60, 0.69],
    },
    "morphological": {
        "license": "OpenCV (Apache 2)",
        "requires_gpu": False,
        "ram_mb": 10,
        "speed_ms": "~2ms",
        "precision_range": None,
        "recall_range": None,
    },
    "connected_components": {
        "license": "OpenCV (Apache 2)",
        "requires_gpu": False,
        "ram_mb": 20,
        "speed_ms": "~3ms",
        "precision_range": None,
        "recall_range": None,
    },
    "roi_inspection": {
        "license": "OpenCV (Apache 2)",
        "requires_gpu": False,
        "ram_mb": 20,
        "speed_ms": "~4ms",
        "precision_range": [0.73, 0.80],
        "recall_range": [0.66, 0.74],
    },
    "rule_pipeline": {
        "license": "OpenCV (Apache 2)",
        "requires_gpu": False,
        "ram_mb": 50,
        "speed_ms": "~20ms",
        "precision_range": [0.75, 0.82],
        "recall_range": [0.70, 0.78],
        "weights_source": "Hand-tuned OpenCV thresholds (SSIM, Canny, contour)",
        "training_dataset": "MVTec AD / custom golden-reference pairs",
        "known_bias": "Sensitive to alignment and lighting drift vs reference",
        "mitigation": "ORB alignment + consistent lighting + ROI masks",
        "pipeline_stage": "Rule fusion → Verdict → Ticket",
    },
    "yolov8": {
        "license": "AGPL-3.0 (Ultralytics)",
        "requires_gpu": False,
        "ram_mb": 200,
        "speed_ms": "15–30ms CPU",
        "map_50": [0.82, 0.88],
        "recall_range": [0.80, 0.87],
        "weights_source": "Ultralytics YOLOv8 pretrained COCO",
        "training_dataset": "COCO + fine-tuned defect dataset",
        "known_bias": "Small defects below 32px may be missed",
        "mitigation": "Higher resolution input + domain fine-tuning",
        "pipeline_stage": "Detection → NMS → Verdict → Ticket",
    },
    "yolov8n": {
        "license": "AGPL-3.0 (Ultralytics)",
        "requires_gpu": False,
        "ram_mb": 200,
        "speed_ms": "15–30ms CPU",
        "map_50": [0.82, 0.88],
        "recall_range": [0.80, 0.87],
    },
    "yolov8s": {
        "license": "AGPL-3.0",
        "requires_gpu": False,
        "ram_mb": 400,
        "speed_ms": "30–60ms CPU",
        "map_50": [0.85, 0.91],
        "recall_range": [0.83, 0.90],
    },
    "efficientnet": {
        "license": "Apache 2.0",
        "requires_gpu": False,
        "ram_mb": 300,
        "speed_ms": "20–40ms CPU",
        "precision_range": [0.86, 0.92],
        "recall_range": [0.84, 0.91],
    },
    "resnet_classifier": {
        "license": "BSD",
        "requires_gpu": False,
        "ram_mb": 250,
        "speed_ms": "15–30ms CPU",
        "precision_range": [0.83, 0.89],
        "recall_range": [0.81, 0.88],
    },
    "autoencoder": {
        "license": "MIT (custom)",
        "requires_gpu": False,
        "ram_mb": 150,
        "speed_ms": "25–50ms CPU",
        "precision_range": [0.78, 0.85],
        "recall_range": [0.80, 0.88],
    },
    "patchcore": {
        "license": "Apache 2.0",
        "requires_gpu": False,
        "ram_mb": 1024,
        "speed_ms": "50–100ms CPU",
        "precision_range": [0.88, 0.95],
        "recall_range": [0.86, 0.94],
    },
    "unet_segmentation": {
        "license": "MIT",
        "requires_gpu": False,
        "ram_mb": 500,
        "speed_ms": "40–80ms CPU",
        "precision_range": [0.84, 0.90],
        "recall_range": [0.82, 0.89],
    },
    "openai_vision": {
        "license": "Commercial (OpenAI)",
        "requires_gpu": None,
        "ram_mb": None,
        "speed_ms": "1–3 sec",
        "precision_range": [0.85, 0.95],
        "recall_range": [0.82, 0.92],
        "weights_source": "GPT-4o multimodal (OpenAI cloud)",
        "training_dataset": "Large-scale web + vision corpora (proprietary)",
        "known_bias": "Subtle texture defects; reflective metals under variable lighting",
        "mitigation": "Golden reference comparison + category-specific defect list in prompt",
        "pipeline_stage": "LLM vision → JSON parse → Bbox overlay → Ticket",
    },
    "gemini_vision": {
        "license": "Commercial (Google)",
        "requires_gpu": None,
        "ram_mb": None,
        "speed_ms": "1–4 sec",
        "precision_range": [0.83, 0.93],
        "recall_range": [0.80, 0.90],
    },
    "rf_detr": {
        "license": "Apache 2.0 (DINOv2 backbone)",
        "requires_gpu": True,
        "ram_mb": 800,
        "speed_ms": "20–60ms ONNX",
        "map_50": [0.90, 0.96],
        "recall_range": [0.88, 0.95],
        "note": "Export from Roboflow as ONNX for local inference",
    },
    "combined_majority": {
        "license": "Open Source",
        "requires_gpu": False,
        "ram_mb": 100,
        "speed_ms": "varies",
    },
    "combined_weighted": {
        "license": "Open Source",
        "requires_gpu": False,
        "ram_mb": 100,
        "speed_ms": "varies",
    },
    "combined_any_fail": {
        "license": "Open Source",
        "requires_gpu": False,
        "ram_mb": 100,
        "speed_ms": "varies",
    },
}


def enrich_algorithm_info(algo_id: str, info_kwargs: dict[str, Any]) -> dict[str, Any]:
    meta = {**BIAS_DEFAULTS, **ALGORITHM_METADATA.get(algo_id, {})}
    for key, val in meta.items():
        if key not in info_kwargs or info_kwargs.get(key) is None:
            info_kwargs[key] = val
    # Do not inject published benchmark midpoints as live precision/recall metrics
    if meta.get("speed_ms") and info_kwargs.get("avg_ms") is None:
        speed = meta["speed_ms"]
        if isinstance(speed, str) and speed.replace("~", "").replace("ms", "").split("–")[0].isdigit():
            info_kwargs["avg_ms"] = float(speed.replace("~", "").replace("ms", "").split("–")[0])
        elif isinstance(speed, str) and "~" in speed:
            try:
                info_kwargs["avg_ms"] = float(speed.replace("~", "").replace("ms", "").strip())
            except ValueError:
                pass
    return info_kwargs
