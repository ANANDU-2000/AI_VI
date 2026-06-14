# AIVI — AI Visual Inspection System

Real-time visual quality inspection platform for manufacturing quality departments.

## Quick Start

### Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload
```

API runs at `http://localhost:8000`

### Frontend

```bash
cd frontend
npm install
npm run dev
```

UI runs at `http://localhost:5173`

## Workflow

1. Open **Input Setup** — select product category, upload golden reference image, choose input mode and algorithms
2. **Start Inspection** — opens Detection View with live camera/upload stream
3. Detections appear in the table with PASS (green) / FAIL (red) overlays
4. FAIL detections auto-create tickets for human inspector review
5. Use **Tickets** page to approve/reject decisions

## Tech Stack

- Frontend: React + TypeScript + Tailwind CSS + Vite
- Backend: FastAPI + OpenCV + scikit-image + SQLAlchemy (SQLite dev / PostgreSQL prod)
- Real-time: WebSocket frame streaming and dashboard updates

## Environment Variables

Optional `.env` in `backend/`:

```
DATABASE_URL=sqlite:///./aivi.db
OPENAI_API_KEY=
GEMINI_API_KEY=
ACTIVE_MODEL=openai
LOCAL_MODEL_PATH=./models/defect_detector.onnx
```

### PostgreSQL (production)

```bash
DATABASE_URL=postgresql://user:pass@localhost:5432/aivi
```

Install deps with `pip install -r requirements.txt` (includes `psycopg2-binary`).

API keys can also be configured from the Admin page.

## Documentation

Page build guides (Cursor prompts):

| File | Page |
|------|------|
| `docs/01_PAGE_DASHBOARD.md` | Dashboard |
| `docs/02_PAGE_DETECTION_VIEW.md` | Detection View |
| `docs/03_PAGE_TICKETS.md` | Tickets |
| `docs/04_PAGE_ALGORITHMS.md` | Algorithms |
| `docs/05_PAGE_INPUT_SETUP.md` | Input Setup |
| `docs/06_PAGE_ADMIN.md` | Admin |
| `docs/07_BACKEND_ENGINES.md` | Backend Engines |
| `docs/08_ALGORITHMS_REFERENCE.md` | Algorithm Reference |
