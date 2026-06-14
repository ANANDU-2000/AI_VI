export function SeverityBadge({ severity }: { severity: 'HIGH' | 'MEDIUM' | 'LOW' | string }) {
  const config = {
    HIGH: { bg: '#FEE2E2', color: '#DC2626' },
    MEDIUM: { bg: '#FEF3C7', color: '#D97706' },
    LOW: { bg: '#DCFCE7', color: '#16A34A' },
  }[severity as 'HIGH' | 'MEDIUM' | 'LOW'] ?? { bg: '#F1F5F9', color: '#94A3B8' };

  return (
    <span
      style={{
        background: config.bg,
        color: config.color,
        padding: '2px 8px',
        borderRadius: 999,
        fontSize: 10,
        fontWeight: 700,
      }}
    >
      {severity}
    </span>
  );
}
