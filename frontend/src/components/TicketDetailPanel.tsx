import { useState } from 'react';
import { CheckCircle, RotateCcw, Trash2 } from 'lucide-react';
import { imageUrl } from '../api/client';
import SurfaceCard from './layout/SurfaceCard';
import { SeverityBadge } from './SeverityBadge';
import { StatusBadge } from './StatusBadge';
import { theme } from '../styles/theme';
import type { Ticket } from '../types';

interface TicketDetailPanelProps {
  ticket: Ticket | null;
  onApprove: (action: string, notes: string, rootCause: string, ownerTeam: string) => void;
  onReject: (notes: string, rootCause: string, ownerTeam: string) => void;
  onEscalate: (notes: string, rootCause: string, ownerTeam: string) => void;
  onAssignReview?: () => void;
  loading?: boolean;
}

const ROOT_CAUSES = ['assembly', 'painting', 'packaging', 'machining', 'labeling', 'unknown'];
const EDGE_ALGORITHMS = new Set(['canny_edge', 'canny_contour', 'template_match']);

function EvidenceCell({
  label,
  path,
  alt,
  caption,
}: {
  label: string;
  path?: string | null;
  alt: string;
  caption?: string;
}) {
  return (
    <div>
      <p style={{ fontSize: 11, fontWeight: 500, color: theme.colors.textMuted, textTransform: 'uppercase', marginBottom: 6 }}>{label}</p>
      {path ? (
        <>
          <img
            src={imageUrl(path)}
            alt={alt}
            style={{
              width: '100%',
              minHeight: 140,
              maxHeight: 200,
              objectFit: 'contain',
              borderRadius: theme.radius.sm,
              background: theme.colors.panel,
              border: `1.5px solid ${theme.colors.border}`,
            }}
          />
          {caption && (
            <p style={{ fontSize: 11, color: theme.colors.warning, margin: '6px 0 0', fontStyle: 'italic' }}>{caption}</p>
          )}
        </>
      ) : (
        <div
          style={{
            minHeight: 140,
            background: theme.colors.panel,
            borderRadius: theme.radius.sm,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: theme.colors.textMuted,
            fontSize: 13,
            border: `1.5px solid ${theme.colors.border}`,
          }}
        >
          No {label.toLowerCase()} available
        </div>
      )}
    </div>
  );
}

