import json
from typing import Any

import numpy as np

from engines.without_ai.algorithm_registry import ALGORITHM_REGISTRY, run_algorithm
from models.detection_result import DetectionResult
from models.session import AlgorithmInfo

ACTIVE_MODEL_MAP = {
    "openai": "openai_vision",
    "gemini": "gemini_vision",
    "local": "deep_learning",
}

AI_REGISTRY: dict[str, dict[str, Any]] = {
    "yolov8": {
        "name": "YOLOv8 Defect Detector",
        "description": "Real-time bounding box defect detection (YOLOv8 ONNX)",
        "detection_type": "object_detection",
        "best_for": ["any"],
        "detects": ["scratch", "crack", "dent", "dirt"],
        "default_params": {"confidence_threshold": 0.5},
        "requires_model": "onnx",
        "runner_module": "yolo",
    },
    "yolov8n": {
        "name": "YOLOv8n (Nano)",
        "description": "Lightweight YOLOv8n ONNX detector",
        "detection_type": "object_detection",
        "best_for": ["any"],
        "detects": ["scratch", "crack", "dent"],
        "default_params": {"confidence_threshold": 0.5},
        "requires_model": "onnx",
        "runner_module": "yolo",
    },
    "yolov8s": {
        "name": "YOLOv8s (Small)",
        "description": "YOLOv8s ONNX detector",
        "detection_type": "object_detection",
        "best_for": ["any"],
        "detects": ["scratch", "crack", "dent", "dirt"],
        "default_params": {"confidence_threshold": 0.5},
        "requires_model": "onnx",
        "runner_module": "yolo",
    },
    "resnet_classifier": {
        "name": "ResNet Anomaly Classifier",
        "description": "Binary PASS/FAIL classification via ResNet-18 ONNX",
        "detection_type": "classification",
        "best_for": ["pass_fail_products"],
        "detects": ["defect", "normal"],
        "default_params": {"confidence_threshold": 0.5},
        "requires_model": "onnx",
    },
    "efficientnet": {
        "name": "EfficientNet Defect Classifier",
        "description": "Multi-class defect classification via EfficientNet-B0",
        "detection_type": "classification",
        "best_for": ["multi_defect_types"],
        "detects": ["scratch", "crack", "dent", "dirt", "other"],
        "default_params": {"confidence_threshold": 0.5},
        "requires_model": "onnx",
    },
    "autoencoder": {
        "name": "Autoencoder Anomaly Detection",
        "description": "Unsupervised anomaly via reconstruction error",
        "detection_type": "anomaly",
        "best_for": ["unknown_defect_types"],
        "detects": ["anomaly"],
        "default_params": {"reconstruction_threshold": 0.05},
        "requires_model": "onnx",
    },
    "unet_segmentation": {
        "name": "U-Net Defect Segmentation",
        "description": "Pixel-level segmentation of defect regions",
        "detection_type": "segmentation",
        "best_for": ["precise_defect_area"],
        "detects": ["defect_region"],
        "default_params": {"confidence_threshold": 0.5},
        "requires_model": "onnx",
    },
    "patchcore": {
        "name": "PatchCore (Memory Bank)",
        "description": "Nearest-neighbor anomaly scoring with WideResNet-50 features",
        "detection_type": "anomaly",
        "best_for": ["low_data", "unlabeled_defects"],
        "detects": ["anomaly"],
        "default_params": {"score_threshold": 0.5},
        "requires_model": "onnx",
    },
    "cutpaste": {
        "name": "CutPaste / SimpleNet",
        "description": "Self-supervised anomaly from normal images only",
        "detection_type": "anomaly",
        "best_for": ["normal_only_training"],
        "detects": ["anomaly"],
        "default_params": {"score_threshold": 0.5},
        "requires_model": "onnx",
    },
    "openai_vision": {
        "name": "GPT-4o Vision",
        "description": "Natural language defect analysis via OpenAI Vision API",
        "detection_type": "llm_vision",
        "best_for": ["unknown_defects", "explanation_needed"],
        "detects": ["any"],
        "default_params": {},
        "requires_model": "api_key",
        "runner_module": "openai_vision",
    },
    "gemini_vision": {
        "name": "Gemini 1.5 Pro Vision",
        "description": "Natural language defect analysis via Google Gemini Vision API",
        "detection_type": "llm_vision",
        "best_for": ["unknown_defects", "explanation_needed"],
        "detects": ["any"],
        "default_params": {},
        "requires_model": "api_key",
        "runner_module": "gemini_vision",
    },
    "deep_learning": {
        "name": "Local ONNX/PyTorch Model",
        "description": "Generic local deep learning model from Admin settings",
        "detection_type": "deep_learning",
        "best_for": ["on_premise"],
        "detects": ["any"],
        "default_params": {"confidence_threshold": 0.5},
        "requires_model": "onnx_path",
        "runner_module": "deep_learning",
    },
    "llm_reasoning": {
        "name": "LLM Quality Reasoning",
        "description": "Post-detection severity and action reasoning layer",
        "detection_type": "reasoning",
        "best_for": ["post_process"],
        "detects": ["severity", "recommended_action"],
        "default_params": {},
        "requires_model": "api_key",
        "runner_module": "llm_reasoning",
    },
    "rf_detr": {
        "name": "RF-DETR Segmentation (Roboflow, 2025)",
        "description": "State-of-art detection transformer with instance segmentation. DINOv2 backbone.",
        "detection_type": "segmentation",
        "best_for": ["all"],
        "detects": ["scratch", "crack", "dent", "dirt", "foreign_object"],
        "default_params": {"confidence_threshold": 0.5},
        "requires_model": "onnx",
    },
}


