import type { ReactNode } from 'react';
import { theme } from '../../styles/theme';

interface InspectionGridLayoutProps {
  alerts?: ReactNode;
  isSetup: boolean;
  setupWizard?: ReactNode;
  topLeft?: ReactNode;
  topCenter?: ReactNode;
  topRight?: ReactNode;
  bottomRow?: ReactNode;
  footer?: ReactNode;
}

export default function InspectionGridLayout({
  alerts,
  isSetup,
  setupWizard,
  topLeft,
  topCenter,
  topRight,
  bottomRow,
  footer,
}: InspectionGridLayoutProps) {
  if (isSetup) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, gap: theme.spacing.sm }}>
        {alerts}
        <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>{setupWizard}</div>
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateRows: 'auto minmax(340px, 1fr) minmax(180px, 34vh) auto',
        flex: 1,
        minHeight: 0,
        gap: theme.spacing.sm,
        overflow: 'hidden',
      }}
    >
      {alerts && <div style={{ minHeight: 0 }}>{alerts}</div>}

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 2fr 1fr',
          gap: 10,
          minHeight: 0,
          overflow: 'hidden',
        }}
      >
        <div style={{ minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>{topLeft}</div>
        <div style={{ minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>{topCenter}</div>
        <div style={{ minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 8 }}>{topRight}</div>
      </div>

      {bottomRow && (
        <div
          className="inspection-bottom-row"
          style={{ minHeight: 180, display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}
        >
          {bottomRow}
        </div>
      )}

      {footer && (
        <div style={{ flexShrink: 0, display: 'flex', flexDirection: 'column', gap: theme.spacing.xs }}>{footer}</div>
      )}
    </div>
  );
}
