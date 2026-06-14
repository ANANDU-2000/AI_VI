import { useEffect, useState } from 'react';
import { fetchReportDetections, fetchReportsSummary, reportsExportCsvUrl, reportsExportPdfUrl, reportsExportValidationCsvUrl, reportsExportXlsxUrl } from '../api/client';
import AlertBanner from '../components/AlertBanner';
import PageShell, { ScrollPanel } from '../components/PageShell';
import { VerdictBadge } from '../components/VerdictBadge';
import { cardStyle, theme } from '../styles/theme';

interface PerAlgorithmStats {
  total: number;
  passed: number;
  failed: number;
  errors: number;
}

export default function Reports() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [summary, setSummary] = useState<Record<string, unknown> | null>(null);
  const [detections, setDetections] = useState<Record<string, unknown>[]>([]);
  const [error, setError] = useState('');

  const load = () => {
    Promise.all([
      fetchReportsSummary(startDate || undefined, endDate || undefined),
      fetchReportDetections(startDate || undefined, endDate || undefined),
    ])
      .then(([s, d]) => {
        setSummary(s);
        setDetections(d);
      })
      .catch((e) => {
        const msg = e.message || 'Failed to load reports';
        if (/openai|api key|401|403/i.test(msg)) {
          setError('API key not configured — add in Settings → API Keys');
        } else {
          setError(msg);
        }
      });
  };

  useEffect(() => {
    load();
  }, []);

  const perAlgorithm = (summary?.per_algorithm as Record<string, PerAlgorithmStats>) || {};

  const inputStyle: React.CSSProperties = {
    padding: '8px 12px',
    border: '1px solid #DBEAFE',
    borderRadius: 8,
    fontSize: 13,
  };

  return (
    <PageShell title="Reports" noScroll>
      {error && (
        <div style={{ marginBottom: 12, flexShrink: 0 }}>
          <AlertBanner message={error} type="error" />
        </div>
      )}

      <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', flexWrap: 'wrap', marginBottom: 12, flexShrink: 0 }}>
        <div>
          <label style={{ fontSize: 11, color: '#475569', display: 'block', marginBottom: 4 }}>Start Date</label>
          <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} style={inputStyle} />
        </div>
        <div>
          <label style={{ fontSize: 11, color: '#475569', display: 'block', marginBottom: 4 }}>End Date</label>
          <input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} style={inputStyle} />
        </div>
        <button
          type="button"
          onClick={load}
          style={{ padding: '8px 16px', background: '#2563EB', color: 'white', border: 'none', borderRadius: 8, fontWeight: 600, cursor: 'pointer' }}
        >
          Filter
        </button>
        <a
          href={reportsExportCsvUrl(startDate || undefined, endDate || undefined)}
          style={{ padding: '8px 16px', background: 'white', color: '#2563EB', border: '1px solid #DBEAFE', borderRadius: 8, textDecoration: 'none', fontWeight: 600 }}
        >
          Export CSV
        </a>
        <a href={reportsExportValidationCsvUrl()} style={{ padding: '8px 16px', background: 'white', color: '#2563EB', border: '1px solid #DBEAFE', borderRadius: 8, textDecoration: 'none', fontWeight: 600 }}>
          Validation CSV
        </a>
        <a href={reportsExportXlsxUrl()} style={{ padding: '8px 16px', background: 'white', color: '#2563EB', border: '1px solid #DBEAFE', borderRadius: 8, textDecoration: 'none', fontWeight: 600 }}>
          Export Excel
        </a>
        <a href={reportsExportPdfUrl()} style={{ padding: '8px 16px', background: 'white', color: '#2563EB', border: '1px solid #DBEAFE', borderRadius: 8, textDecoration: 'none', fontWeight: 600 }}>
          Export PDF
        </a>
      </div>

      {summary && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 10, marginBottom: 10, flexShrink: 0 }}>
          {[
            ['Total Detections', summary.total_detections, '#2563EB'],
            ['Total Tickets', summary.total_tickets, '#D97706'],
            ['Open', summary.open_tickets, '#DC2626'],
            ['Approved', summary.approved_tickets, '#16A34A'],
            ['Rejected', summary.rejected_tickets, '#94A3B8'],
          ].map(([label, value, color]) => (
            <div key={String(label)} style={{ ...cardStyle, textAlign: 'center' }}>
              <div style={{ fontSize: 24, fontWeight: 700, color: color as string, fontFamily: 'monospace' }}>{String(value)}</div>
              <div style={{ fontSize: 11, color: '#94A3B8', marginTop: 4 }}>{String(label)}</div>
            </div>
          ))}
        </div>
      )}

      {Object.keys(perAlgorithm).length > 0 && (
        <div style={{ ...cardStyle, padding: 0, overflow: 'auto', marginBottom: 10, flexShrink: 0, maxHeight: 160 }}>
          <h2 style={{ fontSize: 12, fontWeight: 600, color: '#475569', padding: 16, borderBottom: '1px solid #DBEAFE', textTransform: 'uppercase' }}>
            Per-Algorithm Performance
          </h2>
          <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#F8FAFF' }}>
                {['Algorithm', 'Total', 'Passed', 'Failed', 'Errors'].map((h) => (
                  <th key={h} style={{ textAlign: 'left', padding: 10, color: '#94A3B8' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.entries(perAlgorithm).map(([algoId, stats]) => (
                <tr key={algoId} style={{ borderTop: '1px solid #F1F5F9' }}>
                  <td style={{ padding: 10 }}>{algoId}</td>
                  <td style={{ padding: 10, fontFamily: 'monospace' }}>{stats.total}</td>
                  <td style={{ padding: 10, color: '#16A34A' }}>{stats.passed}</td>
                  <td style={{ padding: 10, color: '#DC2626' }}>{stats.failed}</td>
                  <td style={{ padding: 10, color: '#D97706' }}>{stats.errors}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div style={{ ...cardStyle, padding: 0, flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <ScrollPanel>
        <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: '#F8FAFF' }}>
              {['ID', 'Session', 'Algorithm', 'Result', 'Confidence', 'Time'].map((h) => (
                <th key={h} style={{ textAlign: 'left', padding: 10, color: '#94A3B8' }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {detections.map((d) => (
              <tr key={String(d.id)} style={{ borderTop: '1px solid #F1F5F9' }}>
                <td style={{ padding: 10, fontFamily: 'monospace' }}>{String(d.id)}</td>
                <td style={{ padding: 10 }}>{String(d.session_id)}</td>
                <td style={{ padding: 10 }}>{String(d.algorithm_id)}</td>
                <td style={{ padding: 10 }}>
                  <VerdictBadge verdict={String(d.verdict)} />
                  {String(d.algorithm_id) === 'openai_vision' && String(d.verdict).toUpperCase() === 'ERROR' && (
                    <div style={{ fontSize: 10, color: theme.colors.warn, marginTop: 4 }}>
                      API key not configured — add in Settings → API Keys
                    </div>
                  )}
                </td>
                <td style={{ padding: 10, fontFamily: 'monospace' }}>{(Number(d.confidence) * 100).toFixed(1)}%</td>
                <td style={{ padding: 10, color: '#94A3B8' }}>{new Date(String(d.created_at)).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </ScrollPanel>
      </div>
    </PageShell>
  );
}
