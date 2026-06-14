# Page: Algorithms

## Purpose
Select, configure, and compare algorithms. Supports combined mode (rule + AI together).

## Features
- List all rule-based and AI algorithms (AI enabled when configured in Admin)
- Default algorithm selection
- Threshold sliders: SSIM, color correlation, min defect area
- Save to settings DB

## Modes
- **without_ai**: SSIM, ORB, template match, color hist, canny contour, rule pipeline
- **with_ai**: OpenAI Vision, Gemini Vision, Local ONNX (per-key availability)

## API
- `GET /api/algorithms`
- `PUT /api/admin/settings` — thresholds and default_algorithms

## File
`frontend/src/pages/Algorithms.tsx`, `frontend/src/components/AlgorithmSelector.tsx`
