import { industrial } from '../../styles/industrial';

interface PassFailGaugeProps {
  title: string;
  passed: number;
  failed: number;
  errors?: number;
  caption?: string;
}

export default function PassFailGauge({ title, passed, failed, errors = 0, caption }: PassFailGaugeProps) {
  const total = passed + failed + errors;
  const passPct = total > 0 ? (passed / total) * 100 : 0;
  const failPct = total > 0 ? (failed / total) * 100 : 0;

  return (
    <div style={{ background: industrial.card, border: `1px solid ${industrial.border}`, borderRadius: 8, padding: 16 }}>
      <h3 style={{ fontSize: 13, fontWeight: 600, color: industrial.text, marginBottom: 4 }}>{title}</h3>
      {caption && <p style={{ fontSize: 10, color: industrial.textMuted, marginBottom: 12 }}>{caption}</p>}
      <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
        <div
          style={{
            width: 100,
            height: 100,
            borderRadius: '50%',
            background: `conic-gradient(${industrial.success} 0 ${passPct}%, ${industrial.danger} ${passPct}% ${passPct + failPct}%, ${industrial.warning} ${passPct + failPct}% 100%)`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              background: industrial.card,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'column',
            }}
          >
            <span style={{ fontSize: 16, fontWeight: 700, color: industrial.text }}>{total}</span>
            <span style={{ fontSize: 9, color: industrial.textMuted }}>runs</span>
          </div>
        </div>
        <div style={{ flex: 1, fontSize: 12 }}>
          {[
            ['Pass', passed, industrial.success],
            ['Fail', failed, industrial.danger],
            ['Error', errors, industrial.warning],
          ].map(([label, val, color]) => (
            <div key={String(label)} style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
              <span style={{ color: industrial.textSecondary }}>{label as string}</span>
              <span style={{ fontWeight: 600, color: color as string }}>{val as number}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
