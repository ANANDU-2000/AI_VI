import { imageUrl } from '../../api/client';
import { VerdictBadge } from '../VerdictBadge';
import { theme } from '../../styles/theme';
import type { ProductRun } from '../../utils/productRuns';

interface ProductDetectionCardProps {
  run: ProductRun;
  label?: string;
  selected?: boolean;
  fill?: boolean;
  onClick: (run: ProductRun) => void;
}

export default function ProductDetectionCard({ run, label, selected, fill, onClick }: ProductDetectionCardProps) {
  const thumb =
    run.annotatedImagePath ?? run.rawImagePath
      ? imageUrl(run.annotatedImagePath ?? run.rawImagePath!)
      : null;

  const title = label ?? `Product #${run.productNumber}`;

  return (
    <button
      type="button"
      onClick={() => onClick(run)}
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: fill ? '100%' : undefined,
        minWidth: fill ? undefined : 160,
        maxWidth: fill ? undefined : 220,
        flex: fill ? '1 1 auto' : '1 1 160px',
        height: fill ? '100%' : undefined,
        padding: 10,
        background: selected ? theme.colors.activeBg : theme.colors.card,
        border: selected ? `2px solid ${theme.colors.primary}` : `1px solid ${theme.colors.border}`,
        borderRadius: theme.radius.md,
        cursor: 'pointer',
        textAlign: 'left',
        boxShadow: theme.shadow.sm,
        minHeight: 0,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, flexShrink: 0 }}>
        <span style={{ fontSize: 11, fontWeight: 600, color: theme.colors.text }}>{title}</span>
        <VerdictBadge verdict={run.verdict} />
      </div>
      <div
        style={{
          flex: 1,
          minHeight: 60,
          background: theme.colors.panel,
          borderRadius: theme.radius.sm,
          overflow: 'hidden',
          marginBottom: 6,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {thumb ? (
          <img src={thumb} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <span style={{ fontSize: 11, color: theme.colors.textMuted }}>No preview</span>
        )}
      </div>
      <div style={{ fontSize: 10, fontFamily: 'monospace', color: theme.colors.textSecondary, flexShrink: 0 }}>
        {run.productId}
      </div>
      <div style={{ fontSize: 10, color: theme.colors.textMuted, marginTop: 2, flexShrink: 0 }}>
        {(run.confidence * 100).toFixed(0)}% · {new Date(run.createdAt).toLocaleTimeString()}
      </div>
    </button>
  );
}
