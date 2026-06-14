# CURSOR PROMPT — Backend Fixes & Additions
## Files: backend/services.py, backend/engines/, backend/routers/
## Based on: ZIP audit + Ragav's requirements for all 8 defect categories + RF-DETR

---

## FIX 1: Seed all 8 defect categories from Ragav's image

In `backend/services.py`, update the `seed_database` function to include ALL 8 categories from the defect category chart:

```python
PRODUCT_CATEGORIES = [
    {
        "name": "Automotive Parts",
        "description": "Materia parts, Resin parts, Fabric",
        "defect_types": ["Scratch", "Burr/Chip", "Crack", "Dirt", "Dent"],
    },
    {
        "name": "Electronic Parts",
        "description": "PCB, Electronic parts, Electrical component, Panel",
        "defect_types": ["Scratch", "Crack", "Burr/Chip"],
    },
    {
        "name": "Building Materials",
        "description": "Wood board, Sash, Metal fitting, Tile",
        "defect_types": ["Scratch", "Surface Pattern", "Crack", "Dirt", "Dent"],
    },
    {
        "name": "Nonferrous Metals",
        "description": "Wire/Cable, Aluminium, Stainless, Steel",
        "defect_types": ["Scratch", "Crack", "Dirt", "Dent"],
    },
    {
        "name": "Raw Materials",
        "description": "Chemical fiber, Rubber, Glass, Paper/Pulp",
        "defect_types": ["Scratch", "Crack", "Dirt", "Dent"],
    },
    {
        "name": "Food",
        "description": "Processed Food, Beverage",
        "defect_types": ["Foreign Object", "Wrong Print", "Leak"],
    },
    {
        "name": "Medical",
        "description": "Medicine",
        "defect_types": ["Foreign Object", "Wrong Print", "Crack"],
    },
    {
        "name": "Others",
        "description": "Materia parts, Resin parts",
        "defect_types": ["Defect Classification", "Shape Check"],
    },
]
```

Also add `defect_types` to the `ProductCategory` DB model as a JSON column (or comma-separated string):
```python
# In db_models.py:
defect_types = Column(String, nullable=True)  # JSON array as string
```

Expose `defect_types` in the category API response so the frontend can show them per category in InputSetup.

---

## FIX 2: Category-Algorithm Recommendations — update for all 8 categories

In `backend/category_recommendations.py`, ensure the recommendations dict covers all 8 categories:

```python
CATEGORY_RECOMMENDATIONS = {
    "Automotive Parts": {
        "primary": ["canny_edge", "ssim", "contour_analysis"],
        "secondary": ["color_hsv", "morphology"],
        "with_ai": ["yolov8s", "unet_segment"],
        "notes": "Scratch and crack detection critical. SSIM good for dent/dimensional. Canny for edge defects."
    },
    "Electronic Parts": {
        "primary": ["blob_detect", "template_match", "roi_based"],
        "secondary": ["pixel_diff"],
        "with_ai": ["yolov8s", "patchcore"],
        "notes": "Blob for solder balls. Template matching for component presence/orientation. ROI for specific PCB zones."
    },
    "Building Materials": {
        "primary": ["texture_lbp", "canny_edge", "histogram"],
        "secondary": ["ssim"],
        "with_ai": ["yolov8s", "efficientnet_b0"],
        "notes": "Texture LBP key for wood grain and tile pattern anomaly. Histogram for surface coating."
    },
    "Nonferrous Metals": {
        "primary": ["ssim", "canny_edge", "color_hsv"],
        "secondary": ["contour_analysis"],
        "with_ai": ["yolov8s", "autoencoder"],
        "notes": "Color HSV for rust/corrosion. SSIM for dent on aluminium. Canny for surface scratches."
    },
    "Raw Materials": {
        "primary": ["texture_lbp", "ssim", "pixel_diff"],
        "secondary": ["histogram"],
        "with_ai": ["autoencoder", "resnet18"],
        "notes": "Autoencoder ideal: learns 'normal' from clean samples. No labeled defect images needed."
    },
    "Food": {
        "primary": ["blob_detect", "color_hsv", "template_match"],
        "secondary": ["histogram"],
        "with_ai": ["yolov8s", "openai_vision"],
        "notes": "Blob/YOLO for foreign objects. Template matching for label/print check. OpenAI for unknown defect types."
    },
    "Medical": {
        "primary": ["blob_detect", "template_match", "ssim"],
        "secondary": ["roi_based"],
        "with_ai": ["patchcore", "openai_vision"],
        "notes": "High precision required. PatchCore for pill anomaly detection. OpenAI for explainability."
    },
    "Others": {
        "primary": ["ssim", "pixel_diff", "contour_analysis"],
        "secondary": ["canny_edge"],
        "with_ai": ["autoencoder", "openai_vision"],
        "notes": "Start with SSIM + pixel diff as baseline. Autoencoder trains unsupervised on whatever is normal."
    },
}
```

---

## FIX 3: Algorithm Registry — add missing algorithms + metadata

In `backend/engines/without_ai/algorithm_registry.py` (or wherever algorithms are registered), ensure EVERY algorithm in the table has:

