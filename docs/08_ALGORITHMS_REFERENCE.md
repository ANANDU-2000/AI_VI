# AIVI Algorithm Reference

Full list of algorithms and product-type recommendations. See also [algorithms.md](./algorithms.md).

## Rule-Based Algorithms (No AI)

| Algorithm | ID | Best For | Avoid When |
|-----------|-----|----------|------------|
| SSIM Structural Similarity | `ssim` | Tiles, printed packaging, flat surfaces | Rotation >2°, glossy/reflective surfaces |
| ORB Alignment | `orb_align` | Pre-alignment check before other algorithms | Textureless products (plain white box) |
| Template Matching | `template_match` | Part presence on PCBs, rigid assemblies | Any rotation, variable lighting |
| Color Histogram | `color_hist` | Paint color, wrong product mix-ups | Partial occlusion, same histogram different product |
| Canny Contour | `canny_contour` | Shape changes, missing parts, cracks | Variable lighting, hair-width cracks |
| Rule Pipeline | `rule_pipeline` | General default — ORB + SSIM + Color | Products requiring AI anomaly detection |

## Product Category → Algorithm Matrix

| Category | Primary | Secondary | Notes |
|----------|---------|-----------|-------|
| Tiles | `rule_pipeline` | `ssim`, `canny_contour` | Flat surface, good for SSIM diff maps |
| Packaging | `ssim`, `color_hist` | `template_match` | Color shift = wrong label/product |
| Electronics | `template_match` | `canny_contour` | Part presence and solder joint shape |
| Garments | `color_hist` | `ssim` | Color consistency across batches |
| Bottles | `rule_pipeline` | `canny_contour` | Shape defects and fill-level edges |

## AI Algorithms

| Algorithm | ID | Requires | Best For |
|-----------|-----|----------|----------|
| OpenAI GPT-4o Vision | `openai_vision` | OpenAI API key | Complex defect description, new SKU zero-shot |
| Google Gemini Vision | `gemini_vision` | Gemini API key | Same as OpenAI, alternative provider |
| Local ONNX Model | `deep_learning` | ONNX model file | On-premise, low latency after training |

## Combined Mode

Run rule-based + AI algorithms together. Each produces a separate detection table row for side-by-side comparison.

## Threshold Defaults

| Parameter | Default | Description |
|-----------|---------|-------------|
| `ssim_threshold` | 0.85 | Minimum SSIM score for PASS |
| `color_threshold` | 0.90 | Minimum histogram correlation for PASS |
| `min_defect_area` | 100 px | Minimum contour area to count as defect |
| `confidence_threshold` | 0.50 | ONNX anomaly score threshold |
