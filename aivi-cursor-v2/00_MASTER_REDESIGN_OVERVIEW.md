# AIVI — CURSOR PRO MASTER REDESIGN PROMPT
## `MASTER_REDESIGN_OVERVIEW.md`
### Based on: live ZIP code audit + Ragav's direction

---

## CRITICAL: WHAT IS BROKEN NOW (fix every item)

From code audit of the uploaded ZIP:

1. **Color scheme is ALL BLACK** (`bg-zinc-950`, `bg-zinc-900`, dark everything) — Ragav wants WHITE + BLUE professional theme
2. **Video frame detection not working**: VideoStream sends frames but bounding boxes are NOT drawn back onto the live video canvas — the canvas overlay is missing
3. **Clicking Detection 1 panel** does not reliably open detail drawer — event handler inconsistency
4. **Pages are too long vertically** — need compact 2-column / dashboard grid layouts that fit viewport without excessive scrolling
5. **Input setup upload areas** are plain `<input type="file">` — need proper drag-and-drop upload zones with visual feedback
6. **No sound alert** on ticket creation
7. **Algorithm table** is missing: open-source vs commercial, GPU requirements, RAM needs, speed benchmarks, real-world metrics — Ragav explicitly needs this
8. **Navigation uses orange accent** on dark — needs to match new white/blue scheme
9. **Algorithm page** has no graph/bar chart comparison view
10. **Bounding box overlay on live video** is not implemented — frame goes to backend, result comes back but is NOT drawn on the `<video>` element as canvas overlay

---

## DESIGN SYSTEM — NEW (replace all existing colors)

### Color Palette

```
--bg-primary:    #F8FAFF   /* near-white, blue-tinted page background */
--bg-card:       #FFFFFF   /* card backgrounds */
--bg-secondary:  #EEF2FF   /* light indigo panel backgrounds */
--bg-sidebar:    #1E3A8A   /* deep blue sidebar/nav */
--border:        #DBEAFE   /* light blue borders */
--border-strong: #93C5FD   /* stronger blue borders */

--text-primary:  #0F172A   /* near-black text */
--text-secondary:#475569   /* muted gray text */
--text-muted:    #94A3B8   /* very muted */

--blue-600:      #2563EB   /* primary action blue */
--blue-500:      #3B82F6   /* hover state */
--blue-700:      #1D4ED8   /* active/pressed */
--blue-900:      #1E3A8A   /* sidebar, header */

--green-pass:    #16A34A   /* PASS verdict */
--green-bg:      #DCFCE7   /* PASS background */
--red-fail:      #DC2626   /* FAIL verdict */
--red-bg:        #FEE2E2   /* FAIL background */
--amber-warn:    #D97706   /* warnings, tickets */
--amber-bg:      #FEF3C7   /* warning background */

--overlay-pass:  rgba(22,163,74,0.75)   /* green bounding box */
--overlay-fail:  rgba(220,38,38,0.75)   /* red bounding box */
```

### Typography
```
Font stack: Inter, system-ui, sans-serif
--font-mono: 'JetBrains Mono', 'Fira Mono', monospace  (IDs, codes, metrics only)

Display (page titles):  24px / 700 / text-primary
Section headers:        14px / 600 / uppercase / tracking-wide / text-secondary
Body:                   14px / 400 / text-primary
Labels:                 12px / 500 / text-secondary
Mono data:              12px / 400 / font-mono / text-primary
```

### Component Tokens
```
Card:         bg-white rounded-xl border border-[#DBEAFE] shadow-sm
Card hover:   shadow-md border-[#93C5FD]
Badge PASS:   bg-[#DCFCE7] text-[#16A34A] rounded-full px-2 py-0.5 text-xs font-semibold
Badge FAIL:   bg-[#FEE2E2] text-[#DC2626] rounded-full px-2 py-0.5 text-xs font-semibold
Badge TICKET: bg-[#FEF3C7] text-[#D97706] rounded-full px-2 py-0.5 text-xs font-semibold
Button primary: bg-[#2563EB] hover:bg-[#1D4ED8] text-white rounded-lg px-4 py-2 font-medium
Button ghost:   bg-white border border-[#DBEAFE] text-[#2563EB] hover:bg-[#EEF2FF]
```

