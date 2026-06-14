import type { LucideIcon } from 'lucide-react';
import { theme } from '../../styles/theme';

export interface KpiItem {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: LucideIcon;
  accent?: string;
}

interface KpiRowProps {
  items: KpiItem[];
  className?: string;
}

export default function KpiRow({ items, className = 'inspection-kpi-row' }: KpiRowProps) {
  return (
    <div
      className={className}
      style={{
        display: 'grid',
        gridTemplateColumns: `repeat(${items.length}, 1fr)`,
        gap: theme.spacing.sm,
      }}
    >
      {items.map((item) => (
        <div
          key={item.label}
          style={{
            background: theme.colors.card,
            borderRadius: theme.radius.md,
            boxShadow: theme.shadow.sm,
            padding: theme.spacing.sm,
            display: 'flex',
            alignItems: 'flex-start',
            gap: 12,
          }}
        >
          {item.icon && (
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: theme.radius.sm,
                background: theme.colors.panel,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <item.icon size={18} color={item.accent ?? theme.colors.primary} />
            </div>
          )}
          <div>
            <div style={{ fontSize: 13, fontWeight: 500, color: theme.colors.textMuted, marginBottom: 4 }}>{item.label}</div>
            <div style={{ fontSize: 28, fontWeight: 600, color: item.accent ?? theme.colors.text, fontFamily: 'monospace', lineHeight: 1.1 }}>
              {item.value}
            </div>
            {item.subtext && (
              <div style={{ fontSize: 12, fontWeight: 400, color: theme.colors.textSecondary, marginTop: 4 }}>{item.subtext}</div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
