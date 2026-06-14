import type { CSSProperties, ReactNode } from 'react';
import { theme } from '../../styles/theme';

interface Grid12Props {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

export default function Grid12({ children, className = 'inspection-grid', style }: Grid12Props) {
  return (
    <div
      className={className}
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(12, 1fr)',
        gap: theme.spacing.sm,
        ...style,
      }}
    >
      {children}
    </div>
  );
}

export function GridCol({
  span,
  children,
  style,
}: {
  span: number;
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <div style={{ gridColumn: `span ${span}`, minHeight: 0, display: 'flex', flexDirection: 'column', ...style }}>
      {children}
    </div>
  );
}
