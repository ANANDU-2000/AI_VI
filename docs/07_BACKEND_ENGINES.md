# Backend Engines

## Architecture
```
routers/stream.py  →  algorithm_registry  →  rule_based.py | with_ai/*
```

## Rule-based (`engines/without_ai/`)
| ID | Function |
|----|----------|
| `ssim` | Structural similarity vs golden master |
| `orb_align` | ORB homography alignment check |
| `template_match` | cv2.matchTemplate part presence |
| `color_hist` | Histogram correlation color shift |
| `canny_contour` | Edge/contour defect detection |
| `rule_pipeline` | ORB → SSIM → color combined |

## AI (`engines/with_ai/`)
| ID | Module |
|----|--------|
| `openai_vision` | GPT-4o Vision API |
| `gemini_vision` | Gemini 1.5 Flash Vision |
| `deep_learning` | ONNX Runtime local inference |

## Unified output (`models/detection_result.py`)
```python
DetectionResult(
  verdict: PASS | FAIL | ERROR,
  confidence: float,
  bounding_boxes: [{x,y,w,h,label,color}],
  annotated_image_b64: str,
  parameters: dict,
)
```

## Combined mode
Session `selected_algorithms` is comma-separated; each algorithm runs per frame, one table row each.

## Files
- `backend/engines/without_ai/rule_based.py`
- `backend/engines/without_ai/algorithm_registry.py`
- `backend/engines/with_ai/*.py`
- `backend/services.py` — `run_inspection()`
