import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchAlgorithmDetail } from '../api/client';
import PageShell, { ScrollPanel } from '../components/PageShell';
import { industrial, statusBadge } from '../styles/industrial';

export default function AlgorithmDetail() {
  const { id } = useParams<{ id: string }>();
  const [algo, setAlgo] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (!id) return;
    fetchAlgorithmDetail(id).then(setAlgo).catch(console.error);
  }, [id]);

  if (!algo) {
    return <PageShell title="Algorithm"><p>Loading…</p></PageShell>;
  }

  const pb = algo.published_benchmark as Record<string, unknown> | undefined;
  const ms = algo.measured_stats as Record<string, unknown> | null;

  return (
    <PageShell
      title={String(algo.name)}
      subtitle={String(algo.id)}
      toolbar={<Link to="/algorithms" style={{ fontSize: 12, color: industrial.primary }}>← Back</Link>}
      noScroll
    >
      <ScrollPanel>
        <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
          <span style={statusBadge(String(algo.implementation_status ?? 'planned'))}>{String(algo.implementation_status)}</span>
          {algo.docs_url != null && String(algo.docs_url) !== '' && (
            <a href={String(algo.docs_url)} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: industrial.primary }}>
              Documentation
            </a>
          )}
          {algo.github_url != null && String(algo.github_url) !== '' && (
            <a href={String(algo.github_url)} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: industrial.primary }}>
              GitHub
            </a>
          )}
          {algo.paper_url != null && String(algo.paper_url) !== '' && (
            <a href={String(algo.paper_url)} target="_blank" rel="noreferrer" style={{ fontSize: 12, color: industrial.primary }}>
              Paper
            </a>
          )}
        </div>

        <p style={{ fontSize: 13, color: industrial.textSecondary, marginBottom: 16 }}>{String(algo.description || '')}</p>

        <section style={{ marginBottom: 16 }}>
          <h3 style={{ fontSize: 12, fontWeight: 600, marginBottom: 8 }}>Measured performance</h3>
          {ms && !ms.insufficient_data ? (
            <p style={{ fontSize: 13, fontFamily: 'monospace' }}>
              Precision {(Number(ms.precision) * 100).toFixed(1)}% · Recall {(Number(ms.recall) * 100).toFixed(1)}% (n={String(ms.reviewed_count ?? ms.sample_size)})
            </p>
          ) : (
            <p style={{ fontSize: 12, color: industrial.textMuted }}>
              Insufficient validated samples (n={String(ms?.reviewed_count ?? ms?.sample_size ?? 0)}) — need 10+ reviews.
            </p>
          )}
        </section>

        {pb && (
          <section style={{ marginBottom: 16 }}>
            <h3 style={{ fontSize: 12, fontWeight: 600, marginBottom: 8 }}>Published benchmark (reference only)</h3>
            <p style={{ fontSize: 12, color: industrial.textMuted }}>
              {String(pb.metric)}: {JSON.stringify(pb.range)} — Source: {String(pb.source)}
            </p>
          </section>
        )}

        <section style={{ marginBottom: 16 }}>
          <h3 style={{ fontSize: 12, fontWeight: 600, marginBottom: 8 }}>Supported defects</h3>
          <p style={{ fontSize: 12 }}>{((algo.supported_defects as string[]) ?? []).join(', ') || '—'}</p>
        </section>

        <section>
          <h3 style={{ fontSize: 12, fontWeight: 600, marginBottom: 8 }}>Limitations</h3>
          <ul style={{ fontSize: 12, paddingLeft: 16 }}>
            {((algo.limitations as string[]) ?? ['None listed']).map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </section>
      </ScrollPanel>
    </PageShell>
  );
}
