# AIVI CURSOR PRO — EXECUTION ORDER & CHECKLIST
## Use this file as your master task list in Cursor

---

## HOW TO USE THESE PROMPTS IN CURSOR PRO

1. Open the `aivi/` project folder in Cursor
2. Use each `.md` file below as the input prompt for that task
3. Work through them IN ORDER — each step builds on the previous
4. After each step: run the app and verify before proceeding

---

## EXECUTION ORDER

### PHASE 1 — Foundation (do first, everything depends on this)

- [ ] **Step 1**: Apply `00_MASTER_REDESIGN_OVERVIEW.md`
  - Replace `frontend/src/index.css` entirely
  - Replace `frontend/src/components/Layout.tsx` entirely (sidebar layout)
  - Create `frontend/src/utils/sound.ts`
  - Install: `npm install lucide-react` (if not already)

- [ ] **Step 2**: Apply `components/08_COMPONENTS_LIBRARY.md`
  - Create `frontend/src/components/DropZone.tsx`
  - Create `frontend/src/components/VerdictBadge.tsx` (and StatusBadge, SeverityBadge, MetricBar, StepNumber)

### PHASE 2 — Critical Bugs (fix the broken detection)

- [ ] **Step 3**: Apply `pages/02_PAGE_DETECTION_BBOX_FIX.md`
  - Rewrite `frontend/src/components/VideoStream.tsx` — add bboxCanvasRef overlay
  - Update `frontend/src/pages/Detection.tsx` — pass latestBoxes prop + white/blue theme
  - Rewrite `frontend/src/components/DetectionTable.tsx` — white/blue rows
  - Rewrite Detail Drawer in Detection.tsx — white panel

- [ ] **Step 4**: Apply `backend-fixes/07_BACKEND_FIXES.md`
  - Update `backend/services.py` — seed all 8 product categories
  - Update `backend/category_recommendations.py` — all 8 categories
  - Update algorithm registry — add metadata fields (license, gpu, ram, speed, precision, recall)
  - Update detection result — always include defect_type in parameters
  - Add product_id auto-increment per session
  - Update WebSocket ticket broadcast to include severity

### PHASE 3 — Pages

- [ ] **Step 5**: Apply `pages/01_PAGE_DASHBOARD.md`
  - Rewrite `frontend/src/pages/Dashboard.tsx` — white/blue, 2-col grid, metric bars, bar chart

- [ ] **Step 6**: Apply `pages/03_05_06_INPUT_TICKETS_ADMIN.md`
  - Rewrite `frontend/src/pages/InputSetup.tsx` — category cards, DropZone, step layout
  - Rewrite `frontend/src/pages/Tickets.tsx` — 2-col white layout, action buttons, sound
  - Rewrite `frontend/src/pages/Admin.tsx` — tabbed white cards, API key inputs with show/hide

- [ ] **Step 7**: Apply `pages/04_ALGORITHMS_FULL_TABLE.md`
  - Rewrite `frontend/src/pages/Algorithms.tsx` — full algorithm table with all metadata columns
  - Add chart comparison view (horizontal bars for precision/recall by algorithm)
  - Add comparison test view (upload reference + sample, compare multiple algos)

### PHASE 4 — Polish

- [ ] **Step 8**: Verify all pages render without errors
- [ ] **Step 9**: Test full flow: InputSetup → Detection → ticket creation → sound alert → Tickets page
- [ ] **Step 10**: Test image sequence mode (upload multiple iPhone photos, cycle through)
- [ ] **Step 11**: Test bounding box overlay draws correctly on video frame

---

## VERIFICATION CHECKLIST (test after each phase)

### After Phase 1:
- [ ] Sidebar shows with deep blue background (#1E3A8A)
- [ ] Page background is near-white (#F8FAFF), NOT black
- [ ] All nav links work
- [ ] `lucide-react` icons show in sidebar

### After Phase 2 (Detection Bug Fix):
- [ ] Upload an image → bbox canvas draws green/red boxes on the displayed image
- [ ] Start camera → live stream shows → bbox overlay appears on FAIL detection
- [ ] Upload video → bbox overlay appears on detected frames
- [ ] Upload multiple images → image strip appears → clicking advances to next image
- [ ] Clicking a table row → drawer opens from right → white panel, not black

### After Phase 3:
- [ ] Dashboard: stat cards show in white with colored borders/values
- [ ] Dashboard: precision/recall show as progress bars with color thresholds
- [ ] Dashboard: per-algorithm shows as horizontal bar chart
- [ ] InputSetup: category selection is card-based grid, not dropdown
- [ ] InputSetup: reference image DropZone works (drag + click)
- [ ] InputSetup: preview shows after upload
- [ ] Tickets: 2-column layout (list + detail)
- [ ] Tickets: approve/reject buttons styled correctly
- [ ] Tickets: sound plays on new HIGH severity ticket
- [ ] Algorithms: table shows license, GPU, RAM, speed, precision, recall columns
- [ ] Algorithms: bar chart tab shows horizontal comparison bars

---

## KEY FILE LOCATIONS (for quick navigation in Cursor)

```
frontend/src/index.css                     ← global colors
frontend/src/components/Layout.tsx         ← sidebar + header
frontend/src/components/VideoStream.tsx    ← CRITICAL: bbox overlay fix here
frontend/src/components/DropZone.tsx       ← drag-and-drop upload
frontend/src/utils/sound.ts               ← ticket alert sound
frontend/src/pages/Dashboard.tsx
frontend/src/pages/Detection.tsx
frontend/src/pages/InputSetup.tsx
frontend/src/pages/Tickets.tsx
frontend/src/pages/Algorithms.tsx
frontend/src/pages/Admin.tsx
backend/services.py                        ← seed categories
backend/category_recommendations.py       ← 8-category recommendations
backend/engines/without_ai/algorithm_registry.py  ← algorithm metadata
```

---

## ENVIRONMENT SETUP

```bash
# Frontend
cd aivi/frontend
npm install
npm install lucide-react   # if not already in package.json
npm run dev

# Backend
cd aivi/backend
pip install -r requirements.txt
uvicorn main:app --reload --port 8000

# Vite proxy config — verify vite.config.ts has:
server: {
  proxy: {
    '/api': 'http://localhost:8000',
    '/uploads': 'http://localhost:8000',
    '/ws': { target: 'ws://localhost:8000', ws: true }
  }
}
```

---

## NOTES FOR CURSOR

- Do NOT use Tailwind `bg-zinc-*` anywhere in the redesign. Use inline styles or `bg-[#color]` with the palette above.
- All `font-mono` usage: only for IDs, ticket numbers, metric values, code. NOT for body text.
- Keep pages compact — no unnecessary vertical padding. Each page should fit in one viewport on a 1280px screen without scrolling for the main content.
- The Algorithms page is the exception — it has a long table, which should have its own scroll container.
- Sound: `playAlert()` must be called from a user-gesture-initiated path OR after the first user interaction (AudioContext requires user gesture).
