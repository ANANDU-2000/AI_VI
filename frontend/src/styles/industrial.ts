import type { CSSProperties } from 'react';

export const industrial = {
  bg: '#F8FAFC',
  card: '#FFFFFF',
  panel: '#F1F5F9',
  border: '#E2E8F0',
  text: '#0F172A',
  textSecondary: '#475569',
  textMuted: '#94A3B8',
  primary: '#2563EB',
  success: '#16A34A',
  warning: '#F59E0B',
  danger: '#DC2626',
  sidebar: '#1E3A8A',
  sidebarCollapsed: 72,
  sidebarExpanded: 260,
} as const;

export const card: CSSProperties = {
  background: industrial.card,
  border: `1px solid ${industrial.border}`,
  borderRadius: 8,
  padding: 12,
};

export const sectionLabel: CSSProperties = {
  fontSize: 11,
  fontWeight: 600,
  color: industrial.textSecondary,
  textTransform: 'uppercase',
  letterSpacing: '0.08em',
};

export function statusBadge(status: string): CSSProperties {
  const map: Record<string, { bg: string; color: string }> = {
    live: { bg: '#DCFCE7', color: industrial.success },
    requires_model: { bg: '#FEF3C7', color: industrial.warning },
    requires_api_key: { bg: '#EEF2FF', color: industrial.primary },
    planned: { bg: '#F1F5F9', color: industrial.textMuted },
  };
  const s = map[status] ?? map.planned;
  return {
    fontSize: 10,
    fontWeight: 700,
    padding: '2px 8px',
    borderRadius: 999,
    background: s.bg,
    color: s.color,
    textTransform: 'uppercase',
  };
}
