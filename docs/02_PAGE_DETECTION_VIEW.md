# Page: Detection View

## Purpose
Main live inspection UI per Ragav mockup.

## Layout (top row)
| Left (circle) | Center (orange) | Right (circle) |
|---------------|-----------------|----------------|
| Pass/Fail dashboard + ticket count | Video stream / input pane | Metrics: precision, recall, parameters |

## Layout (bottom row)
| Reference items | Detection 1 (raw) | Detection table | Detection 2 (annotated) |
|-----------------|-------------------|-----------------|-------------------------|

## Interactions
- Table row click → right-side detail drawer popup
- ERROR detection selected → top-left shows fail metrics + parameters
- PASS = green bbox overlay; FAIL = red bbox overlay on Detection 2

## Real-time
WebSocket sends frames; server returns `detection_event` + `metrics_update` per frame.

## Files
- `frontend/src/pages/Detection.tsx`
- `frontend/src/components/VideoStream.tsx`
- `frontend/src/components/DetectionPanel.tsx`
- `frontend/src/components/DetectionTable.tsx`
- `frontend/src/components/MetricsPanel.tsx`
- `frontend/src/components/ReferencePanel.tsx`
