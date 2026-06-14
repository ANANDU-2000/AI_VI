# Page: Dashboard

## Purpose
Live metrics hub: success/fail counts, ticket count, precision/recall, per-algorithm performance, alert ticker for recent FAIL events.

## Layout
- 4 stat cards: Total, Passed, Failed, Open Tickets
- Quality metrics panel: precision, recall, errors
- Per-algorithm performance breakdown
- Alert ticker — live FAIL events and open tickets
- Actions: New Inspection, Go to Detection View

## Real-time
Subscribe to WebSocket `/ws/inspect/{session_id}` for `metrics_update`, `ticket_created`, `detection_event` (FAIL).

## API
- `GET /api/sessions/{id}/metrics`
- `GET /api/tickets?status=open`

## File
`frontend/src/pages/Dashboard.tsx`