---

## GLOBAL index.css — REPLACE ENTIRELY

```css
@import "tailwindcss";

*, *::before, *::after { box-sizing: border-box; }

body {
  margin: 0;
  min-height: 100vh;
  background-color: #F8FAFF;
  color: #0F172A;
  font-family: Inter, system-ui, -apple-system, sans-serif;
  font-size: 14px;
  line-height: 1.5;
}

#root { min-height: 100vh; }

/* Metric number display */
.metric-value { font-family: 'JetBrains Mono', monospace; }

/* Bounding box canvas overlay — must sit exactly on top of video */
.video-container { position: relative; }
.video-container video,
.video-container .bbox-canvas {
  position: absolute;
  top: 0; left: 0;
  width: 100%; height: 100%;
  object-fit: contain;
}
.bbox-canvas { pointer-events: none; z-index: 2; }

/* Scrollbar */
::-webkit-scrollbar { width: 6px; height: 6px; }
::-webkit-scrollbar-track { background: #EEF2FF; }
::-webkit-scrollbar-thumb { background: #93C5FD; border-radius: 3px; }

/* Sound alert pulse */
@keyframes ticket-pulse {
  0%, 100% { box-shadow: 0 0 0 0 rgba(220,38,38,0.4); }
  50%       { box-shadow: 0 0 0 8px rgba(220,38,38,0); }
}
.ticket-alert { animation: ticket-pulse 1.5s ease-in-out 3; }
```

---

## LAYOUT — Layout.tsx — FULL REPLACE

Replace the current flat horizontal nav with a **left sidebar + top bar** layout:

```tsx
// Layout structure:
<div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', minHeight: '100vh' }}>
  {/* LEFT SIDEBAR */}
  <aside style={{ background: '#1E3A8A', color: 'white' }}>
    <div class="logo-area">
      <ScanIcon /> {/* lucide: ScanLine */}
      <span>AIVI</span>
      <small>Visual Inspection</small>
    </div>
    <nav>
      {NAV items with icons — see list below}
    </nav>
    <div class="sidebar-footer">
      <span>HexaStack AI</span>
    </div>
  </aside>

  {/* MAIN AREA */}
  <div style={{ display: 'flex', flexDirection: 'column' }}>
    {/* TOP BAR */}
    <header style={{ background: 'white', borderBottom: '1px solid #DBEAFE' }}>
      <div>Session info</div>
      <div>Live indicator + WS status</div>
      <div>Alert bell icon</div>
    </header>
    <main style={{ padding: '20px', background: '#F8FAFF', flex: 1 }}>
      {children}
    </main>
  </div>
</div>
```

### Nav items with lucide-react icons:
```tsx
import { Activity, AlertTriangle, BarChart2, Camera, Cpu, LayoutDashboard, Settings, ScanLine } from 'lucide-react';

const NAV = [
  { path: '/',           label: 'Dashboard',    icon: LayoutDashboard },
  { path: '/input',      label: 'Input Setup',  icon: Camera },
  { path: '/detection',  label: 'Live Detection', icon: Activity },
  { path: '/tickets',    label: 'Tickets',      icon: AlertTriangle },
  { path: '/algorithms', label: 'Algorithms',   icon: Cpu },
  { path: '/admin',      label: 'Settings',     icon: Settings },
  { path: '/reports',    label: 'Reports',      icon: BarChart2 },
];
```

Active nav item: `background: rgba(255,255,255,0.15); border-left: 3px solid white;`

---

## BOUNDING BOX CANVAS OVERLAY — CRITICAL FIX

