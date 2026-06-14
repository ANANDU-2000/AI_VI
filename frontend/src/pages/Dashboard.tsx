import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  CheckCircle,
  Download,
  PlusCircle,
  ScanLine,
  XCircle,
} from 'lucide-react';
import { fetchDetections, fetchMetrics, fetchSystemHealth, fetchTickets, reportsExportCsvUrl } from '../api/client';
import AlertBanner from '../components/AlertBanner';
import HorizontalStackBar from '../components/dashboard/HorizontalStackBar';
import KpiStatCard from '../components/dashboard/KpiStatCard';
import PassFailGauge from '../components/dashboard/PassFailGauge';
import PendingReviewList from '../components/dashboard/PendingReviewList';
import PageShell, { ScrollPanel } from '../components/PageShell';
import { MetricBar } from '../components/MetricBar';
import { industrial } from '../styles/industrial';
import { VerdictBadge } from '../components/VerdictBadge';
import { useWebSocket } from '../hooks/useWebSocket';
import { playAlert } from '../utils/sound';
import type { Detection, SessionMetrics, Ticket, WsMessage } from '../types';

export default function Dashboard() {
  const navigate = useNavigate();
  const [metrics, setMetrics] = useState<SessionMetrics | null>(null);
  const [recentTickets, setRecentTickets] = useState<Ticket[]>([]);
  const [detectionEvents, setDetectionEvents] = useState<Detection[]>([]);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [systemHealth, setSystemHealth] = useState<Record<string, unknown> | null>(null);

  const loadTickets = useCallback(() => {
    fetchTickets({ status: 'open', limit: 20 }).then(setRecentTickets).catch(console.error);
  }, []);

  const handleWsMessage = useCallback(
    (msg: WsMessage) => {
      if (msg.type === 'metrics_update' && msg.metrics) setMetrics(msg.metrics);
      if (msg.type === 'ticket_created' && msg.ticket) {
        if (msg.ticket.severity === 'HIGH') playAlert('ticket');
        loadTickets();
        setRecentTickets((prev) => [msg.ticket!, ...prev.filter((t) => t.id !== msg.ticket!.id)].slice(0, 20));
      }
      if (msg.type === 'detection_event' && msg.detection) {
        setDetectionEvents((prev) => [msg.detection!, ...prev.filter((d) => d.id !== msg.detection!.id)].slice(0, 20));
      }
    },
    [loadTickets]
  );

  const { connected } = useWebSocket(sessionId, handleWsMessage);

  useEffect(() => {
    const raw = sessionStorage.getItem('aivi_session');
    if (raw) {
      const session = JSON.parse(raw);
      setSessionId(session.id);
      fetchMetrics(session.id).then(setMetrics).catch(console.error);
      fetchDetections(session.id).then((d) => setDetectionEvents(d.slice(0, 20))).catch(console.error);
    }
    loadTickets();
    fetchSystemHealth().then(setSystemHealth).catch(() => setSystemHealth(null));
  }, [loadTickets]);

  const passRate = metrics ? metrics.passed / Math.max(metrics.total, 1) : 0;
  const insufficient = metrics?.insufficient_data !== false;
  const prec = insufficient ? null : metrics?.precision ?? null;
  const rec = insufficient ? null : metrics?.recall ?? null;
  const f1 = insufficient ? null : metrics?.f1 ?? null;
  const fpRate = insufficient ? null : metrics?.false_positive_rate ?? null;
  const fnRate = insufficient ? null : metrics?.false_negative_rate ?? null;
  const reviewed = metrics?.reviewed_sample_size ?? 0;
  const toReview = metrics?.pending_review ?? metrics?.tickets_to_review ?? 0;

  const algoSegments = useMemo(() => {
    if (!metrics?.per_algorithm?.length) return [];
    return metrics.per_algorithm
      .filter((a) => a.failed > 0)
      .sort((a, b) => b.failed - a.failed)
      .slice(0, 5)
      .map((a) => ({
        label: a.algorithm_id,
        value: a.failed,
        color: industrial.danger,
      }));
  }, [metrics]);

  const defectSegments = useMemo(() => {
    const counts: Record<string, number> = {};
    detectionEvents
      .filter((d) => d.verdict === 'FAIL')
      .forEach((d) => {
        const t = String(d.parameters?.defect_type ?? 'Other');
        counts[t] = (counts[t] ?? 0) + 1;
      });
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([label, value], i) => ({
        label,
        value,
        color: [industrial.danger, industrial.warning, '#7C3AED', '#0891B2', industrial.textMuted][i] ?? industrial.textMuted,
      }));
  }, [detectionEvents]);

  return (
    <PageShell
      title="Inspection Dashboard"
      subtitle={sessionId ? `Session #${sessionId}` : 'Operations overview'}
      toolbar={
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {sessionId && connected && (
            <span style={{ fontSize: 11, color: industrial.success, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: industrial.success }} />
              LIVE
            </span>
          )}
          <span style={{ fontSize: 11, color: industrial.textMuted, padding: '4px 10px', border: `1px solid ${industrial.border}`, borderRadius: 6 }}>
            Current session
          </span>
          <a
            href={reportsExportCsvUrl()}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12,
              fontWeight: 600,
              color: industrial.primary,
              textDecoration: 'none',
              padding: '6px 12px',
              border: `1px solid ${industrial.border}`,
              borderRadius: 8,
              background: industrial.card,
            }}
          >
            <Download size={14} /> Export
          </a>
        </div>
      }
      noScroll
    >
      {!sessionId && (
        <div style={{ marginBottom: 12, flexShrink: 0 }}>
          <AlertBanner message="No active session. Start an inspection from Input Setup." type="info" />
        </div>
      )}

      {/* Row 1 — Operations KPIs (reference: top stat cards) */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 12, flexShrink: 0 }}>
        <KpiStatCard label="Total Inspected" value={metrics?.total ?? 0} icon={ScanLine} subtext="Operational count" />
        <KpiStatCard label="Passed" value={metrics?.passed ?? 0} icon={CheckCircle} accent={industrial.success} accentBg="#DCFCE7" subtext={`${(passRate * 100).toFixed(1)}% pass rate`} />
        <KpiStatCard label="Failed" value={metrics?.failed ?? 0} icon={XCircle} accent={industrial.danger} accentBg="#FEE2E2" />
        <KpiStatCard label="Pending Review" value={toReview} icon={AlertTriangle} accent={industrial.warning} accentBg="#FEF3C7" subtext={`${recentTickets.length} open tickets`} />
      </div>

      {/* Row 2 — Charts (reference: gauge + horizontal bar + list) */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.2fr 1fr', gap: 12, marginBottom: 12, flexShrink: 0 }}>
        <PassFailGauge
          title="Inspection Outcomes"
          passed={metrics?.passed ?? 0}
          failed={metrics?.failed ?? 0}
          errors={metrics?.errors ?? 0}
          caption="Operational — from fusion runs, not validated ground truth"
        />
        <HorizontalStackBar
          title="Top Defect Types (session)"
          segments={defectSegments.length ? defectSegments : [{ label: 'No FAIL detections yet', value: 0, color: industrial.border }]}
          emptyMessage="Run inspections to populate defect breakdown"
        />
        <PendingReviewList tickets={recentTickets} />
      </div>

      {/* Row 3 — Model health + algorithm mix */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 280px', gap: 12, marginBottom: 12, flexShrink: 0 }}>
        <div style={{ background: industrial.card, border: `1px solid ${industrial.border}`, borderRadius: 8, padding: 16 }}>
          <h3 style={{ fontSize: 13, fontWeight: 600, marginBottom: 4 }}>Model Health</h3>
          <p style={{ fontSize: 10, color: industrial.textMuted, marginBottom: 10 }}>Validated metrics only (ground-truth reviews)</p>
          <MetricBar label="Precision" value={prec} />
          <MetricBar label="Recall" value={rec} />
          <MetricBar label="F1" value={f1} />
          <MetricBar label="FPR" value={fpRate} invert />
          <MetricBar label="FNR" value={fnRate} invert />
          <p style={{ fontSize: 11, color: industrial.textMuted, marginTop: 8 }}>
            {insufficient ? `Insufficient samples (n=${reviewed}). Need 10+ validated reviews.` : `Validated n=${reviewed}`}
          </p>
        </div>
        <HorizontalStackBar
          title="Fails by Algorithm"
          segments={algoSegments.length ? algoSegments : [{ label: 'No algorithm fails', value: 0, color: industrial.border }]}
        />
        <div style={{ background: industrial.card, border: `1px solid ${industrial.border}`, borderRadius: 8, padding: 16 }}>
          <h3 style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>System Health</h3>
          <div style={{ display: 'grid', gap: 8, fontSize: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: industrial.textSecondary }}>CPU</span>
              <span style={{ fontFamily: 'monospace' }}>{systemHealth?.cpu_percent != null ? `${systemHealth.cpu_percent}%` : '—'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: industrial.textSecondary }}>RAM</span>
              <span style={{ fontFamily: 'monospace' }}>{systemHealth?.ram_percent != null ? `${systemHealth.ram_percent}%` : '—'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: industrial.textSecondary }}>Disk</span>
              <span style={{ fontFamily: 'monospace' }}>{systemHealth?.disk_percent != null ? `${systemHealth.disk_percent}%` : '—'}</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <span style={{ color: industrial.textSecondary }}>Avg latency</span>
              <span style={{ fontFamily: 'monospace' }}>{metrics?.avg_processing_ms != null ? `${Math.round(metrics.avg_processing_ms)}ms` : '—'}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Row 4 — Inspection log table (reference: product list) */}
      <div
        style={{
          background: industrial.card,
          border: `1px solid ${industrial.border}`,
          borderRadius: 8,
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div style={{ padding: '12px 16px', borderBottom: `1px solid ${industrial.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
          <h3 style={{ fontSize: 13, fontWeight: 600, margin: 0 }}>Recent Inspections</h3>
          <Link to="/input" style={{ fontSize: 11, color: industrial.primary, fontWeight: 600, textDecoration: 'none' }}>
            Open inspection
          </Link>
        </div>
        <ScrollPanel>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
            <thead>
              <tr style={{ background: '#FAFAFA', borderBottom: `1px solid ${industrial.border}` }}>
                {['Product', 'Algorithm', 'Result', 'Defect', 'Confidence', 'Time'].map((h) => (
                  <th key={h} style={{ textAlign: 'left', padding: '10px 14px', color: industrial.textMuted, fontWeight: 600, fontSize: 10 }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {detectionEvents.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: 24, color: industrial.textMuted, textAlign: 'center' }}>
                    No inspections yet — start from Input Setup
                  </td>
                </tr>
              ) : (
                detectionEvents.map((d) => (
                  <tr
                    key={d.id}
                    style={{ borderBottom: `1px solid ${industrial.border}`, cursor: 'pointer' }}
                    onClick={() => navigate('/input')}
                  >
                    <td style={{ padding: '10px 14px', fontFamily: 'monospace', fontSize: 11 }}>
                      {d.product_id ?? (d.parameters?.product_id as string) ?? `#${d.id}`}
                    </td>
                    <td style={{ padding: '10px 14px', color: industrial.textSecondary }}>{d.algorithm_id}</td>
                    <td style={{ padding: '10px 14px' }}>
                      <VerdictBadge verdict={d.verdict} />
                    </td>
                    <td style={{ padding: '10px 14px' }}>{(d.parameters?.defect_type as string) ?? '—'}</td>
                    <td style={{ padding: '10px 14px', fontFamily: 'monospace' }}>{(d.confidence * 100).toFixed(0)}%</td>
                    <td style={{ padding: '10px 14px', color: industrial.textMuted, fontSize: 11 }}>
                      {new Date(d.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </ScrollPanel>
      </div>

      <div style={{ display: 'flex', gap: 10, marginTop: 12, flexShrink: 0 }}>
        <Link
          to="/input"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '10px 16px',
            background: industrial.primary,
            color: 'white',
            borderRadius: 8,
            textDecoration: 'none',
            fontWeight: 600,
            fontSize: 13,
          }}
        >
          <PlusCircle size={16} /> New Inspection
        </Link>
        <Link
          to="/tickets"
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '10px 16px',
            background: industrial.card,
            color: industrial.primary,
            border: `1px solid ${industrial.border}`,
            borderRadius: 8,
            textDecoration: 'none',
            fontWeight: 600,
            fontSize: 13,
          }}
        >
          <AlertTriangle size={16} /> Review Tickets ({recentTickets.length})
        </Link>
      </div>
    </PageShell>
  );
}
