import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle, X, XCircle } from 'lucide-react';
import { fetchTickets, imageUrl, updateTicket } from '../../api/client';
import { VerdictBadge } from '../VerdictBadge';
import { theme } from '../../styles/theme';
import type { Detection, Ticket } from '../../types';
import type { ProductRun } from '../../utils/productRuns';
import { selectDetectionBoxes } from '../../utils/selectDetectionBoxes';
import { buildDifferenceSummary, llmIncrementalBoxes } from '../../utils/differenceSummary';

interface DetectionDetailDrawerProps {
  run: ProductRun | null;
  diffPath?: string | null;
  heatmapPath?: string | null;
  focusAlgorithmId?: string | null;
  onClose: () => void;
  onReview?: () => void;
}

function EvidenceThumb({ label, path }: { label: string; path?: string | null }) {
  return (
    <div>
      <p style={{ fontSize: 10, fontWeight: 600, color: theme.colors.textMuted, textTransform: 'uppercase', marginBottom: 4 }}>{label}</p>
      {path ? (
        <img
          src={imageUrl(path)}
          alt={label}
          style={{ width: '100%', height: 80, objectFit: 'contain', borderRadius: theme.radius.sm, background: theme.colors.panel }}
        />
      ) : (
        <div
          style={{
            height: 80,
            background: theme.colors.panel,
            borderRadius: theme.radius.sm,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 11,
            color: theme.colors.textMuted,
          }}
        >
          —
        </div>
      )}
    </div>
  );
}

function buildIssueChecklist(batch: Detection[]): { label: string; pass: boolean }[] {
  return batch.map((d) => {
    const defect = String(d.parameters?.defect_type ?? d.algorithm_id);
    const pass = d.verdict === 'PASS';
    return { label: `${d.algorithm_id}: ${defect}`, pass };
  });
}

