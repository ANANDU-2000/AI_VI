import SurfaceCard from '../layout/SurfaceCard';
import { theme } from '../../styles/theme';

interface PassFailDonutProps {
  passed: number;
  failed: number;
  errors?: number;
}

export default function PassFailDonut({ passed, failed, errors = 0 }: PassFailDonutProps) {
  const total = passed + failed + errors;
  const passPct = total > 0 ? (passed / total) * 100 : 0;
  const failPct = total > 0 ? (failed / total) * 100 : 0;
  const errPct = total > 0 ? (errors / total) * 100 : 0;
  const centerLabel = total > 0 ? `${passPct.toFixed(0)}%` : '—';

  return (
    <SurfaceCard style={{ flexShrink: 0 }} padding={10}>
      <p style={{ fontSize: 11, fontWeight: 600, color: theme.colors.textMuted, textTransform: 'uppercase', marginBottom: 8 }}>
        Success / Failure
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
        <div
          style={{
            width: 72,
            height: 72,
            borderRadius: '50%',
            background: `conic-gradient(${theme.colors.success} 0 ${passPct}%, ${theme.colors.error} ${passPct}% ${passPct + failPct}%, ${theme.colors.warning} ${passPct + failPct}% 100%)`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: '50%',
              background: theme.colors.card,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'column',
            }}
          >
            <span style={{ fontSize: 14, fontWeight: 700, color: theme.colors.text, fontFamily: 'monospace' }}>{centerLabel}</span>
            <span style={{ fontSize: 8, color: theme.colors.textMuted }}>pass</span>
          </div>
        </div>
        <div style={{ width: '100%', fontSize: 11 }}>
          <div style={{ marginBottom: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
              <span style={{ color: theme.colors.textSecondary }}>Passed</span>
              <span style={{ fontWeight: 600, color: theme.colors.success }}>{passed}</span>
            </div>
            <div style={{ height: 4, background: theme.colors.panel, borderRadius: 2, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${passPct}%`, background: theme.colors.success }} />
            </div>
          </div>
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
              <span style={{ color: theme.colors.textSecondary }}>Failed</span>
              <span style={{ fontWeight: 600, color: theme.colors.error }}>{failed}</span>
            </div>
            <div style={{ height: 4, background: theme.colors.panel, borderRadius: 2, overflow: 'hidden' }}>
              <div style={{ height: '100%', width: `${failPct + errPct}%`, background: theme.colors.error }} />
            </div>
          </div>
        </div>
      </div>
    </SurfaceCard>
  );
}
