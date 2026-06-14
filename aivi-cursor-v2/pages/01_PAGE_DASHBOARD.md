# CURSOR PROMPT — Dashboard Page Redesign
## File: `frontend/src/pages/Dashboard.tsx`
## Based on: audited ZIP code + Ragav's requirements

---

## PROBLEMS TO FIX FROM CURRENT CODE

- Current: plain `bg-zinc-900` dark cards → replace with white cards + blue accents
- Current: single column vertical list → replace with proper 2-column grid layout
- Current: alert ticker is just text → needs colored badge rows with ticket icons
- Current: per-algorithm shows only raw numbers → needs mini bar chart
- Current: no precision/recall visual bars → add progress bars with color thresholds
- Current: missing F1 score, False Positive Rate, processing time → add them

---

## TARGET LAYOUT (fits in one viewport, minimal scroll)

```
┌──────────────────────────────────────────────────────────────────────┐
│  PAGE HEADER: "Quality Inspection Dashboard"   [● LIVE session info] │
├────────┬────────┬────────┬────────┬────────────────────────────────┤
│ TOTAL  │ PASSED │ FAILED │ TICKETS│  PASS RATE                     │
│  142   │  134   │   8    │   5    │  ████████████████░░  94.4%     │
│ [blue] │[green] │ [red]  │[amber] │  progress bar                  │
├────────┴────────┴────────┴────────┴────────────────────────────────┤
│  LEFT COLUMN (55%)                │  RIGHT COLUMN (45%)            │
│                                    │                                │
│  ┌─────────────────────────────┐  │  ┌─────────────────────────┐  │
│  │ METRICS PANEL               │  │  │ ALERT FEED (live)       │  │
│  │ Precision: ██████████ 94.2% │  │  │ ● TKT-042 FAIL Scratch  │  │
│  │ Recall:    █████████░ 91.7% │  │  │ ● TKT-041 FAIL Crack    │  │
│  │ F1 Score:  █████████░ 92.9% │  │  │ ● TKT-040 FAIL Dirt     │  │
│  │ FP Rate:   ██░░░░░░░░  5.8% │  │  └─────────────────────────┘  │
│  │ FN Rate:   ████░░░░░░  8.3% │  │                                │
│  │ Avg Time:  47ms             │  │  ┌─────────────────────────┐  │
│  └─────────────────────────────┘  │  │ PER-ALGORITHM BAR CHART  │  │
│                                    │  │ (horizontal bars)        │  │
│  ┌─────────────────────────────┐  │  └─────────────────────────┘  │
│  │ RECENT DETECTION TABLE      │  │                                │
│  │ (last 20 events, live rows) │  │                                │
│  └─────────────────────────────┘  │                                │
└───────────────────────────────────┴────────────────────────────────┘
```

---

## STAT CARDS (top row — 5 cards)

```tsx
// 5 cards in a row using CSS grid: grid-cols-5 gap-4
const statCards = [
  { label: 'Total Inspected', value: metrics?.total ?? 0, color: '#2563EB', bg: '#EEF2FF', icon: Activity },
  { label: 'Passed',          value: metrics?.passed ?? 0, color: '#16A34A', bg: '#DCFCE7', icon: CheckCircle },
  { label: 'Failed',          value: metrics?.failed ?? 0, color: '#DC2626', bg: '#FEE2E2', icon: XCircle },
  { label: 'Open Tickets',    value: recentTickets.length,  color: '#D97706', bg: '#FEF3C7', icon: AlertTriangle },
  {
    label: 'Pass Rate',
    value: metrics ? `${((metrics.passed / Math.max(metrics.total, 1)) * 100).toFixed(1)}%` : '—',
    color: '#2563EB', bg: '#EEF2FF', icon: TrendingUp,
    isRate: true,
    rate: metrics ? metrics.passed / Math.max(metrics.total, 1) : 0,
  },
];
```

Card design:
```
bg: white
border: 1px solid #DBEAFE
border-radius: 12px
padding: 16px
box-shadow: 0 1px 3px rgba(0,0,0,0.06)

Icon: 32px circle in colored bg, icon color matches
Value: 28px bold Inter, color matches
Label: 11px uppercase tracking-wide text-secondary

Pass Rate card: show thin progress bar under number
  bar fill: #16A34A if > 90%, #D97706 if > 75%, #DC2626 otherwise
```

---

## METRICS PANEL (left column, top card)

