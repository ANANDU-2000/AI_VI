# Page: Input Setup

## Purpose
Configure inspection session before live detection.

## Inputs
1. Product category (dropdown from API — not hardcoded)
2. Golden reference image (required)
3. Additional reference items (optional, shown in Detection view)
4. Input mode: camera | video | image (batch supported)
5. Algorithm selection (defaults from Admin settings)

## Flow
Start Inspection → `POST /api/sessions` → navigate to Detection View

## API
- `GET /api/categories`
- `GET /api/algorithms`
- `GET /api/admin/settings` — default algorithms
- `POST /api/sessions` — multipart: category_id, input_mode, selected_algorithms, reference_image

## File
`frontend/src/pages/InputSetup.tsx`
