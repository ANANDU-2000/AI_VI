# Page: Admin

## Purpose
Configure API keys, model selection, default algorithms, confidence threshold. No hardcoded secrets.

## Settings
| Field | Env fallback |
|-------|--------------|
| OpenAI API key | `OPENAI_API_KEY` |
| Gemini API key | `GEMINI_API_KEY` |
| Active model | `ACTIVE_MODEL` — openai \| gemini \| local |
| Local model path | `LOCAL_MODEL_PATH` |
| Confidence threshold | slider 0.1–1.0 |
| Default algorithms | comma-separated IDs |

## AI activation
Each AI algorithm becomes selectable when its credential/path is configured:
- `openai_vision` → OpenAI key
- `gemini_vision` → Gemini key
- `deep_learning` → ONNX file exists at path

## API
- `GET /api/admin/settings` (keys masked)
- `PUT /api/admin/settings`

## Files
`frontend/src/pages/Admin.tsx`, `backend/routers/admin.py`, `backend/config/settings.py`
