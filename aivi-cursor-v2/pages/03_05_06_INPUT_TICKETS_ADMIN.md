# CURSOR PROMPT — InputSetup, Tickets, Admin Page Redesigns
## Files: InputSetup.tsx, Tickets.tsx, Admin.tsx

---

# PART 1: InputSetup.tsx — FULL REDESIGN

## Problems to fix:
- Raw `<input type="file">` → replace with proper DropZone components
- Dark `bg-zinc-900` sections → white cards
- No visual step flow → add numbered step cards
- No preview of uploaded reference image → add immediate preview
- Category change doesn't show defect type preview → add it

## New Layout

```
Page title: "New Inspection Session"
Subtitle: "Configure your inspection before going live"

STEPS: [1] Category  [2] Reference Image  [3] Input Mode  [4] Algorithms  [▶ Start]

Step cards are HORIZONTAL on desktop (2x2 grid), show step number
Active step: blue border
Completed step: green checkmark in step number circle
```

## Step 1 — Product Category Card

```tsx
<div style={stepCard}>
  <StepNumber n={1} complete={!!categoryId} />
  <h3>Product Category</h3>
  
  {/* Category cards — clickable grid instead of select dropdown */}
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 8 }}>
    {categories.map(c => (
      <button key={c.id}
        onClick={() => setCategoryId(c.id)}
        style={{
          padding: '10px 12px', borderRadius: 10, textAlign: 'left',
          background: categoryId === c.id ? '#EEF2FF' : 'white',
          border: `2px solid ${categoryId === c.id ? '#2563EB' : '#DBEAFE'}`,
          cursor: 'pointer', fontSize: 13, fontWeight: categoryId === c.id ? 600 : 400,
          color: categoryId === c.id ? '#1D4ED8' : '#475569',
        }}>
        <CategoryIcon name={c.name} />  {/* lucide icon per category */}
        <div style={{ marginTop: 4 }}>{c.name}</div>
        {categoryId === c.id && defectTypesForCategory(c.name) && (
          <div style={{ fontSize: 10, color: '#94A3B8', marginTop: 4 }}>
            {defectTypesForCategory(c.name).join(' · ')}
          </div>
        )}
      </button>
    ))}
  </div>
  
  {/* Show defect types for selected category */}
  {recommendations && (
    <div style={{ marginTop: 10, padding: 10, background: '#F0FDF4', borderRadius: 8, border: '1px solid #BBF7D0' }}>
      <span style={{ fontSize: 11, color: '#16A34A', fontWeight: 600 }}>Recommended: </span>
      <span style={{ fontSize: 11, color: '#475569' }}>{recommendations.primary.join(', ')}</span>
    </div>
  )}
</div>
```

Icons per category (lucide-react):
```
Automotive → Car
Electronic → Cpu
Building → Building
Nonferrous → Layers
Raw Materials → Package
Food → Apple (or ShoppingBag)
Medical → Heart
Others → MoreHorizontal
```

## Step 2 — Reference Image Upload (DropZone)

```tsx
// DropZone component (see MASTER file for full implementation)
<DropZone
  label="Golden Reference Image"
  sublabel="Upload a perfect, defect-free sample of this product"
  accept="image/*"
  file={referenceFile}
  onChange={files => setReferenceFile(files[0])}
  icon={<ImageIcon size={36} strokeWidth={1} color="#93C5FD" />}
/>

{/* Preview immediately after upload */}
{referenceFile && referencePreviewUrl && (
  <div style={{ marginTop: 12, display: 'flex', gap: 12, alignItems: 'flex-start' }}>
    <img src={referencePreviewUrl} style={{ width: 100, height: 80, objectFit: 'cover', borderRadius: 8, border: '2px solid #DBEAFE' }} />
    <div>
      <p style={{ fontSize: 12, fontWeight: 600, color: '#16A34A' }}>✓ Reference loaded</p>
      <p style={{ fontSize: 11, color: '#94A3B8' }}>{referenceFile.name}</p>
      <button onClick={() => setReferenceFile(null)} style={{ fontSize: 11, color: '#DC2626', background: 'none', border: 'none', cursor: 'pointer' }}>
        Remove
      </button>
    </div>
  </div>
)}

{/* Additional reference items */}
<DropZone
  label="Additional Reference Items (optional)"
  sublabel="Other angle views or variations of the same product"
  accept="image/*"
  multiple
  onChange={handleExtraReferences}
  icon={<Images size={28} strokeWidth={1} color="#93C5FD" />}
/>
```

