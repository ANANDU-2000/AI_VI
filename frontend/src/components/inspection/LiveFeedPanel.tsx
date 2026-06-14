import type { ReactNode } from 'react';
import { theme } from '../../styles/theme';

interface LiveFeedPanelProps {
  children: ReactNode;
  processing?: boolean;
  isLive?: boolean;
  connected?: boolean;
  statusBar?: ReactNode;
}

export default function LiveFeedPanel({ children, processing, isLive, connected, statusBar }: LiveFeedPanelProps) {
  return (
    <div
      style={{
        background: theme.colors.card,
        borderRadius: theme.radius.md,
        boxShadow: theme.shadow.sm,
        padding: 12,
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
        borderLeft: isLive && connected ? `3px solid ${theme.colors.success}` : undefined,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexShrink: 0 }}>
        <p style={{ fontSize: 16, fontWeight: 500, color: theme.colors.text, margin: 0 }}>{isLive ? 'Live Feed' : 'Preview'}</p>
        {statusBar}
      </div>
      <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>{children}</div>
      {processing && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: 'rgba(255,255,255,0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 14,
            fontWeight: 500,
            color: theme.colors.primary,
          }}
        >
          Inspecting…
        </div>
      )}
    </div>
  );
}
