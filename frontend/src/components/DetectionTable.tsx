import { Link } from 'react-router-dom';
import { VerdictBadge } from './VerdictBadge';
import { StatusBadge } from './StatusBadge';
import { theme } from '../styles/theme';
import type { Detection, Ticket } from '../types';

function defectCount(d: Detection): number {
  const fromParams = d.parameters?.defect_count;
  if (typeof fromParams === 'number') return fromParams;
  return (d.bounding_boxes ?? []).filter((b) => b.color === 'red' && b.w < 9000).length;
}

const AI_IDS = new Set(['openai_vision', 'gemini_vision', 'llm_explain', 'yolov8', 'patchcore', 'unet_segment', 'efficientnet_b0', 'autoencoder']);

function detectionMode(d: Detection): string {
  if (AI_IDS.has(d.algorithm_id)) return 'With AI';
  const mode = d.parameters?.detection_mode ?? d.parameters?.mode;
  if (mode === 'with_ai') return 'With AI';
  return 'Without AI';
}

interface DetectionTableProps {
  detections: Detection[];
  selectedId?: number | null;
  onSelect: (detection: Detection) => void;
  onOpenDetail?: (detection: Detection) => void;
  ticketByRunId?: Map<number, Ticket>;
  compact?: boolean;
  emptyMessage?: string;
  showViewButton?: boolean;
}

export default function DetectionTable({
  detections,
  selectedId,
  onSelect,
  onOpenDetail,
  ticketByRunId,
  compact,
  emptyMessage,
  showViewButton,
}: DetectionTableProps) {
  const handleRowClick = (d: Detection) => {
    onSelect(d);
    onOpenDetail?.(d);
  };

  const cellPad = compact ? '6px 8px' : '10px 14px';
  const fontSize = compact ? 11 : 14;
  const headerSize = compact ? 10 : 12;

  const columns = showViewButton
    ? ['#', 'Product', 'Time', 'Algorithm', 'Mode', 'Verdict', 'Conf', 'Defect', 'View']
    : ['Product', 'Result', 'Defect', 'Conf', 'Ticket', 'Time'];

  const getTicket = (d: Detection): Ticket | undefined => {
    if (!ticketByRunId) return undefined;
    if (d.inspection_run_id) return ticketByRunId.get(d.inspection_run_id);
    return ticketByRunId.get(d.id);
  };

  return (
    <div style={{ background: 'transparent', overflow: 'hidden', height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
      <div
        style={{
          padding: compact ? '10px 12px' : '12px 16px',
          borderBottom: `1px solid ${theme.colors.border}`,
          fontSize: compact ? 14 : 16,
          fontWeight: 500,
          color: theme.colors.text,
          flexShrink: 0,
        }}
      >
        Detection Log ({detections.length})
      </div>
      <div style={{ overflowY: 'auto', flex: 1, minHeight: 0 }}>
        {detections.length === 0 ? (
          <p style={{ padding: compact ? 16 : 24, textAlign: 'center', fontSize, color: theme.colors.textMuted }}>
            {emptyMessage ?? 'Waiting for detections…'}
          </p>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize }}>
            <thead>
              <tr style={{ background: theme.colors.panel, borderBottom: `1px solid ${theme.colors.border}`, position: 'sticky', top: 0, zIndex: 1 }}>
                {columns.map((h) => (
                  <th
                    key={h}
                    style={{ textAlign: 'left', padding: cellPad, color: theme.colors.textMuted, fontWeight: 500, fontSize: headerSize }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {detections.map((d, idx) => {
                const product = d.product_id ?? (d.parameters?.product_id as string) ?? `#${d.id}`;
                const ticket = getTicket(d);
                if (showViewButton) {
                  return (
                    <tr
                      key={d.id}
                      onClick={() => handleRowClick(d)}
                      style={{
                        borderBottom: `1px solid ${theme.colors.border}`,
                        cursor: 'pointer',
                        background: selectedId === d.id ? theme.colors.activeBg : 'white',
                        height: compact ? 36 : 44,
                      }}
                    >
                      <td style={{ padding: cellPad, fontFamily: 'monospace', fontSize: headerSize }}>{idx + 1}</td>
                      <td style={{ padding: cellPad, fontFamily: 'monospace', fontSize: headerSize }}>{product}</td>
                      <td style={{ padding: cellPad, color: theme.colors.textMuted, fontSize: headerSize }}>
                        {new Date(d.created_at).toLocaleTimeString()}
                      </td>
                      <td
                        style={{ padding: cellPad, fontFamily: 'monospace', fontSize: headerSize, maxWidth: 88, overflow: 'hidden', textOverflow: 'ellipsis' }}
                        title={d.algorithm_id}
                      >
                        {d.algorithm_id}
                      </td>
                      <td style={{ padding: cellPad, fontSize: headerSize }}>{detectionMode(d)}</td>
                      <td style={{ padding: cellPad }}>
                        <VerdictBadge verdict={d.verdict} />
                      </td>
                      <td style={{ padding: cellPad, fontFamily: 'monospace' }}>{(d.confidence * 100).toFixed(0)}%</td>
                      <td style={{ padding: cellPad, fontFamily: 'monospace', fontSize: headerSize }}>{defectCount(d)}</td>
                      <td style={{ padding: cellPad }} onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          onClick={() => handleRowClick(d)}
                          style={{
                            fontSize: headerSize,
                            padding: '2px 8px',
                            border: `1px solid ${theme.colors.border}`,
                            borderRadius: 4,
                            background: theme.colors.card,
                            cursor: 'pointer',
                            color: theme.colors.primary,
                            fontWeight: 600,
                          }}
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  );
                }
                return (
                  <tr
                    key={d.id}
                    onClick={() => handleRowClick(d)}
                    style={{
                      borderBottom: `1px solid ${theme.colors.border}`,
                      cursor: 'pointer',
                      background: selectedId === d.id ? theme.colors.activeBg : 'white',
                      height: compact ? 38 : 44,
                    }}
                  >
                    <td style={{ padding: cellPad, fontFamily: 'monospace', fontSize: headerSize }}>{product}</td>
                    <td style={{ padding: cellPad }}>
                      <VerdictBadge verdict={d.verdict} />
                    </td>
                    <td style={{ padding: cellPad, fontFamily: 'monospace', fontSize: headerSize }}>{defectCount(d)}</td>
                    <td style={{ padding: cellPad, fontFamily: 'monospace' }}>{(d.confidence * 100).toFixed(0)}%</td>
                    <td style={{ padding: cellPad }} onClick={(e) => e.stopPropagation()}>
                      {ticket ? (
                        <Link
                          to="/tickets"
                          style={{ display: 'inline-flex', flexDirection: 'column', gap: 2, fontSize: headerSize, color: theme.colors.primary, fontWeight: 500, textDecoration: 'none' }}
                        >
                          <span>{ticket.ticket_id}</span>
                          <StatusBadge status={ticket.status} />
                        </Link>
                      ) : d.verdict === 'FAIL' ? (
                        <span style={{ fontSize: headerSize, color: theme.colors.warning }}>Pending</span>
                      ) : (
                        <span style={{ fontSize: headerSize, color: theme.colors.textMuted }}>—</span>
                      )}
                    </td>
                    <td style={{ padding: cellPad, color: theme.colors.textMuted, fontSize: headerSize }}>
                      {new Date(d.created_at).toLocaleTimeString()}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
