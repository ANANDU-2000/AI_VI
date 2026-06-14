import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  fetchTickets,
  getTicket,
  updateTicket,
} from '../api/client';
import AlertBanner from '../components/AlertBanner';
import SurfaceCard from '../components/layout/SurfaceCard';
import PageShell from '../components/PageShell';
import TicketCard from '../components/TicketCard';
import TicketDetailPanel from '../components/TicketDetailPanel';
import { useWebSocket } from '../hooks/useWebSocket';
import { playAlert } from '../utils/sound';
import { theme } from '../styles/theme';
import type { Ticket, WsMessage } from '../types';

function FilterPill({
  label,
  active,
  onClick,
  color,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  color?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        padding: '4px 10px',
        borderRadius: 999,
        fontSize: 11,
        fontWeight: 600,
        border: `1.5px solid ${active ? (color ?? theme.colors.primary) : theme.colors.border}`,
        background: active ? (color ? `${color}15` : theme.colors.activeBg) : theme.colors.card,
        color: active ? (color ?? theme.colors.primary) : theme.colors.textSecondary,
        cursor: 'pointer',
      }}
    >
      {label}
    </button>
  );
}

export default function Tickets() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<Ticket | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<number>>(new Set());
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [sessionId, setSessionId] = useState<number | null>(null);

  const load = useCallback(() => {
    fetchTickets({ status: statusFilter || undefined, limit: 100 })
      .then(setTickets)
      .catch((e) => setError(e.message));
  }, [statusFilter]);

  useEffect(() => {
    const raw = sessionStorage.getItem('aivi_session');
    if (raw) setSessionId(JSON.parse(raw).id);
    load();
  }, [load]);

  useEffect(() => {
    if (selectedId == null) {
      setSelectedDetail(null);
      return;
    }
    getTicket(selectedId)
      .then(setSelectedDetail)
      .catch((e) => setError(e.message));
  }, [selectedId, tickets]);

  const onWsMessage = useCallback(
    (msg: WsMessage) => {
      if (msg.type !== 'ticket_created' || !msg.ticket) return;
      if (msg.ticket.severity === 'HIGH') playAlert('ticket');
      const t = msg.ticket;
      setTickets((prev) => (prev.some((x) => x.id === t.id) ? prev : [t, ...prev]));
    },
    []
  );

  useWebSocket(sessionId, onWsMessage);

  const filteredTickets = useMemo(() => {
    if (!statusFilter) return tickets;
    return tickets.filter((t) => t.status === statusFilter);
  }, [tickets, statusFilter]);

  const refreshAfterAction = async (id: number) => {
    await load();
    const detail = await getTicket(id);
    setSelectedDetail(detail);
  };

  const handleApprove = async (action: string, notes: string, rootCause: string, ownerTeam: string) => {
    if (!selectedId) return;
    setLoading(true);
    try {
      await updateTicket(selectedId, 'approved', notes || undefined, action, 'Inspector', rootCause, ownerTeam);
      await refreshAfterAction(selectedId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Approve failed');
    } finally {
      setLoading(false);
    }
  };

  const handleReject = async (notes: string, rootCause: string, ownerTeam: string) => {
    if (!selectedId) return;
    setLoading(true);
    try {
      await updateTicket(selectedId, 'rejected', notes || undefined, undefined, 'Inspector', rootCause, ownerTeam);
      await refreshAfterAction(selectedId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Reject failed');
    } finally {
      setLoading(false);
    }
  };

  const handleEscalate = async (notes: string, rootCause: string, ownerTeam: string) => {
    if (!selectedId) return;
    setLoading(true);
    try {
      await updateTicket(selectedId, 'escalated', notes || undefined, undefined, 'Inspector', rootCause, ownerTeam);
      await refreshAfterAction(selectedId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Escalate failed');
    } finally {
      setLoading(false);
    }
  };

  const handleAssignReview = async () => {
    if (!selectedId) return;
    setLoading(true);
    try {
      await updateTicket(selectedId, 'under_review', undefined, undefined, 'Inspector');
      await refreshAfterAction(selectedId);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Assign failed');
    } finally {
      setLoading(false);
    }
  };
  return (
    <PageShell title="Inspection Tickets" noScroll>
      {error && (
        <div style={{ marginBottom: 12, flexShrink: 0 }}>
          <AlertBanner message={error} type="error" />
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '360px 1fr', gap: 16, flex: 1, minHeight: 0, height: '100%' }}>
        <SurfaceCard style={{ overflow: 'hidden', padding: 0, display: 'flex', flexDirection: 'column', minHeight: 0 }} padding={0}>
          <div style={{ padding: '12px 16px', borderBottom: `1px solid ${theme.colors.border}`, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <FilterPill label="All" active={!statusFilter} onClick={() => setStatusFilter('')} />
            <FilterPill label="Open" active={statusFilter === 'open'} onClick={() => setStatusFilter('open')} color="#DC2626" />
            <FilterPill label="Under Review" active={statusFilter === 'under_review'} onClick={() => setStatusFilter('under_review')} color="#2563EB" />
            <FilterPill label="Approved" active={statusFilter === 'approved'} onClick={() => setStatusFilter('approved')} color="#16A34A" />
            <FilterPill label="Rejected" active={statusFilter === 'rejected'} onClick={() => setStatusFilter('rejected')} />
            <FilterPill label="Resolved" active={statusFilter === 'resolved'} onClick={() => setStatusFilter('resolved')} color="#64748B" />
            <FilterPill label="Escalated" active={statusFilter === 'escalated'} onClick={() => setStatusFilter('escalated')} color="#D97706" />
          </div>
          <div style={{ flex: 1, overflowY: 'auto' }}>
            {filteredTickets.length === 0 ? (
              <p style={{ padding: 24, textAlign: 'center', color: theme.colors.textMuted, fontSize: 14 }}>No tickets found</p>
            ) : (
              filteredTickets.map((t) => (
                <TicketCard
                  key={t.id}
                  ticket={t}
                  active={selectedId === t.id}
                  selected={checkedIds.has(t.id)}
                  onSelect={() => setSelectedId(t.id)}
                  onToggleCheck={(c) => {
                    setCheckedIds((prev) => {
                      const next = new Set(prev);
                      if (c) next.add(t.id);
                      else next.delete(t.id);
                      return next;
                    });
                  }}
                />
              ))
            )}
          </div>
        </SurfaceCard>

        <TicketDetailPanel
          ticket={selectedDetail}
          onApprove={handleApprove}
          onReject={handleReject}
          onEscalate={handleEscalate}
          onAssignReview={handleAssignReview}
          loading={loading}
        />
      </div>
    </PageShell>
  );
}
