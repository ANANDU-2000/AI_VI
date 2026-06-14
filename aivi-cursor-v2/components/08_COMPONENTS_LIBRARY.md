# CURSOR PROMPT — Reusable Components Library
## Files: frontend/src/components/*.tsx + frontend/src/utils/sound.ts

---

## COMPONENT: DropZone.tsx

```tsx
import { useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Upload, CheckCircle } from 'lucide-react';

interface DropZoneProps {
  label: string;
  sublabel?: string;
  accept: string;
  multiple?: boolean;
  file?: File | null;
  files?: File[];
  onChange: (files: FileList) => void;
  icon?: ReactNode;
}

export default function DropZone({ label, sublabel, accept, multiple, file, onChange, icon }: DropZoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const hasFile = !!file;

  return (
    <div
      onClick={() => inputRef.current?.click()}
      onDragOver={e => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={e => {
        e.preventDefault();
        setDragging(false);
        if (e.dataTransfer.files.length > 0) onChange(e.dataTransfer.files);
      }}
      style={{
        border: `2px dashed ${hasFile ? '#16A34A' : dragging ? '#2563EB' : '#93C5FD'}`,
        background: hasFile ? '#F0FDF4' : dragging ? '#EEF2FF' : '#F8FAFF',
        borderRadius: 12,
        padding: '28px 20px',
        textAlign: 'center',
        cursor: 'pointer',
        transition: 'all 0.2s',
        userSelect: 'none',
      }}>
      <input ref={inputRef} type="file" accept={accept} multiple={multiple}
        style={{ display: 'none' }}
        onChange={e => { if (e.target.files?.length) onChange(e.target.files); e.target.value = ''; }} />
      
      {hasFile ? (
        <>
          <CheckCircle size={32} color="#16A34A" style={{ margin: '0 auto 8px' }} />
          <p style={{ fontSize: 13, fontWeight: 600, color: '#16A34A' }}>{file!.name}</p>
          <p style={{ fontSize: 11, color: '#94A3B8', marginTop: 4 }}>Click to replace</p>
        </>
      ) : (
        <>
          {icon ?? <Upload size={32} color="#93C5FD" style={{ margin: '0 auto 8px' }} />}
          <p style={{ fontSize: 13, fontWeight: 600, color: '#0F172A', marginTop: 8 }}>{label}</p>
          {sublabel && <p style={{ fontSize: 11, color: '#94A3B8', marginTop: 4 }}>{sublabel}</p>}
          <p style={{ fontSize: 11, color: '#93C5FD', marginTop: 8 }}>
            {dragging ? 'Drop here' : 'Click or drag & drop'}
          </p>
        </>
      )}
    </div>
  );
}
```

---

## COMPONENT: VerdictBadge.tsx

```tsx
interface VerdictBadgeProps {
  verdict: 'PASS' | 'FAIL' | 'ERROR';
  large?: boolean;
}

export function VerdictBadge({ verdict, large }: VerdictBadgeProps) {
  const config = {
    PASS:  { bg: '#DCFCE7', color: '#16A34A', label: '✓ PASS' },
    FAIL:  { bg: '#FEE2E2', color: '#DC2626', label: '✗ FAIL' },
    ERROR: { bg: '#FEF3C7', color: '#D97706', label: '⚠ ERROR' },
  }[verdict];

  return (
    <span style={{
      background: config.bg, color: config.color,
      padding: large ? '6px 14px' : '2px 8px',
      borderRadius: 999,
      fontSize: large ? 14 : 11,
      fontWeight: 700,
      display: 'inline-block',
    }}>
      {config.label}
    </span>
  );
}
```

---

## COMPONENT: SeverityBadge.tsx

```tsx
export function SeverityBadge({ severity }: { severity: 'HIGH' | 'MEDIUM' | 'LOW' }) {
  const config = {
    HIGH:   { bg: '#FEE2E2', color: '#DC2626' },
    MEDIUM: { bg: '#FEF3C7', color: '#D97706' },
    LOW:    { bg: '#DCFCE7', color: '#16A34A' },
  }[severity];
  return (
    <span style={{ background: config.bg, color: config.color,
      padding: '2px 8px', borderRadius: 999, fontSize: 10, fontWeight: 700 }}>
      {severity}
    </span>
  );
}
```

---

## COMPONENT: StatusBadge.tsx

```tsx
export function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { bg: string; color: string }> = {
    open:      { bg: '#FEE2E2', color: '#DC2626' },
    reviewed:  { bg: '#DBEAFE', color: '#2563EB' },
    approved:  { bg: '#DCFCE7', color: '#16A34A' },
    rejected:  { bg: '#F1F5F9', color: '#94A3B8' },
    escalated: { bg: '#FEF3C7', color: '#D97706' },
  };
  const c = config[status] ?? { bg: '#F1F5F9', color: '#94A3B8' };
  return (
    <span style={{ background: c.bg, color: c.color,
      padding: '2px 8px', borderRadius: 999, fontSize: 10, fontWeight: 600,
      textTransform: 'uppercase', letterSpacing: '0.04em' }}>
      {status}
    </span>
  );
}
```

---

## COMPONENT: MetricBar.tsx