This is currently broken. The fix goes in `VideoStream.tsx`:

```tsx
// ADD a second canvas that is VISIBLE and layered ON TOP of the video
const bboxCanvasRef = useRef<HTMLCanvasElement>(null);

// After each detection result arrives (from onFrame callback),
// call this function with the returned bounding_boxes:
const drawBoundingBoxes = (boxes: BoundingBox[]) => {
  const canvas = bboxCanvasRef.current;
  const video = videoRef.current;
  if (!canvas || !video) return;

  // Match canvas size to displayed video element size
  const rect = video.getBoundingClientRect();
  canvas.width = rect.width;
  canvas.height = rect.height;

  // Scale factors (video natural size vs displayed size)
  const scaleX = rect.width / (video.videoWidth || rect.width);
  const scaleY = rect.height / (video.videoHeight || rect.height);

  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (const box of boxes) {
    ctx.strokeStyle = box.color === 'green' ? 'rgba(22,163,74,0.9)' : 'rgba(220,38,38,0.9)';
    ctx.lineWidth = 2;
    ctx.fillStyle = box.color === 'green' ? 'rgba(22,163,74,0.12)' : 'rgba(220,38,38,0.12)';
    const rx = box.x * scaleX, ry = box.y * scaleY;
    const rw = box.w * scaleX, rh = box.h * scaleY;
    ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeRect(rx, ry, rw, rh);

    // Label tag
    ctx.fillStyle = box.color === 'green' ? 'rgba(22,163,74,0.9)' : 'rgba(220,38,38,0.9)';
    const labelH = 18;
    ctx.fillRect(rx, ry - labelH, Math.min(rw, 120), labelH);
    ctx.fillStyle = 'white';
    ctx.font = 'bold 11px Inter, sans-serif';
    ctx.fillText(box.label, rx + 4, ry - 4);
  }
};

// Render: wrap video + bbox canvas in .video-container div
<div className="video-container" style={{ position: 'relative', width: '100%', height: '100%' }}>
  <video ref={videoRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'contain' }} muted playsInline />
  <canvas ref={bboxCanvasRef} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', pointerEvents: 'none', zIndex: 2 }} />
  {/* hidden capture canvas */}
  <canvas ref={canvasRef} className="hidden" />
</div>
```

The `VideoStream` component must accept a `latestBoxes?: BoundingBox[]` prop and call `drawBoundingBoxes` in a `useEffect` whenever `latestBoxes` changes.

In `Detection.tsx`: pass `latestBoxes={selectedDetection?.bounding_boxes ?? []}` to `<VideoStream>`.

---

## SOUND ALERT ON TICKET CREATION

```typescript
// utils/sound.ts
export function playAlert() {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.setValueAtTime(660, ctx.currentTime + 0.15);
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.4);
  } catch {}
}
```

Call `playAlert()` in `useWebSocket` / `handleWsMessage` whenever `msg.type === 'ticket_created'` and `msg.ticket?.severity === 'HIGH'`.

---

## DRAG-AND-DROP UPLOAD ZONES

Replace all `<input type="file">` with this component pattern:

```tsx
// components/DropZone.tsx
interface DropZoneProps {
  label: string;
  accept: string;
  multiple?: boolean;
  file?: File | null;
  onChange: (files: FileList) => void;
  icon?: ReactNode;
}

// Visual: dashed blue border, upload icon, label, file name when selected
// On drag-over: border becomes solid blue, background becomes #EEF2FF
// Uses both click (hidden input) and drag/drop events
```

Style:
```
border: 2px dashed #93C5FD
background: #F8FAFF
border-radius: 12px
padding: 32px 20px
text-align: center
cursor: pointer
transition: all 0.2s

on drag-over:
  border-color: #2563EB
  background: #EEF2FF
  
when file selected:
  border-color: #16A34A (green)
  background: #DCFCE7
  show filename + checkmark
```
