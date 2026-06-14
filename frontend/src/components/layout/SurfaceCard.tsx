import type { CSSProperties, ReactNode } from 'react';
import { theme } from '../../styles/theme';

interface SurfaceCardProps {
  children: ReactNode;
  style?: CSSProperties;
  padding?: number;
  className?: string;
  title?: string;
  glass?: boolean;
}

export default function SurfaceCard({
  children,
  style,
  padding = theme.spacing.sm,
  className = '',
  title,
  glass,
}: SurfaceCardProps) {
  const baseClass = glass ? 'glass-panel' : 'card';
  return (
    <div
      className={`${baseClass} ${className}`.trim()}
      style={{
        padding,
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        ...style,
      }}
    >
      {title && (
        <h3 style={{ fontSize: 14, fontWeight: 600, color: theme.colors.text, margin: '0 0 12px' }}>{title}</h3>
      )}
      {children}
    </div>
  );
}
