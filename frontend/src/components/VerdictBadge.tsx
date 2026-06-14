interface VerdictBadgeProps {
  verdict: 'PASS' | 'FAIL' | 'ERROR' | string;
  large?: boolean;
}

export function VerdictBadge({ verdict, large }: VerdictBadgeProps) {
  const normalized = verdict.toUpperCase();
  const classMap: Record<string, { cls: string; label: string }> = {
    PASS: { cls: 'badge-pass', label: '✓ PASS' },
    FAIL: { cls: 'badge-fail', label: '✗ FAIL' },
    ERROR: { cls: 'badge-warn', label: '⚠ ERROR' },
  };
  const config = classMap[normalized] ?? { cls: 'badge-warn', label: verdict };

  return (
    <span
      className={`badge ${config.cls}`}
      style={{
        padding: large ? '6px 14px' : undefined,
        fontSize: large ? 14 : undefined,
      }}
    >
      {config.label}
    </span>
  );
}
