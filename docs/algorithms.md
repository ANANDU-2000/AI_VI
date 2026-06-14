# AIVI Algorithm Reference

Complete algorithm catalog for the AI Visual Inspection System. The backend registry lives in `backend/engines/without_ai/algorithm_registry.py`, `backend/engines/with_ai/algorithm_registry.py`, and `backend/engines/combined/fusion.py`.

---

## A. Without AI — Rule-Based / Classical CV (15 core + helpers)

| # | Name | ID | Detection Type | Best For |
|---|------|-----|----------------|----------|
| 1 | Canny Edge Detection | `canny_edge` | Edge / crack / scratch | Metal parts, precision components |
| 2 | Contour Analysis | `contour_analysis` | Shape / dimensional | Machined components |
| 3 | Thresholding (Otsu) | `threshold_otsu` | Surface defects | Flat surfaces |
| 3b | Thresholding (Adaptive) | `threshold_adaptive` | Variable lighting surfaces | Flat surfaces |
| 4 | Morphological Operations | `morphological` | Noise / small defects | Pre-processing |
| 5 | Blob Detection | `blob_detection` | Pits, holes, bubbles | PCB, precision metal |
| 6 | Template Matching | `template_match` | Fixed geometry | PCB, rigid assemblies |
| 7 | Histogram Anomaly | `histogram_anomaly` | Color / brightness | Coating, finish |
| 8 | SSIM | `ssim` | Structural deviation | Any product with reference |
| 9 | Background Subtraction | `background_subtraction` | Foreground change | Conveyor / video |
| 10 | Hough Transform | `hough_transform` | Straightness / circles | Machined / round parts |
| 11 | Texture (LBP) | `texture_lbp` | Surface texture | Cast metal, paint |
| 11b | Texture (GLCM) | `texture_glcm` | Roughness anomaly | Cast metal, paint |
| 12 | Color HSV Masking | `color_hsv` | Discoloration / rust | Metal, painted surfaces |
| 13 | Pixel Difference | `pixel_diff` | Quick reference diff | Any with reference |
| 14 | Connected Components | `connected_components` | Region measurement | Post-processing |
| 15 | ROI Inspection | `roi_inspection` | Zone-specific checks | Precision parts |

**Additional helpers:** `orb_align`, `color_hist`, `canny_contour`, `rule_pipeline` (default combined classical pipeline).

---

## B. With AI — Deep Learning (local ONNX)

| # | Name | ID | Architecture | Best For |
|---|------|-----|--------------|----------|
| 16 | YOLOv8 Defect Detector | `yolov8` | YOLOv8n/s ONNX | Real-time bbox detection |
| 17 | ResNet Classifier | `resnet_classifier` | ResNet-18 ONNX | Binary PASS/FAIL |
| 18 | EfficientNet Classifier | `efficientnet` | EfficientNet-B0 | Multi-class defects |
| 19 | Autoencoder Anomaly | `autoencoder` | Conv autoencoder | Unknown defect types |
| 20 | U-Net Segmentation | `unet_segmentation` | U-Net ONNX | Pixel-level defects |
| 21 | PatchCore | `patchcore` | WideResNet-50 features | Low-data anomaly |
| 22 | CutPaste / SimpleNet | `cutpaste` | Lightweight self-supervised | Normal-only training |

Requires **Admin → active_model = local** and a valid ONNX path.

---

## C. With AI — Vision LLM (API)

| # | Name | ID | API | When to Use |
|---|------|-----|-----|-------------|
| 23 | GPT-4o Vision | `openai_vision` | OpenAI | Unknown defects, explanations |
| 24 | Gemini Vision | `gemini_vision` | Google AI | Alternative to OpenAI |
| 25 | LLM Quality Reasoning | `llm_reasoning` | GPT/Gemini | Post-detection severity reasoning |
| — | Local ONNX (generic) | `deep_learning` | Local file | On-premise custom model |

**LLM JSON prompt template** (used by vision engines):

```json
{
  "result": "PASS or FAIL",
  "defect_detected": true,
  "defect_type": "scratch | crack | dent | dirt | dimensional_error | discoloration | none",
  "defect_location": "description",
  "confidence": 0.0,
  "severity": "HIGH | MEDIUM | LOW",
  "reasoning": "brief explanation"
}
```

---

## D. Combined Mode — Fusion Strategies

| ID | Strategy | Behavior |
|----|----------|----------|
| `combined_majority` | MAJORITY_VOTE | FAIL if 2 of 3 modes say FAIL |
| `combined_any_fail` | ANY_FAIL | FAIL if any mode says FAIL (strictest) |
| `combined_all_fail` | ALL_FAIL | FAIL only if all agree (lenient) |
| `combined_weighted` | WEIGHTED | Weighted confidence fusion |

---

## Product Category → Algorithm Matrix

| Category | Recommended (Without AI) | Recommended (With AI) |
|----------|--------------------------|---------------------|
| **Metal Part** | Canny Edge, Contour, SSIM, Color HSV | YOLOv8, U-Net |
| **PCB / Chip** | Blob, Template, Pixel Diff, ROI | YOLOv8, EfficientNet |
| **Precision Component** | SSIM, Hough, Contour, ROI | PatchCore, Autoencoder |
| **Painted Surface** | Color HSV, Histogram, Texture, Morph | ResNet Classifier |
| **General / Unknown** | SSIM, Pixel Diff, Threshold, Pipeline | Autoencoder, GPT-4o Vision |

Legacy categories (Tiles, Packaging, Electronics, Garments, Bottles) also have mappings in `category_recommendations.py`.

---

## Registry API

```python
from engines.without_ai.algorithm_registry import (
    ALGORITHM_REGISTRY,
    get_algorithms_for_category,
    run_algorithm,
    list_algorithms,
)
```

- `GET /api/algorithms` — list all with stats (avg ms, fail rate, FP rate)
- `GET /api/algorithms/suggestions` — tuning recommendations (never auto-applied)
- `POST /api/algorithms/test` — test one algorithm on uploaded images
- `POST /api/algorithms/compare` — compare multiple algorithms on same images
- `PATCH /api/algorithms/overrides` — per-algorithm enable/params

---

## Failure Rate Suggestions

The system tracks false positive rate from ticket reviews. When FP rate ≥ 20% over reviewed tickets, the Algorithms page shows a banner such as:

> ⚠ canny_edge has 23% false positive rate. Suggested: raise high_threshold from 150 → 180, or switch to SSIM.

**The system never auto-changes algorithms** — inspector/admin must approve changes.

---

## Threshold Defaults

| Parameter | Default | Description |
|-----------|---------|-------------|
| `ssim_threshold` | 0.85 | Minimum SSIM for PASS |
| `color_threshold` | 0.90 | Histogram correlation for PASS |
| `min_defect_area` | 100 px | Minimum defect region size |
| `confidence_threshold` | 0.50 | ONNX / AI confidence threshold |

Adjust on the **Algorithms** page or in **Admin** settings.