def _ai_available(config: dict[str, Any], algorithm_id: str) -> bool:
    import os

    meta = AI_REGISTRY.get(algorithm_id, {})
    req = meta.get("requires_model")
    if req == "api_key":
        if algorithm_id in ("openai_vision", "llm_reasoning"):
            return bool(config.get("openai_api_key"))
        if algorithm_id == "gemini_vision":
            return bool(config.get("gemini_api_key"))
        return bool(config.get("openai_api_key") or config.get("gemini_api_key"))
    if req in ("onnx", "onnx_path"):
        path = config.get("local_model_path", "")
        if algorithm_id == "deep_learning":
            return bool(path and os.path.exists(path))
        return bool(path and os.path.exists(path))
    return False


def _is_active_model(config: dict[str, Any], algorithm_id: str) -> bool:
    if algorithm_id in ("yolov8", "yolov8n", "yolov8s", "resnet_classifier", "efficientnet", "autoencoder", "unet_segmentation", "patchcore", "cutpaste", "rf_detr"):
        return config.get("active_model") == "local" and _ai_available(config, "deep_learning")
    active = config.get("active_model", "openai")
    mapped = ACTIVE_MODEL_MAP.get(active, "openai_vision")
    if algorithm_id == "llm_reasoning":
        return bool(config.get("openai_api_key") or config.get("gemini_api_key"))
    if algorithm_id in ("openai_vision", "gemini_vision", "deep_learning"):
        return algorithm_id == mapped and _ai_available(config, algorithm_id)
    return _ai_available(config, algorithm_id)


