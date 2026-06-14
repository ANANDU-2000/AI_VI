import type { ReactNode } from 'react';
import { typography } from '../styles/theme';

interface PageShellProps {
  title: string;
  subtitle?: string;
  toolbar?: ReactNode;
  children: ReactNode;
  noScroll?: boolean;
  hideHeader?: boolean;
  compact?: boolean;
}

export default function PageShell({ title, subtitle, toolbar, children, noScroll, hideHeader, compact }: PageShellProps) {
  return (
    <div
      className="page-shell"
      style={{
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        overflow: 'hidden',
        ...(compact ? { height: '100%', flex: 1 } : {}),
      }}
    >
      {!hideHeader && (
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 16, flexShrink: 0 }}>
          <div>
            <h1 style={{ ...typography.pageTitle, margin: 0 }}>{title}</h1>
            {subtitle && <p style={{ ...typography.caption, margin: '6px 0 0' }}>{subtitle}</p>}
          </div>
          {toolbar}
        </div>
      )}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          overflow: noScroll ? 'hidden' : 'auto',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        {children}
      </div>
    </div>
  );
}

export function ScrollPanel({ children, style }: { children: ReactNode; style?: React.CSSProperties }) {
  return (
    <div className="scroll-panel" style={{ flex: 1, minHeight: 0, overflow: 'auto', ...style }}>
      {children}
    </div>
  );
}
