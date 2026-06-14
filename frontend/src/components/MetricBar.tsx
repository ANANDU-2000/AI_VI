interface MetricBarProps {
  label: string;
  value: number | null;
  format?: 'percent' | 'ms';
  invert?: boolean;
  fallbackValue?: number | null;
  fallbackLabel?: string;
  tooltip?: string;
}

export function MetricBar({
  label,
  value,
  format = 'percent',
  invert = false,
  fallbackValue,
  fallbackLabel,
  tooltip,
}: MetricBarProps) {
  const displayValue = value ?? fallbackValue ?? null;
  const isEstimated = value === null && fallbackValue != null;

  if (displayValue === null) {
    return (
      <div style={{ marginBottom: 12 }} title={tooltip}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
          <span style={{ fontSize: 12, color: '#475569' }}>{label}</span>
          <span style={{ fontSize: 12, fontFamily: 'monospace', color: '#94A3B8' }}>—</span>
        </div>
        <div style={{ height: 6, background: '#F1F5F9', borderRadius: 3 }} />
      </div>
    );
  }

  const pct = format === 'percent' ? displayValue * 100 : displayValue;
  const displayVal =
    format === 'percent'
      ? `${pct.toFixed(1)}%${isEstimated ? ' (est.)' : ''}`
      : `${Math.round(displayValue)}ms`;

  let barColor: string;
  if (format === 'percent') {
    if (invert) {
      barColor = displayValue < 0.1 ? '#16A34A' : displayValue < 0.2 ? '#D97706' : '#DC2626';
    } else {
      barColor = displayValue > 0.85 ? '#16A34A' : displayValue > 0.7 ? '#D97706' : '#DC2626';
    }
  } else {
    barColor = displayValue < 100 ? '#16A34A' : displayValue < 300 ? '#D97706' : '#DC2626';
  }

  const barWidth = format === 'percent' ? `${pct}%` : `${Math.min((displayValue / 500) * 100, 100)}%`;

  return (
    <div style={{ marginBottom: 12 }} title={tooltip || (isEstimated ? fallbackLabel : undefined)}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{ fontSize: 12, color: '#475569' }}>
          {label}
          {isEstimated && <span style={{ color: '#94A3B8', fontSize: 10 }}> (estimated)</span>}
        </span>
        <span style={{ fontSize: 12, fontFamily: 'monospace', color: isEstimated ? '#D97706' : '#0F172A', fontWeight: 600 }}>
          {displayVal}
        </span>
      </div>
      <div style={{ height: 6, background: '#F1F5F9', borderRadius: 3, overflow: 'hidden' }}>
        <div
          style={{
            height: '100%',
            width: barWidth,
            background: barColor,
            borderRadius: 3,
            transition: 'width 0.5s ease',
          }}
        />
      </div>
    </div>
  );
}