def list_ai_algorithms(
    config: dict[str, Any] | None = None,
    stats: dict[str, dict[str, Any]] | None = None,
) -> list[AlgorithmInfo]:
    config = config or {}
    stats = stats or {}
    results: list[AlgorithmInfo] = []
    for algo_id, meta in AI_REGISTRY.items():
        credentialed = _ai_available(config, algo_id)
        is_active = _is_active_model(config, algo_id)
        if algo_id == "llm_reasoning":
            available = credentialed
        elif algo_id in ("yolov8", "yolov8n", "yolov8s", "resnet_classifier", "efficientnet", "autoencoder", "unet_segmentation", "patchcore", "cutpaste", "rf_detr"):
            available = credentialed and config.get("active_model") == "local"
        else:
            available = credentialed and is_active
        st = stats.get(algo_id, {})
        from algorithm_metadata import enrich_algorithm_info

        info = enrich_algorithm_info(
            algo_id,
            {
                "id": algo_id,
                "name": meta["name"],
                "mode": "with_ai",
                "description": meta["description"],
                "enabled": available,
                "available": available,
                "detection_type": meta.get("detection_type"),
                "best_for": meta.get("best_for", []),
                "detects": meta.get("detects", []),
                "requires_reference": True,
                "default_params": meta.get("default_params", {}),
                "avg_ms": st.get("avg_ms"),
                "fail_rate": st.get("fail_rate"),
                "false_positive_rate": st.get("false_positive_rate"),
                "precision": st.get("precision"),
                "recall": st.get("recall"),
            },
        )
        results.append(AlgorithmInfo(**info))
    return results


def run_ai_algorithm(
    algorithm_id: str,
    reference: np.ndarray,
    frame: np.ndarray,
    config: dict[str, Any],
) -> DetectionResult:
    meta = AI_REGISTRY.get(algorithm_id)
    if not meta:
        return DetectionResult(
            algorithm_id=algorithm_id,
            algorithm_name=algorithm_id,
            mode="with_ai",
            verdict="ERROR",
            confidence=0.0,
            error_message=f"Unknown AI algorithm: {algorithm_id}",
        )
    if not _is_active_model(config, algorithm_id) and algorithm_id not in ("llm_reasoning",):
        if algorithm_id in ("yolov8", "yolov8n", "yolov8s", "resnet_classifier", "efficientnet", "autoencoder", "unet_segmentation", "patchcore", "cutpaste", "rf_detr"):
            if config.get("active_model") != "local":
                return DetectionResult(
                    algorithm_id=algorithm_id,
                    algorithm_name=meta["name"],
                    mode="with_ai",
                    verdict="ERROR",
                    confidence=0.0,
                    error_message="Set active_model=local in Admin and provide ONNX model path",
                )
        elif algorithm_id in ("openai_vision", "gemini_vision", "deep_learning"):
            return DetectionResult(
                algorithm_id=algorithm_id,
                algorithm_name=meta["name"],
                mode="with_ai",
                verdict="ERROR",
                confidence=0.0,
                error_message="Algorithm not active — configure in Admin",
                parameters={"error_code": "OPENAI_KEY_MISSING" if algorithm_id == "openai_vision" and not config.get("openai_api_key") else "NOT_CONFIGURED"},
            )
    module = meta.get("runner_module")
    if module == "openai_vision":
        from engines.with_ai.openai_vision import run_openai_vision

        result = run_openai_vision(reference, frame, config)
    elif module == "gemini_vision":
        from engines.with_ai.gemini_vision import run_gemini_vision

        result = run_gemini_vision(reference, frame, config)
    elif module == "deep_learning":
        from engines.with_ai.deep_learning import run_deep_learning

        result = run_deep_learning(reference, frame, config)
    elif module == "llm_reasoning":
        from engines.with_ai.llm_reasoning import run_llm_reasoning

        result = run_llm_reasoning(reference, frame, config)
    elif meta.get("requires_model") == "onnx":
        from engines.with_ai.runners.model_registry import get_runner

        cfg = dict(config)
        cfg["model_variant"] = algorithm_id
        runner = get_runner(algorithm_id)
        if runner:
            result = runner(reference, frame, cfg)
        else:
            from engines.with_ai.deep_learning import run_deep_learning

            result = run_deep_learning(reference, frame, cfg)
            result.parameters["runner_fallback"] = True
    else:
        return DetectionResult(
            algorithm_id=algorithm_id,
            algorithm_name=meta["name"],
            mode="with_ai",
            verdict="ERROR",
            confidence=0.0,
            error_message="Not configured",
        )
    result.algorithm_id = algorithm_id
    result.algorithm_name = meta["name"]
    result.mode = "with_ai"
    return result