```tsx
interface MetricBarProps {
  label: string;
  value: number | null;   // 0.0 to 1.0
  format?: 'percent' | 'ms';
  invert?: boolean;       // lower is better (for FP/FN rates)
}

export function MetricBar({ label, value, format = 'percent', invert = false }: MetricBarProps) {
  if (value === null) return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{ fontSize: 12, color: '#475569' }}>{label}</span>
        <span style={{ fontSize: 12, fontFamily: 'monospace', color: '#94A3B8' }}>—</span>
      </div>
      <div style={{ height: 6, background: '#F1F5F9', borderRadius: 3 }} />
    </div>
  );

  const pct = format === 'percent' ? value * 100 : value;
  const displayVal = format === 'percent' ? `${pct.toFixed(1)}%` : `${Math.round(value)}ms`;
  
  let barColor: string;
  if (format === 'percent') {
    if (invert) {
      barColor = value < 0.10 ? '#16A34A' : value < 0.20 ? '#D97706' : '#DC2626';
    } else {
      barColor = value > 0.85 ? '#16A34A' : value > 0.70 ? '#D97706' : '#DC2626';
    }
  } else {
    barColor = value < 100 ? '#16A34A' : value < 300 ? '#D97706' : '#DC2626';
  }

  const barWidth = format === 'percent' ? `${pct}%` : `${Math.min(value / 500 * 100, 100)}%`;

  return (
    <div style={{ marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{ fontSize: 12, color: '#475569' }}>{label}</span>
        <span style={{ fontSize: 12, fontFamily: 'monospace', color: '#0F172A', fontWeight: 600 }}>
          {displayVal}
        </span>
      </div>
      <div style={{ height: 6, background: '#F1F5F9', borderRadius: 3, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: barWidth, background: barColor,
                      borderRadius: 3, transition: 'width 0.5s ease' }} />
      </div>
    </div>
  );
}
```

---

## COMPONENT: StepNumber.tsx

```tsx
export function StepNumber({ n, complete }: { n: number; complete: boolean }) {
  return (
    <div style={{
      width: 28, height: 28, borderRadius: '50%',
      background: complete ? '#DCFCE7' : '#EEF2FF',
      border: `2px solid ${complete ? '#16A34A' : '#2563EB'}`,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: 12, fontWeight: 700,
      color: complete ? '#16A34A' : '#2563EB',
      flexShrink: 0,
    }}>
      {complete ? '✓' : n}
    </div>
  );
}
```

---

## UTILITY: utils/sound.ts

```typescript
// Web Audio API sound alert — no external dependency
export function playAlert(type: 'ticket' | 'fail' = 'ticket') {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);

    if (type === 'ticket') {
      // Two-tone alert: high-low
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.setValueAtTime(660, ctx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.35);
    } else {
      // Single beep for fail detection
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.2);
    }
  } catch {
    // Audio not available — fail silently
  }
}
```

---

## LAYOUT.tsx — FULL REPLACEMENT WITH SIDEBAR

```tsx
import { Link, useLocation } from 'react-router-dom';
import { Activity, AlertTriangle, BarChart2, Camera, Cpu, LayoutDashboard, Settings, ScanLine } from 'lucide-react';

const NAV = [
  { path: '/',           label: 'Dashboard',       icon: LayoutDashboard },
  { path: '/input',      label: 'Input Setup',      icon: Camera },
  { path: '/detection',  label: 'Live Detection',   icon: Activity },
  { path: '/tickets',    label: 'Tickets',          icon: AlertTriangle },
  { path: '/algorithms', label: 'Algorithms',       icon: Cpu },
  { path: '/admin',      label: 'Settings',         icon: Settings },
  { path: '/reports',    label: 'Reports',          icon: BarChart2 },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const location = useLocation();

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', minHeight: '100vh' }}>
      {/* SIDEBAR */}
      <aside style={{
        background: '#1E3A8A', color: 'white',
        display: 'flex', flexDirection: 'column',
        position: 'sticky', top: 0, height: '100vh',
      }}>
        {/* Logo */}
        <div style={{ padding: '20px 16px 16px', borderBottom: '1px solid rgba(255,255,255,0.1)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(255,255,255,0.15)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <ScanLine size={20} />
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 800, letterSpacing: '-0.01em' }}>AIVI</div>
              <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.5)', letterSpacing: '0.08em' }}>
                VISUAL INSPECTION
              </div>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '12px 8px', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {NAV.map(item => {
            const active = location.pathname === item.path;
            return (
              <Link key={item.path} to={item.path}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10,
                  padding: '9px 12px', borderRadius: 10,
                  color: active ? 'white' : 'rgba(255,255,255,0.6)',
                  background: active ? 'rgba(255,255,255,0.15)' : 'transparent',
                  borderLeft: active ? '3px solid white' : '3px solid transparent',
                  textDecoration: 'none', fontSize: 13, fontWeight: active ? 600 : 400,
                  transition: 'all 0.15s',
                }}>
                <item.icon size={16} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div style={{ padding: '12px 16px', borderTop: '1px solid rgba(255,255,255,0.1)',
                      fontSize: 11, color: 'rgba(255,255,255,0.4)' }}>
          HexaStack AI Solutions
        </div>
      </aside>

      {/* MAIN */}
      <div style={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
        {/* Top bar */}
        <header style={{
          background: 'white', borderBottom: '1px solid #DBEAFE',
          padding: '12px 20px',
          display: 'flex', alignItems: 'center', gap: 12,
          position: 'sticky', top: 0, zIndex: 20,
        }}>
          <div style={{ flex: 1 }}>
            <span style={{ fontSize: 12, color: '#94A3B8' }}>
              AI Visual Inspection System
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ width: 7, height: 7, borderRadius: '50%', background: '#16A34A',
                          animation: 'pulse 2s infinite' }} />
            <span style={{ fontSize: 11, color: '#16A34A', fontWeight: 600 }}>SYSTEM READY</span>
          </div>
        </header>

        {/* Page content */}
        <main style={{ flex: 1, padding: 20, background: '#F8FAFF' }}>
          {children}
        </main>
      </div>
    </div>
  );
}
```
