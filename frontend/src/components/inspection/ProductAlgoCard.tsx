import PassFailDonut from './PassFailDonut';
import { theme } from '../../styles/theme';

interface ProductAlgoCardProps {
  categoryName?: string;
  sessionId?: number;
  inputMode?: string;
  passed: number;
  failed: number;
  errors?: number;
  algorithms: string[];
  diffCount?: number;
  ticketCount?: number;
  connected?: boolean;
}

export default function ProductAlgoCard({
  categoryName,
  sessionId,
  inputMode,
  passed,
  failed,
  errors = 0,
  algorithms,
  diffCount = 0,
  ticketCount = 0,
  connected,
}: ProductAlgoCardProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1, minHeight: 0, overflow: 'hidden' }}>
      <div
        style={{
          padding: '8px 10px',
          borderRadius: 8,
          background: theme.colors.panel,
          border: `1px solid ${theme.colors.border}`,
          flexShrink: 0,
        }}
      >
        <div style={{ fontSize: 11, fontWeight: 700, color: theme.colors.text }}>{categoryName ?? 'Inspection'}</div>
        <div style={{ fontSize: 10, color: theme.colors.textSecondary, marginTop: 4, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {sessionId != null && <span>#{sessionId}</span>}
          {inputMode && <span>{inputMode}</span>}
          <span style={{ color: connected ? theme.colors.pass : theme.colors.fail }}>{connected ? 'WS live' : 'Offline'}</span>
        </div>
        <div style={{ fontSize: 10, fontFamily: 'monospace', marginTop: 6, color: theme.colors.textSecondary }}>
          {diffCount} diff · {ticketCount} tickets
        </div>
      </div>

      <PassFailDonut passed={passed} failed={failed} errors={errors} />

      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: 'auto',
          padding: 8,
          borderRadius: 8,
          border: `1px solid ${theme.colors.border}`,
          background: theme.colors.card,
        }}
      >
        <p style={{ fontSize: 10, fontWeight: 600, color: theme.colors.textMuted, textTransform: 'uppercase', margin: '0 0 6px' }}>
          Active algorithms ({algorithms.length})
        </p>
        {algorithms.length === 0 ? (
          <p style={{ fontSize: 11, color: theme.colors.textMuted, margin: 0 }}>None</p>
        ) : (
          algorithms.map((a) => (
            <div
              key={a}
              style={{
                fontSize: 10,
                fontFamily: 'monospace',
                padding: '4px 6px',
                marginBottom: 3,
                background: theme.colors.panel,
                borderRadius: 4,
                borderLeft: `2px solid ${theme.colors.primary}`,
              }}
            >
              {a}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