```tsx
interface MetricRow {
  label: string;
  value: number | null;  // 0.0 to 1.0
  format: 'percent' | 'ms';
  goodThreshold: number;   // above this = green
  warnThreshold: number;   // above this = amber, below = red
  invert?: boolean;        // for FP/FN rates: lower is better
}

const metricRows: MetricRow[] = [
  { label: 'Precision',         value: metrics?.precision ?? null, format: 'percent', goodThreshold: 0.85, warnThreshold: 0.70 },
  { label: 'Recall',            value: metrics?.recall ?? null,    format: 'percent', goodThreshold: 0.85, warnThreshold: 0.70 },
  { label: 'F1 Score',          value: f1,                          format: 'percent', goodThreshold: 0.85, warnThreshold: 0.70 },
  { label: 'False Positive Rate', value: fpRate,                    format: 'percent', goodThreshold: 0.10, warnThreshold: 0.20, invert: true },
  { label: 'False Negative Rate', value: fnRate,                    format: 'percent', goodThreshold: 0.10, warnThreshold: 0.20, invert: true },
  { label: 'Avg Process Time',  value: avgMs / 1000,                format: 'ms',      goodThreshold: 0.1,  warnThreshold: 0.5 },
];
```

Each row renders:
```
Label (text-secondary)              Value (bold)
[████████████████░░░░]              94.2%
  progress bar — full width below label row
  color: green / amber / red based on threshold
```

---

## PER-ALGORITHM BAR CHART

Replace the current plain text list with horizontal bars using inline SVG or CSS:

```tsx
// For each algorithm in metrics.per_algorithm:
<div key={a.algorithm_id} className="flex items-center gap-3 mb-3">
  <span className="w-32 text-xs text-secondary truncate">{a.algorithm_id}</span>
  <div className="flex-1 flex gap-1 h-5">
    {/* PASS bar */}
    <div style={{ width: `${(a.passed/total*100).toFixed(0)}%`, background: '#16A34A', borderRadius: '3px 0 0 3px' }} 
         title={`Pass: ${a.passed}`} />
    {/* FAIL bar */}
    <div style={{ width: `${(a.failed/total*100).toFixed(0)}%`, background: '#DC2626' }} 
         title={`Fail: ${a.failed}`} />
    {/* ERROR bar */}
    <div style={{ width: `${(a.errors/total*100).toFixed(0)}%`, background: '#D97706', borderRadius: '0 3px 3px 0' }} 
         title={`Errors: ${a.errors}`} />
  </div>
  <span className="text-xs font-mono text-secondary w-16 text-right">{a.passed}P {a.failed}F</span>
</div>
// Legend: [■ Pass] [■ Fail] [■ Error]
```

---

## ALERT FEED (right column, top card)

```tsx
// Each alert row:
<div key={i} className="flex items-center gap-3 p-3 rounded-lg mb-2"
     style={{ background: '#FEF2F2', border: '1px solid #FECACA' }}>
  <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#DC2626', flexShrink: 0 }} />
  <div className="flex-1 min-w-0">
    <div className="flex items-center gap-2">
      <span className="text-xs font-semibold text-red-700">{alert.ticket_id ?? `TKT-${alert.id}`}</span>
      <span className="text-xs text-secondary">{alert.defect_type}</span>
    </div>
    <div className="text-xs text-muted">{new Date(alert.created_at).toLocaleTimeString()}</div>
  </div>
  <SeverityBadge severity={alert.severity} />
</div>
```

New tickets: animate in with `@keyframes slideIn { from { opacity:0; transform: translateY(-8px) } }`.

---

## RECENT DETECTION TABLE

Replace dark table with white card table:

```tsx
<table style={{ width: '100%', borderCollapse: 'collapse' }}>
  <thead>
    <tr style={{ borderBottom: '1px solid #DBEAFE' }}>
      <th>Product #</th><th>Algorithm</th><th>Result</th><th>Defect</th><th>Conf</th><th>Time</th>
    </tr>
  </thead>
  <tbody>
    {detectionEvents.map(d => (
      <tr key={d.id}
          style={{ borderBottom: '1px solid #F1F5F9', borderLeft: `3px solid ${d.verdict==='PASS'?'#16A34A':'#DC2626'}` }}
          onClick={() => navigate(`/detection`)}
          className="hover:bg-[#F8FAFF] cursor-pointer">
        <td>{d.product_id ?? `#${d.id}`}</td>
        <td className="text-secondary text-xs">{d.algorithm_id}</td>
        <td><VerdictBadge verdict={d.verdict} /></td>
        <td className="text-xs">{d.parameters?.defect_type ?? '—'}</td>
        <td className="font-mono text-xs">{(d.confidence*100).toFixed(0)}%</td>
        <td className="font-mono text-xs text-muted">{new Date(d.created_at).toLocaleTimeString()}</td>
      </tr>
    ))}
  </tbody>
</table>
```

---

## QUICK ACTIONS (bottom)

```tsx
// Two CTA buttons — blue style
<div className="flex gap-3 mt-4">
  <Link to="/input" className="btn-primary">
    <PlusCircle size={16} /> New Inspection Session
  </Link>
  <Link to="/detection" className="btn-ghost">
    <Activity size={16} /> Go to Live Detection
  </Link>
  <Link to="/tickets" className="btn-ghost">
    <AlertTriangle size={16} /> Review Tickets ({recentTickets.length})
  </Link>
</div>
```
