import type { SessionMetrics } from '../types';

interface MetricsPanelProps {
  metrics: SessionMetrics | null;
  selectedDetection: import('../types').Detection | null;
}

export default function MetricsPanel({ metrics, selectedDetection }: MetricsPanelProps) {
  const insufficient = metrics?.insufficient_data !== false && (metrics?.reviewed_sample_size ?? 0) < 10;

  return (
    <div>
      <h3 style={{ fontSize: 11, fontWeight: 600, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12, textAlign: 'center' }}>
        Metrics
      </h3>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12 }}>
        <div>
          <span style={{ color: '#94A3B8' }}>Total</span>
          <div style={{ fontSize: 20, fontWeight: 700, color: '#2563EB', fontFamily: 'monospace' }}>{metrics?.total ?? 0}</div>
        </div>
        <div>
          <span style={{ color: '#94A3B8' }}>Tickets</span>
          <div style={{ fontSize: 20, fontWeight: 700, color: '#D97706', fontFamily: 'monospace' }}>{metrics?.ticket_count ?? 0}</div>
        </div>
        <div>
          <span style={{ color: '#94A3B8' }}>Precision (validated)</span>
          <div style={{ fontFamily: 'monospace', color: '#0F172A' }}>
            {insufficient ? (
              <span style={{ fontSize: 10, color: '#94A3B8' }}>n={metrics?.reviewed_sample_size ?? 0} — need 10+</span>
            ) : metrics?.precision != null ? (
              `${(metrics.precision * 100).toFixed(1)}%`
            ) : (
              '—'
            )}
          </div>
        </div>
        <div>
          <span style={{ color: '#94A3B8' }}>Recall (validated)</span>
          <div style={{ fontFamily: 'monospace', color: '#0F172A' }}>
            {insufficient ? (
              <span style={{ fontSize: 10, color: '#94A3B8' }}>Insufficient data</span>
            ) : metrics?.recall != null ? (
              `${(metrics.recall * 100).toFixed(1)}%`
            ) : (
              '—'
            )}
          </div>
        </div>
      </div>
      {selectedDetection && (
        <div style={{ marginTop: 12, paddingTop: 12, borderTop: '1px solid #DBEAFE' }}>
          <div style={{ fontSize: 10, color: '#94A3B8', marginBottom: 4 }}>Selected Parameters</div>
          <pre style={{ fontSize: 10, color: '#475569', overflow: 'auto', maxHeight: 80, margin: 0 }}>
            {JSON.stringify(selectedDetection.parameters, null, 2)}
          </pre>
        </div>
      )}
    </div>
  );
}