export default function DetectionDetailDrawer({ run, diffPath, heatmapPath, focusAlgorithmId, onClose, onReview }: DetectionDetailDrawerProps) {
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [loading, setLoading] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    if (!run || run.verdict !== 'FAIL') {
      setTicket(null);
      return;
    }
    fetchTickets({ limit: 50 })
      .then((tickets) => {
        const match =
          tickets.find((t) => t.inspection_run_id === run.runId) ??
          tickets.find((t) => t.detection_id === run.fusion.id);
        setTicket(match ?? null);
      })
      .catch(() => setTicket(null));
  }, [run]);

  const issues = useMemo(() => (run ? buildIssueChecklist(run.batch) : []), [run]);

  const primaryBox = useMemo(() => {
    if (!run) return null;
    const batch = [...run.batch, run.fusion];
    const boxes = selectDetectionBoxes(batch);
    const failBox = boxes.find((b) => b.color === 'red');
    return failBox ?? boxes[0] ?? null;
  }, [run]);

  const processingMs = useMemo(() => {
    if (!run) return null;
    for (const d of run.batch) {
      const ms = d.parameters?.processing_time_ms;
      if (typeof ms === 'number') return ms;
    }
    return null;
  }, [run]);

  const constituentAlgos = useMemo(() => {
    if (!run) return [];
    const fromFusion = run.fusion.parameters?.constituent_results;
    if (Array.isArray(fromFusion)) {
      return fromFusion.map((c: Record<string, unknown>) => String(c.algorithm_id ?? c.algorithm ?? '—'));
    }
    return run.batch.map((d) => d.algorithm_id);
  }, [run]);

  const comparisonSummary = useMemo(() => (run ? buildDifferenceSummary([...run.batch, run.fusion], run.runId) : null), [run]);

  const focusDetection = useMemo(() => {
    if (!run || !focusAlgorithmId) return null;
    return run.batch.find((d) => d.algorithm_id === focusAlgorithmId) ?? null;
  }, [run, focusAlgorithmId]);

  const llmExtraLabels = useMemo(() => {
    if (!run || !comparisonSummary) return [];
    const ruleD = run.batch.filter((d) => d.verdict === 'FAIL' && !['openai_vision', 'gemini_vision', 'claude_vision'].includes(d.algorithm_id));
    const llmD = run.batch.filter((d) => ['openai_vision', 'gemini_vision', 'claude_vision'].includes(d.algorithm_id));
    const ruleBoxes = ruleD.flatMap((d) => d.bounding_boxes ?? []).filter((b) => b.color === 'red');
    const llmBoxes = llmD.flatMap((d) => d.bounding_boxes ?? []).filter((b) => b.color === 'red');
    return llmIncrementalBoxes(ruleBoxes, llmBoxes).map((b) => b.label || 'region');
  }, [run, comparisonSummary]);

  if (!run) return null;

  const handleTicketAction = async (status: string) => {
    if (!ticket) return;
    setLoading(true);
    setActionError('');
    try {
      const updated = await updateTicket(ticket.id, status, undefined, undefined, 'operator');
      setTicket(updated);
      onReview?.();
    } catch (e) {
      setActionError(e instanceof Error ? e.message : 'Action failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <div
        onClick={onClose}
        style={{ position: 'fixed', inset: 0, background: 'rgba(15, 23, 42, 0.4)', zIndex: 1000 }}
      />
      <div
        style={{
          position: 'fixed',
          top: 0,
          right: 0,
          bottom: 0,
          width: 'min(420px, 92vw)',
          background: theme.colors.card,
          boxShadow: theme.shadow.md,
          zIndex: 1001,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        <div style={{ padding: '16px 20px', borderBottom: `1px solid ${theme.colors.border}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <p style={{ fontSize: 11, color: theme.colors.textMuted, margin: 0 }}>Detection ID</p>
            <p style={{ fontSize: 18, fontWeight: 600, fontFamily: 'monospace', margin: '4px 0 0' }}>
              #{String(run.runId).padStart(4, '0')}
            </p>
          </div>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}>
            <X size={20} color={theme.colors.textSecondary} />
          </button>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
            <VerdictBadge verdict={run.verdict} />
            <span style={{ fontSize: 14, fontFamily: 'monospace' }}>Confidence: {(run.confidence * 100).toFixed(0)}%</span>
          </div>

          <p style={{ fontSize: 11, fontWeight: 600, color: theme.colors.textMuted, textTransform: 'uppercase', marginBottom: 8 }}>Algorithm</p>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
            {constituentAlgos.map((a) => (
              <span key={a} style={{ fontSize: 11, padding: '4px 8px', background: theme.colors.panel, borderRadius: 4, fontFamily: 'monospace' }}>
                {a}
              </span>
            ))}
          </div>

          {comparisonSummary && (
            <>
              <p style={{ fontSize: 11, fontWeight: 600, color: theme.colors.textMuted, textTransform: 'uppercase', marginBottom: 8 }}>
                Difference summary
              </p>
              <div style={{ fontSize: 12, fontFamily: 'monospace', marginBottom: 12, lineHeight: 1.6 }}>
                <div>Total regions: {comparisonSummary.merged_unique_count}</div>
                <div>Rule-based: {comparisonSummary.rule_region_count}</div>
                <div>LLM extra vs rule: +{comparisonSummary.llm_extra_count}</div>
              </div>
            </>
          )}

          {focusDetection && (
            <>
              <p style={{ fontSize: 11, fontWeight: 600, color: '#7C3AED', textTransform: 'uppercase', marginBottom: 8 }}>
                LLM analysis · {focusDetection.algorithm_id}
              </p>
              <div style={{ fontSize: 12, marginBottom: 8 }}>
                <VerdictBadge verdict={focusDetection.verdict} />{' '}
                <span style={{ fontFamily: 'monospace' }}>{(focusDetection.confidence * 100).toFixed(0)}%</span>
                {' · '}
                <span>{String(focusDetection.parameters?.defect_count ?? focusDetection.bounding_boxes?.length ?? 0)} regions</span>
              </div>
              {llmExtraLabels.length > 0 && (
                <p style={{ fontSize: 11, color: theme.colors.textSecondary, marginBottom: 12 }}>
                  Extra vs rule-based: {llmExtraLabels.join(', ')}
                </p>
              )}
              {Boolean(run.fusion.parameters?.llm_advisory) && (
                <p style={{ fontSize: 12, color: theme.colors.textSecondary, marginBottom: 12, fontStyle: 'italic' }}>
                  {String((run.fusion.parameters.llm_advisory as Record<string, unknown>)?.explanation ?? '')}
                </p>
              )}
            </>
          )}

          {issues.length > 0 && (
            <>
              <p style={{ fontSize: 11, fontWeight: 600, color: theme.colors.textMuted, textTransform: 'uppercase', marginBottom: 8 }}>Issues</p>
              <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 16px' }}>
                {issues.map((item, i) => (
                  <li key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginBottom: 6 }}>
                    {item.pass ? (
                      <CheckCircle size={14} color={theme.colors.success} />
                    ) : (
                      <XCircle size={14} color={theme.colors.error} />
                    )}
                    <span style={{ color: item.pass ? theme.colors.textSecondary : theme.colors.text }}>{item.label}</span>
                  </li>
                ))}
              </ul>
            </>
          )}

          {primaryBox && (
            <p style={{ fontSize: 12, fontFamily: 'monospace', color: theme.colors.textSecondary, marginBottom: 16 }}>
              Bounding Box: {Math.round(primaryBox.x)},{Math.round(primaryBox.y)} · {Math.round(primaryBox.w)}×{Math.round(primaryBox.h)}
            </p>
          )}

          {processingMs != null && (
            <p style={{ fontSize: 12, fontFamily: 'monospace', color: theme.colors.textSecondary, marginBottom: 16 }}>
              Processing: {Math.round(processingMs)}ms
            </p>
          )}

          <p style={{ fontSize: 11, fontWeight: 600, color: theme.colors.textMuted, textTransform: 'uppercase', marginBottom: 8 }}>Evidence</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 16 }}>
            <EvidenceThumb label="Original" path={run.rawImagePath} />
            <EvidenceThumb label="Detected" path={run.annotatedImagePath} />
            <EvidenceThumb label="Diff" path={diffPath} />
            <EvidenceThumb label="Heatmap" path={heatmapPath} />
          </div>

          {actionError && <p style={{ fontSize: 12, color: theme.colors.error, marginBottom: 12 }}>{actionError}</p>}

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {run.verdict === 'FAIL' && (
              <>
                {ticket ? (
                  <>
                    <Link to="/tickets" style={{ fontSize: 13, color: theme.colors.primary, fontWeight: 500, marginBottom: 4 }}>
                      Ticket {ticket.ticket_id} · {ticket.status}
                    </Link>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => void handleTicketAction('under_review')}
                      style={{ padding: '10px 16px', background: theme.colors.panel, border: 'none', borderRadius: theme.radius.sm, cursor: 'pointer', fontWeight: 500 }}
                    >
                      Review
                    </button>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => void handleTicketAction('approved')}
                        style={{ flex: 1, padding: '10px', background: theme.colors.success, color: 'white', border: 'none', borderRadius: theme.radius.sm, cursor: 'pointer', fontWeight: 600 }}
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={loading}
                        onClick={() => void handleTicketAction('rejected')}
                        style={{ flex: 1, padding: '10px', background: theme.colors.error, color: 'white', border: 'none', borderRadius: theme.radius.sm, cursor: 'pointer', fontWeight: 600 }}
                      >
                        Reject
                      </button>
                    </div>
                  </>
                ) : (
                  <p style={{ fontSize: 12, color: theme.colors.textMuted }}>
                    Ticket auto-created on FAIL — check Tickets page if not visible yet.
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
