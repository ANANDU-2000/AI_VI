import type { LucideIcon } from 'lucide-react';
import { card, industrial } from '../../styles/industrial';

interface KpiStatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  icon: LucideIcon;
  accent?: string;
  accentBg?: string;
}

export default function KpiStatCard({
  label,
  value,
  subtext,
  icon: Icon,
  accent = industrial.primary,
  accentBg = '#EEF2FF',
}: KpiStatCardProps) {
  return (
    <div style={{ ...card, padding: 16, display: 'flex', flexDirection: 'column', gap: 12, minHeight: 110 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div
          style={{
            width: 40,
            height: 40,
            borderRadius: 10,
            background: accentBg,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon size={18} color={accent} />
        </div>
      </div>
      <div>
        <div style={{ fontSize: 11, color: industrial.textMuted, fontWeight: 500, marginBottom: 4 }}>{label}</div>
        <div style={{ fontSize: 26, fontWeight: 700, color: industrial.text, lineHeight: 1.1 }}>{value}</div>
        {subtext && (
          <div style={{ fontSize: 11, color: industrial.textSecondary, marginTop: 6 }}>{subtext}</div>
        )}
      </div>
    </div>
  );
}
