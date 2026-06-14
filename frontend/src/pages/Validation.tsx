import { useEffect, useState } from 'react';
import { fetchValidationMetrics } from '../api/client';
import PageShell from '../components/PageShell';
import { industrial } from '../styles/industrial';

export default function Validation() {
  const [metrics, setMetrics] = useState<Record<string, unknown> | null>(null);
  const [sessionId, setSessionId] = useState<number | null>(null);

  useEffect(() => {
    const raw = sessionStorage.getItem('aivi_session');
    if (raw) setSessionId(JSON.parse(raw).id);
  }, []);

  useEffect(() => {
    fetchValidationMetrics(sessionId ?? undefined).then(setMetrics).catch(console.error);
  }, [sessionId]);

  const insufficient = metrics?.insufficient_data !== false;

  return (
    <PageShell title="Validation" subtitle="Ground-truth metrics from human review only" noScroll>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 12 }}>
        {['tp', 'fp', 'tn', 'fn'].map((k) => (
          <div key={k} style={{ background: industrial.card, border: `1px solid ${industrial.border}`, borderRadius: 8, padding: 12, textAlign: 'center' }}>
            <div style={{ fontSize: 22, fontWeight: 700, fontFamily: 'monospace' }}>{String(metrics?.[k] ?? 0)}</div>
            <div style={{ fontSize: 10, color: industrial.textMuted, textTransform: 'uppercase' }}>{k}</div>
          </div>
        ))}
      </div>
      {insufficient ? (
        <p style={{ fontSize: 13, color: industrial.warning }}>
          Insufficient validated samples (n={String(metrics?.sample_size ?? 0)}). Review tickets to unlock precision, recall, and F1.
        </p>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10 }}>
          {['precision', 'recall', 'f1', 'accuracy', 'false_positive_rate', 'false_negative_rate'].map((k) => (
            <div key={k} style={{ background: industrial.card, border: `1px solid ${industrial.border}`, borderRadius: 8, padding: 12 }}>
              <div style={{ fontSize: 11, color: industrial.textMuted, textTransform: 'uppercase' }}>{k.replace(/_/g, ' ')}</div>
              <div style={{ fontSize: 18, fontWeight: 700, fontFamily: 'monospace' }}>
                {metrics?.[k] != null ? `${(Number(metrics[k]) * 100).toFixed(1)}%` : '—'}
              </div>
            </div>
          ))}
        </div>
      )}
    </PageShell>
  );
}
