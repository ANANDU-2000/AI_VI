export function StatusBadge({ status }: { status: string }) {
  const classMap: Record<string, string> = {
    open: 'badge-fail',
    under_review: 'badge-rule',
    reviewed: 'badge-ai',
    approved: 'badge-pass',
    rejected: 'badge-warn',
    resolved: 'badge-warn',
    escalated: 'badge-warn',
  };
  const cls = classMap[status] ?? 'badge-warn';

  return <span className={`badge ${cls}`}>{status.replace('_', ' ')}</span>;
}