## Step 3 — Input Mode

```tsx
// 3 large radio cards: Camera | Video | Image(s)
const modes = [
  { id: 'camera', label: 'Live Camera', icon: Camera, desc: 'Webcam or phone camera stream' },
  { id: 'video',  label: 'Upload Video', icon: Video,  desc: 'MP4, AVI, MOV file' },
  { id: 'image',  label: 'Images',       icon: Images, desc: 'Single or batch images (iPhone photos)' },
];

{modes.map(m => (
  <button key={m.id} onClick={() => setInputMode(m.id)}
    style={{
      flex: 1, padding: 16, borderRadius: 12, textAlign: 'center',
      background: inputMode === m.id ? '#EEF2FF' : 'white',
      border: `2px solid ${inputMode === m.id ? '#2563EB' : '#DBEAFE'}`,
      cursor: 'pointer',
    }}>
    <m.icon size={24} color={inputMode === m.id ? '#2563EB' : '#94A3B8'} />
    <div style={{ fontSize: 13, fontWeight: 600, marginTop: 8 }}>{m.label}</div>
    <div style={{ fontSize: 11, color: '#94A3B8' }}>{m.desc}</div>
  </button>
))}
```

## Step 4 — Algorithm Selection

Keep existing `AlgorithmSelector` but wrap in white card. Add mode toggle prominently:

```tsx
// Mode toggle: 3 buttons
<div style={{ display: 'flex', gap: 4, padding: 4, background: '#F1F5F9', borderRadius: 10 }}>
  {['without_ai', 'with_ai', 'combined'].map(m => (
    <button key={m} onClick={() => setDetectionMode(m)}
      style={{
        flex: 1, padding: '6px 12px', borderRadius: 8, fontSize: 12, fontWeight: 500,
        background: detectionMode === m ? '#2563EB' : 'transparent',
        color: detectionMode === m ? 'white' : '#475569',
        border: 'none', cursor: 'pointer'
      }}>
      {m === 'without_ai' ? 'Rule-Based' : m === 'with_ai' ? 'With AI' : 'Combined'}
    </button>
  ))}
</div>
```

## Start Button

```tsx
<button onClick={handleStart} disabled={loading || !referenceFile || selectedAlgorithms.length === 0}
  style={{
    width: '100%', padding: '14px', borderRadius: 12,
    background: loading ? '#93C5FD' : '#2563EB', color: 'white',
    border: 'none', fontSize: 15, fontWeight: 700, cursor: loading ? 'not-allowed' : 'pointer',
    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8
  }}>
  {loading ? '⏳ Starting Session…' : '▶ Start Inspection Session'}
</button>
```

---

# PART 2: Tickets.tsx — REDESIGN

## Problems to fix:
- Dark theme throughout → white/blue
- Ticket list cards need better visual hierarchy
- Detail panel needs approve/reject buttons styled properly
- Sound alert missing → add playAlert() on new ticket WS message

## Layout: Two-Column Split

```tsx
<div style={{ display: 'grid', gridTemplateColumns: '360px 1fr', gap: 16, height: 'calc(100vh - 120px)' }}>
  {/* LEFT: Ticket List */}
  <div style={{ background: 'white', border: '1px solid #DBEAFE', borderRadius: 12, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
    {/* Filter bar */}
    <div style={{ padding: '10px 14px', borderBottom: '1px solid #DBEAFE', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
      <FilterPill label="All" active={!statusFilter} onClick={() => setStatusFilter('')} />
      <FilterPill label="Open" active={statusFilter==='open'} onClick={() => setStatusFilter('open')} color="#DC2626" />
      <FilterPill label="Reviewed" active={statusFilter==='reviewed'} onClick={() => setStatusFilter('reviewed')} />
      <FilterPill label="Approved" active={statusFilter==='approved'} onClick={() => setStatusFilter('approved')} color="#16A34A" />
      <FilterPill label="Rejected" active={statusFilter==='rejected'} onClick={() => setStatusFilter('rejected')} />
    </div>
    {/* Scrollable ticket list */}
    <div style={{ flex: 1, overflowY: 'auto' }}>
      {filteredTickets.map(t => <TicketCard key={t.id} ticket={t} selected={selectedId===t.id} onSelect={...} />)}
    </div>
  </div>
  
  {/* RIGHT: Ticket Detail */}
  <TicketDetailPanel ticket={selectedDetail} onUpdate={...} />
</div>
```

