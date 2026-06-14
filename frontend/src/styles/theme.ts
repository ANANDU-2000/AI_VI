import type { CSSProperties } from 'react';

export const theme = {
  colors: {
    primary: '#2563EB',
    success: '#16A34A',
    warning: '#D97706',
    error: '#DC2626',
    bg: '#F0F4FF',
    card: '#FFFFFF',
    panel: '#F8FAFF',
    sidebar: '#1E3A8A',
    sidebarHover: '#1E40AF',
    border: '#E2E8F8',
    borderActive: '#93C5FD',
    borderStrong: '#3B82F6',
    text: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#94A3B8',
    activeBg: '#EFF6FF',
    pass: '#16A34A',
    passBg: '#F0FDF4',
    passBorder: '#BBF7D0',
    fail: '#DC2626',
    failBg: '#FEF2F2',
    warn: '#D97706',
    warnBg: '#FFFBEB',
    warnBorder: '#FDE68A',
    errorBg: '#F5F3FF',
  },
  shadow: {
    sm: '0 1px 3px rgba(15, 23, 42, 0.06), 0 1px 2px rgba(15, 23, 42, 0.04)',
    md: '0 4px 12px rgba(15, 23, 42, 0.10), 0 2px 4px rgba(15, 23, 42, 0.06)',
    sidebar: '4px 0 24px rgba(30, 58, 138, 0.12)',
    modal: '0 20px 60px rgba(15, 23, 42, 0.18)',
  },
  spacing: {
    xs: 8,
    sm: 16,
    md: 20,
    lg: 32,
    pagePad: 20,
    cardPad: 12,
    gap: 12,
    gapSm: 8,
  },
  radius: {
    sm: 8,
    md: 10,
    lg: 14,
    card: 14,
  },
  layout: {
    headerH: 56,
    sidebarW: 220,
  },
} as const;

/** @deprecated Use theme.colors — kept for migration from tokens.ts */
export const colors = {
  bg: theme.colors.bg,
  card: theme.colors.card,
  panel: theme.colors.panel,
  sidebar: theme.colors.sidebar,
  border: theme.colors.border,
  borderStrong: theme.colors.borderActive,
  text: theme.colors.text,
  textSecondary: theme.colors.textSecondary,
  textMuted: theme.colors.textMuted,
  primary: theme.colors.primary,
  pass: theme.colors.pass,
  fail: theme.colors.fail,
  warn: theme.colors.warn,
};

export const typography = {
  pageTitle: { fontSize: 24, fontWeight: 700, color: theme.colors.text, lineHeight: 1.2, letterSpacing: '-0.01em' } as CSSProperties,
  section: { fontSize: 18, fontWeight: 600, color: theme.colors.text } as CSSProperties,
  cardTitle: { fontSize: 14, fontWeight: 600, color: theme.colors.text } as CSSProperties,
  subtitle: { fontSize: 14, fontWeight: 600, color: theme.colors.textSecondary, textTransform: 'uppercase' as const, letterSpacing: '0.06em' } as CSSProperties,
  table: { fontSize: 14, fontWeight: 400, color: theme.colors.text } as CSSProperties,
  body: { fontSize: 14, color: theme.colors.text } as CSSProperties,
  kpiValue: { fontSize: 28, fontWeight: 600, color: theme.colors.text, fontFamily: "'JetBrains Mono', monospace" } as CSSProperties,
  kpiLabel: { fontSize: 13, fontWeight: 500, color: theme.colors.textMuted } as CSSProperties,
  caption: { fontSize: 12, fontWeight: 400, color: theme.colors.textSecondary } as CSSProperties,
  mono: { fontFamily: "'JetBrains Mono', monospace" } as CSSProperties,
};

export const cardStyle: CSSProperties = {
  background: theme.colors.card,
  border: `1.5px solid ${theme.colors.border}`,
  borderRadius: theme.radius.card,
  padding: theme.spacing.cardPad,
  boxShadow: theme.shadow.sm,
};

export function surfaceCard(padding = theme.spacing.sm): CSSProperties {
  return {
    ...cardStyle,
    padding,
  };
}
