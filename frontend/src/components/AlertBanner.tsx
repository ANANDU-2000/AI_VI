interface AlertBannerProps {
  message: string;
  type?: 'error' | 'warning' | 'info';
}

export default function AlertBanner({ message, type = 'info' }: AlertBannerProps) {
  const styles = {
    error: { background: '#FEF2F2', border: '1px solid #FECACA', color: '#DC2626' },
    warning: { background: '#FEF3C7', border: '1px solid #FDE68A', color: '#D97706' },
    info: { background: '#EEF2FF', border: '1px solid #DBEAFE', color: '#2563EB' },
  };
  const s = styles[type];
  return (
    <div style={{ ...s, borderRadius: 8, padding: '8px 12px', fontSize: 13 }}>{message}</div>
  );
}