## TicketCard redesign:
```tsx
<div onClick={() => onSelect(ticket)}
  style={{
    padding: '12px 14px',
    borderBottom: '1px solid #F1F5F9',
    borderLeft: `4px solid ${severityColor}`,
    background: selected ? '#EEF2FF' : 'white',
    cursor: 'pointer',
  }}>
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
    <span style={{ fontSize: 12, fontWeight: 700, color: '#0F172A', fontFamily: 'monospace' }}>
      {ticket.ticket_id}
    </span>
    <SeverityBadge severity={ticket.severity} />
  </div>
  <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>
    {ticket.defect_type} · {ticket.product_category ?? 'Unknown category'}
  </div>
  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6 }}>
    <StatusBadge status={ticket.status} />
    <span style={{ fontSize: 10, color: '#94A3B8' }}>
      {new Date(ticket.created_at).toLocaleString()}
    </span>
  </div>
</div>
```

## TicketDetailPanel action buttons:
```tsx
// APPROVE button
<button onClick={() => handleAction('approved')}
  style={{ flex: 1, padding: '10px', background: '#DC2626', color: 'white',
           border: 'none', borderRadius: 10, fontWeight: 600, cursor: 'pointer' }}>
  ✓ Approve — Defect Confirmed
</button>

// REJECT button  
<button onClick={() => handleAction('rejected')}
  style={{ flex: 1, padding: '10px', background: 'white', color: '#475569',
           border: '1px solid #DBEAFE', borderRadius: 10, fontWeight: 600, cursor: 'pointer' }}>
  ✗ Reject — False Positive
</button>

// ESCALATE
<button onClick={() => handleAction('escalated')}
  style={{ padding: '8px 16px', background: '#FEF3C7', color: '#D97706',
           border: '1px solid #FDE68A', borderRadius: 10, fontWeight: 600, cursor: 'pointer' }}>
  ↑ Escalate
</button>
```

After Approve: show next action picker:
```tsx
<div style={{ marginTop: 12, padding: 12, background: '#FEF3C7', borderRadius: 10 }}>
  <p style={{ fontSize: 12, fontWeight: 600, color: '#92400E', marginBottom: 8 }}>Next action for this product:</p>
  <div style={{ display: 'flex', gap: 8 }}>
    <ActionBtn label="Remove from Line" icon={Trash2} />
    <ActionBtn label="Pass Through" icon={CheckCircle} />
    <ActionBtn label="Re-check" icon={RotateCcw} />
  </div>
</div>
```

## Sound on new ticket (add in WS handler in Tickets.tsx):
```tsx
import { playAlert } from '../utils/sound';

// In handleWsMessage:
if (msg.type === 'ticket_created') {
  if (msg.ticket?.severity === 'HIGH') playAlert();
  // existing toast code...
}
```

---

# PART 3: Admin.tsx — REDESIGN

## Layout: Tab-based with white cards

```tsx
// Tabs: [AI & Models] [API Keys] [Algorithm Defaults] [System]
// Each tab: white card content
// Current active tab: blue underline

// API Keys section — masked input with show/hide:
<div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
  <input
    type={showKey ? 'text' : 'password'}
    value={openaiKey}
    onChange={e => setOpenaiKey(e.target.value)}
    placeholder="sk-..."
    style={{ flex: 1, padding: '8px 12px', border: '1px solid #DBEAFE', borderRadius: 8, fontSize: 13, fontFamily: 'monospace' }}
  />
  <button onClick={() => setShowKey(!showKey)} style={btnGhost}>
    {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
  </button>
  <button onClick={testKey} style={btnBlue}>Test</button>
  <button onClick={saveKey} style={btnPrimary}>Save</button>
</div>

// Test result:
{keyTestResult === 'valid' && <span style={{ color: '#16A34A', fontSize: 12 }}>✓ Key valid</span>}
{keyTestResult === 'invalid' && <span style={{ color: '#DC2626', fontSize: 12 }}>✗ Key invalid</span>}
```