export default function TicketDetailPanel({
  ticket,
  onApprove,
  onReject,
  onEscalate,
  onAssignReview,
  loading,
}: TicketDetailPanelProps) {
  const [notes, setNotes] = useState('');
  const [rootCause, setRootCause] = useState('unknown');
  const [ownerTeam, setOwnerTeam] = useState('');

  if (!ticket) {
    return (
      <SurfaceCard style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: theme.colors.textMuted }}>
        Select a ticket to review evidence and take action
      </SurfaceCard>
    );
  }

  const params = ticket.defect_params;
  const isOpen = ['open', 'under_review', 'reviewed', 'escalated'].includes(ticket.status);
  const showDisposition = ['open', 'under_review'].includes(ticket.status);
  const algoId = ticket.algorithm_used ?? ticket.algorithm_id ?? '';
  const edgeCaption = EDGE_ALGORITHMS.has(algoId) ? 'Edge diff overlay — alignment sensitive' : undefined;

  const dispositionButtons = (
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
      <p style={{ width: '100%', fontSize: 12, fontWeight: 600, color: theme.colors.textSecondary, margin: '0 0 4px' }}>
        Product disposition
      </p>
      {[
        ['REMOVE_PRODUCT', 'Remove from Line', Trash2],
        ['PASS_THROUGH', 'Pass Through', CheckCircle],
        ['RECHECK', 'Re-check', RotateCcw],
      ].map(([action, label, Icon]) => (
        <button
          key={action as string}
          type="button"
          disabled={loading}
          onClick={() => onApprove(action as string, notes, rootCause, ownerTeam)}
          className="btn-ghost"
          style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12 }}
        >
          <Icon size={14} /> {label as string}
        </button>
      ))}
    </div>
  );

  return (
    <SurfaceCard className="scroll-panel" style={{ height: '100%', overflowY: 'auto' }} padding={20}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <h2 style={{ fontSize: 20, fontWeight: 600, color: theme.colors.text, margin: 0 }}>{ticket.ticket_id}</h2>
        <span style={{ fontSize: 13, fontFamily: 'monospace', color: theme.colors.textSecondary }}>{ticket.product_id}</span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
        <EvidenceCell label="Original" path={ticket.raw_image_path} alt="Original" />
        <EvidenceCell label="Detected" path={ticket.annotated_image_path} alt="Detected" caption={edgeCaption} />
        <EvidenceCell label="Difference" path={ticket.diff_image_path} alt="Difference" />
        <EvidenceCell label="Heatmap" path={ticket.heatmap_path} alt="Heatmap" />
      </div>

      {showDisposition && dispositionButtons}

      <div style={{ display: 'flex', gap: 8, marginBottom: 16, marginTop: showDisposition ? 16 : 0 }}>
        <SeverityBadge severity={ticket.severity} />
        <StatusBadge status={ticket.status} />
      </div>

      <table style={{ width: '100%', fontSize: 14, marginBottom: 16 }}>
        <tbody>
          {[
            ['Defect Type', ticket.defect_type],
            ['Location', params?.defect_location ?? 'N/A'],
            ['Defect Area', params ? `${params.defect_area_px} px²` : 'N/A'],
            ['Confidence', ticket.confidence != null ? `${(ticket.confidence * 100).toFixed(1)}%` : 'N/A'],
            ['Algorithm', algoId || 'N/A'],
            ['Root Cause', ticket.root_cause ?? '—'],
            ['Owner Team', ticket.owner_team ?? '—'],
          ].map(([k, v]) => (
            <tr key={k as string} style={{ borderBottom: `1px solid ${theme.colors.border}` }}>
              <td style={{ color: theme.colors.textSecondary, padding: '8px 0', width: '40%' }}>{k}</td>
              <td style={{ fontFamily: 'monospace', padding: '8px 0' }}>{v}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {(ticket.audit_trail?.length ?? 0) > 0 && (
        <div style={{ marginBottom: 16 }}>
          <p style={{ fontSize: 11, fontWeight: 500, color: theme.colors.textMuted, textTransform: 'uppercase', marginBottom: 6 }}>Audit Trail</p>
          <div style={{ maxHeight: 120, overflowY: 'auto', fontSize: 13, background: theme.colors.panel, borderRadius: theme.radius.sm, padding: 12 }}>
            {ticket.audit_trail!.map((entry, i) => (
              <div key={i} style={{ marginBottom: 6, paddingBottom: 6, borderBottom: i < ticket.audit_trail!.length - 1 ? `1px solid ${theme.colors.border}` : 'none' }}>
                <span style={{ fontWeight: 500 }}>{entry.action}</span>
                <span style={{ color: theme.colors.textMuted, marginLeft: 8 }}>{entry.actor}</span>
                <div style={{ color: theme.colors.textSecondary, fontSize: 12 }}>{new Date(entry.timestamp).toLocaleString()}</div>
                {entry.notes && <div style={{ color: theme.colors.textSecondary }}>{entry.notes}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      {isOpen && (
        <div style={{ borderTop: `1px solid ${theme.colors.border}`, paddingTop: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
            <div>
              <label style={{ fontSize: 11, color: theme.colors.textMuted, fontWeight: 500 }}>Root cause</label>
              <select
                value={rootCause}
                onChange={(e) => setRootCause(e.target.value)}
                className="input"
                style={{ width: '100%', marginTop: 4 }}
              >
                {ROOT_CAUSES.map((rc) => (
                  <option key={rc} value={rc}>{rc}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={{ fontSize: 11, color: theme.colors.textMuted, fontWeight: 500 }}>Owner team</label>
              <input
                value={ownerTeam}
                onChange={(e) => setOwnerTeam(e.target.value)}
                placeholder="e.g. QA Line 2"
                className="input"
                style={{ width: '100%', marginTop: 4 }}
              />
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {onAssignReview && ticket.status === 'open' && (
              <button type="button" disabled={loading} onClick={onAssignReview} className="btn-ghost" style={{ fontSize: 13 }}>
                Assign Review
              </button>
            )}
            <button
              type="button"
              disabled={loading}
              onClick={() => onApprove('REMOVE_PRODUCT', notes, rootCause, ownerTeam)}
              className="btn-danger"
              style={{ flex: 1, minWidth: 140, fontSize: 13 }}
            >
              Approve — Defect Confirmed
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => onReject(notes, rootCause, ownerTeam)}
              className="btn-ghost"
              style={{ flex: 1, minWidth: 140, fontSize: 13 }}
            >
              Reject — False Positive
            </button>
            <button
              type="button"
              disabled={loading}
              onClick={() => onEscalate(notes, rootCause, ownerTeam)}
              className="btn-ghost"
              style={{ fontSize: 13, background: theme.colors.warnBg, color: theme.colors.warn, border: `1.5px solid ${theme.colors.warnBorder}` }}
            >
              Escalate
            </button>
          </div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Inspector notes (optional)"
            rows={3}
            className="input"
            style={{ width: '100%', marginTop: 12, resize: 'none' }}
          />
        </div>
      )}
    </SurfaceCard>
  );
}
