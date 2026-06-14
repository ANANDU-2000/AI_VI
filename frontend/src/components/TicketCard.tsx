import { imageUrl } from '../api/client';
import { SeverityBadge } from './SeverityBadge';
import { StatusBadge } from './StatusBadge';
import type { Ticket } from '../types';

interface TicketCardProps {
  ticket: Ticket;
  active: boolean;
  selected: boolean;
  onSelect: () => void;
  onToggleCheck: (checked: boolean) => void;
}

const severityColor: Record<string, string> = {
  HIGH: '#DC2626',
  MEDIUM: '#D97706',
  LOW: '#16A34A',
};

export default function TicketCard({
  ticket,
  active,
  selected,
  onSelect,
  onToggleCheck,
}: TicketCardProps) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => e.key === 'Enter' && onSelect()}
      style={{
        padding: '12px 14px',
        borderBottom: '1px solid #F1F5F9',
        borderLeft: `4px solid ${severityColor[ticket.severity] ?? '#94A3B8'}`,
        background: active ? '#EEF2FF' : 'white',
        cursor: 'pointer',
        display: 'flex',
        gap: 8,
      }}
    >
      <input
        type="checkbox"
        checked={selected}
        onChange={(e) => {
          e.stopPropagation();
          onToggleCheck(e.target.checked);
        }}
        onClick={(e) => e.stopPropagation()}
        style={{ marginTop: 4, accentColor: '#2563EB' }}
      />
      {ticket.annotated_image_path && (
        <img
          src={imageUrl(ticket.annotated_image_path)}
          alt=""
          style={{ width: 48, height: 40, objectFit: 'cover', borderRadius: 6, border: '1px solid #DBEAFE', flexShrink: 0 }}
        />
      )}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: '#0F172A', fontFamily: 'monospace' }}>
            {ticket.ticket_id}
          </span>
          <SeverityBadge severity={ticket.severity} />
        </div>
        <div style={{ fontSize: 12, color: '#475569', marginTop: 4 }}>
          {ticket.defect_type} · {ticket.product_category ?? 'Unknown category'}
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, alignItems: 'center' }}>
          <StatusBadge status={ticket.status} />
          <span style={{ fontSize: 10, color: '#94A3B8' }}>{new Date(ticket.created_at).toLocaleString()}</span>
        </div>
      </div>
    </div>
  );
}
