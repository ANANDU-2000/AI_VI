export function StepNumber({ n, complete }: { n: number; complete: boolean }) {
  return (
    <div
      style={{
        width: 28,
        height: 28,
        borderRadius: '50%',
        background: complete ? '#DCFCE7' : '#EEF2FF',
        border: `2px solid ${complete ? '#16A34A' : '#2563EB'}`,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: 12,
        fontWeight: 700,
        color: complete ? '#16A34A' : '#2563EB',
        flexShrink: 0,
      }}
    >
      {complete ? '✓' : n}
    </div>
  );
}
