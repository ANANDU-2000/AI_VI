"""Maps algorithm_id to dedicated runner functions."""

from __future__ import annotations

from collections.abc import Callable
from typing import Any

import numpy as np

from models.detection_result import DetectionResult

YOLO_IDS = frozenset({"yolov8", "yolov8n", "yolov8s", "rf_detr"})
PATCHCORE_IDS = frozenset({"patchcore", "cutpaste"})
UNET_IDS = frozenset({"unet_segmentation"})
CLASSIFIER_IDS = frozenset({"resnet_classifier", "efficientnet", "autoencoder", "deep_learning"})


def get_runner(algorithm_id: str) -> Callable[[np.ndarray, np.ndarray, dict[str, Any]], DetectionResult] | None:
    if algorithm_id in YOLO_IDS:
        from engines.with_ai.runners.yolo_runner import run_yolo

        return run_yolo
    if algorithm_id in PATCHCORE_IDS:
        from engines.with_ai.runners.patchcore_runner import run_patchcore

        return run_patchcore
    if algorithm_id in UNET_IDS:
        from engines.with_ai.runners.unet_runner import run_unet

        return run_unet
    if algorithm_id in CLASSIFIER_IDS:
        from engines.with_ai.runners.classifier_runner import run_classifier

        return run_classifier
    return None
