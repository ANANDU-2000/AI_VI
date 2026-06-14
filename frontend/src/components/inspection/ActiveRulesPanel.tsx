import PassFailDonut from './PassFailDonut';
import SurfaceCard from '../layout/SurfaceCard';
import { theme } from '../../styles/theme';

interface ActiveRulesPanelProps {
  passed: number;
  failed: number;
  errors?: number;
  algorithms: string[];
}

export default function ActiveRulesPanel({ passed, failed, errors = 0, algorithms }: ActiveRulesPanelProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minHeight: 0, overflow: 'hidden' }}>
      <PassFailDonut passed={passed} failed={failed} errors={errors} />
      <SurfaceCard padding={8} style={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
        <p style={{ fontSize: 11, fontWeight: 600, color: theme.colors.textMuted, textTransform: 'uppercase', marginBottom: 8 }}>
          Active rules / algorithms
        </p>
        <div style={{ overflowY: 'auto', flex: 1, minHeight: 0 }}>
          {algorithms.length === 0 ? (
            <p style={{ fontSize: 12, color: theme.colors.textMuted }}>No algorithms selected</p>
          ) : (
            algorithms.map((a) => (
              <div
                key={a}
                style={{
                  fontSize: 11,
                  fontFamily: 'monospace',
                  padding: '6px 8px',
                  marginBottom: 4,
                  background: theme.colors.panel,
                  borderRadius: theme.radius.sm,
                  borderLeft: `3px solid ${theme.colors.primary}`,
                  border: `1.5px solid ${theme.colors.border}`,
                }}
              >
                {a}
              </div>
            ))
          )}
        </div>
      </SurfaceCard>
    </div>
  );
}
