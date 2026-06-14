import { Link } from 'react-router-dom';
import { SeverityBadge } from '../SeverityBadge';
import { industrial } from '../../styles/industrial';
import type { Ticket } from '../../types';

interface PendingReviewListProps {
  tickets: Ticket[];
}

export default function PendingReviewList({ tickets }: PendingReviewListProps) {
  return (
    <div style={{ background: industrial.card, border: `1px solid ${industrial.border}`, borderRadius: 8, padding: 16, height: '100%' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <h3 style={{ fontSize: 13, fontWeight: 600, color: industrial.text }}>Pending Review</h3>
        <Link to="/tickets" style={{ fontSize: 11, color: industrial.primary, textDecoration: 'none', fontWeight: 600 }}>
          View all
        </Link>
      </div>
      {tickets.length === 0 ? (
        <p style={{ fontSize: 12, color: industrial.textMuted }}>No open tickets</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {tickets.slice(0, 5).map((t) => (
            <div
              key={t.id}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: '8px 10px',
                borderRadius: 8,
                border: `1px solid ${industrial.border}`,
                background: '#FAFAFA',
              }}
            >
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: industrial.text }}>{t.defect_type}</div>
                <div style={{ fontSize: 10, color: industrial.textMuted, fontFamily: 'monospace' }}>{t.ticket_id}</div>
              </div>
              <SeverityBadge severity={t.severity} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