```python
ALGORITHM_REGISTRY = {
    "ssim": {
        "id": "ssim",
        "name": "SSIM Structural Similarity",
        "mode": "without_ai",
        "description": "Compares structural similarity between reference and inspection image. Best overall baseline.",
        "license": "BSD (scikit-image)",
        "requires_gpu": False,
        "ram_mb": 50,
        "avg_ms_cpu": 5,
        "precision_range": [0.78, 0.85],
        "recall_range": [0.70, 0.80],
        "detects": ["dent", "dimensional_error", "structural_deviation"],
        "best_for": ["automotive_parts", "nonferrous_metals", "raw_materials", "others"],
        "requires_reference": True,
        "default_params": {"threshold": 0.85, "win_size": 11},
    },
    "canny_edge": {
        "id": "canny_edge",
        "name": "Canny Edge Detection",
        "mode": "without_ai",
        "description": "Detects sharp edges indicating scratches, cracks, and surface defects.",
        "license": "Apache 2.0 (OpenCV)",
        "requires_gpu": False,
        "ram_mb": 20,
        "avg_ms_cpu": 4,
        "precision_range": [0.75, 0.82],
        "recall_range": [0.68, 0.77],
        "detects": ["scratch", "crack", "edge_defect", "burr"],
        "best_for": ["automotive_parts", "nonferrous_metals", "building_materials"],
        "requires_reference": False,
        "default_params": {"low_threshold": 50, "high_threshold": 150, "aperture_size": 3},
    },
    # ... add all others similarly
    
    "yolov8n": {
        "id": "yolov8n",
        "name": "YOLOv8 Nano (ONNX)",
        "mode": "with_ai",
        "description": "Fastest YOLO variant. Real-time bounding box defect detection on CPU.",
        "license": "AGPL-3.0 (Ultralytics)",
        "requires_gpu": False,   # optional, works on CPU
        "ram_mb": 200,
        "avg_ms_cpu": 20,
        "map_50": [0.82, 0.88],
        "recall_range": [0.80, 0.87],
        "detects": ["scratch", "crack", "dirt", "dent", "burr", "foreign_object"],
        "best_for": ["all"],
        "requires_reference": False,
        "default_params": {"confidence_threshold": 0.5, "iou_threshold": 0.45},
    },
    "rf_detr": {
        "id": "rf_detr",
        "name": "RF-DETR Segmentation (Roboflow, 2025)",
        "mode": "with_ai",
        "description": "State-of-art detection transformer with instance segmentation. Built on DINOv2 backbone. Best domain adaptation for manufacturing.",
        "license": "Apache 2.0 (backbone: DINOv2); Roboflow training platform",
        "requires_gpu": True,    # for training; ONNX export runs on CPU
        "ram_mb": 800,
        "avg_ms_cpu": 40,
        "map_50": [0.90, 0.96],
        "recall_range": [0.88, 0.95],
        "detects": ["scratch", "crack", "dent", "dirt", "dimensional_error", "foreign_object"],
        "best_for": ["all"],
        "requires_reference": False,
        "note": "Export from Roboflow as ONNX for local inference. Requires labeled training data on your specific product.",
        "default_params": {"confidence_threshold": 0.5},
    },
}
```

The `AlgorithmInfo` response schema in the FastAPI router must expose all these fields so the frontend Algorithms table can display them.

---

## FIX 4: Detection result — return defect_type in parameters

In each algorithm's `DetectionResult`, ensure `parameters` dict always includes:
```python
parameters = {
    "defect_type": "scratch",  # or "crack", "dent", "dirt", etc. — ALWAYS include
    "defect_area_px": 284,
    "defect_location": "top-left",
    "severity_score": 0.78,
    # ... algorithm-specific params
}
```

This ensures the Detection table and Dashboard can show `defect_type` per detection row.

---

## FIX 5: API — add defect_types to category endpoint

```python
# GET /api/categories → response includes defect_types
@router.get("/api/categories")
def list_categories(db: Session = Depends(get_db)):
    cats = db.query(ProductCategory).all()
    return [
        {
            "id": c.id,
            "name": c.name,
            "description": c.description,
            "defect_types": json.loads(c.defect_types) if c.defect_types else [],
        }
        for c in cats
    ]
```

---

## FIX 6: Ticket auto-assign product_id

Every `Detection` record should auto-assign a sequential `product_id` like `#0001`, `#0002` per session.

In `backend/routers/detection.py` when creating a detection:
```python
# Count existing detections in this session
count = db.query(DbDetection).filter(DbDetection.session_id == session_id).count()
product_id = f"#{str(count + 1).zfill(4)}"
# Store product_id in detection parameters or as a dedicated column
```

---

## FIX 7: WebSocket — ensure ticket sound data is sent

When ticket is created via WS broadcast, include severity in the message:
```python
# In ws_manager.py:
await broadcast({
    "type": "ticket_created",
    "ticket": {
        "id": ticket.id,
        "ticket_id": ticket.ticket_id,
        "severity": ticket.severity,
        "defect_type": ticket.defect_type,
        "algorithm_id": ticket.algorithm_id,
        "created_at": ticket.created_at.isoformat(),
    }
})
```
