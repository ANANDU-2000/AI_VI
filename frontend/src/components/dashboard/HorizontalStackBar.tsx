import { industrial } from '../../styles/industrial';

export interface StackSegment {
  label: string;
  value: number;
  color: string;
}

interface HorizontalStackBarProps {
  title: string;
  segments: StackSegment[];
  emptyMessage?: string;
}

export default function HorizontalStackBar({ title, segments, emptyMessage = 'No data' }: HorizontalStackBarProps) {
  const total = segments.reduce((s, x) => s + x.value, 0);
  return (
    <div style={{ background: industrial.card, border: `1px solid ${industrial.border}`, borderRadius: 8, padding: 16 }}>
      <h3 style={{ fontSize: 13, fontWeight: 600, color: industrial.text, marginBottom: 12 }}>{title}</h3>
      {total === 0 ? (
        <p style={{ fontSize: 12, color: industrial.textMuted }}>{emptyMessage}</p>
      ) : (
        <>
          <div style={{ display: 'flex', height: 12, borderRadius: 6, overflow: 'hidden', marginBottom: 12 }}>
            {segments.filter((s) => s.value > 0).map((s) => (
              <div
                key={s.label}
                style={{ width: `${(s.value / total) * 100}%`, background: s.color, minWidth: s.value > 0 ? 4 : 0 }}
                title={`${s.label}: ${s.value}`}
              />
            ))}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {segments.map((s) => (
              <div key={s.label} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ width: 8, height: 8, borderRadius: 2, background: s.color, flexShrink: 0 }} />
                  <span style={{ color: industrial.textSecondary }}>{s.label}</span>
                </div>
                <span style={{ fontFamily: 'monospace', fontWeight: 600, color: industrial.text }}>{s.value}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
