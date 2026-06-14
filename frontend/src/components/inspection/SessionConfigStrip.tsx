import { RefreshCw, Settings2 } from 'lucide-react';
import SurfaceCard from '../layout/SurfaceCard';
import { theme } from '../../styles/theme';
import type { InputMode } from '../../types';

interface SessionConfigStripProps {
  inputMode: InputMode;
  algorithms: string[];
  referenceReady: boolean;
  onChangeSetup: () => void;
}

const INPUT_LABELS: Record<InputMode, string> = {
  camera: 'Live Camera',
  video: 'Video File',
  image: 'Image Batch',
};

export default function SessionConfigStrip({ inputMode, algorithms, referenceReady, onChangeSetup }: SessionConfigStripProps) {
  const steps = [
    { n: 1, label: 'Original image', value: referenceReady ? 'Uploaded' : 'Missing', ok: referenceReady },
    { n: 2, label: 'Input way', value: INPUT_LABELS[inputMode], ok: true },
    { n: 3, label: 'Algorithms', value: algorithms.length ? algorithms.join(', ') : 'None', ok: algorithms.length > 0 },
  ];

  return (
    <SurfaceCard padding={10} style={{ flexShrink: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Settings2 size={16} color={theme.colors.primary} />
          <span style={{ fontSize: 12, fontWeight: 600, color: theme.colors.text }}>Session setup (locked for this run)</span>
        </div>
        <button
          type="button"
          onClick={onChangeSetup}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            padding: '6px 12px',
            fontSize: 12,
            fontWeight: 500,
            border: `1px solid ${theme.colors.border}`,
            borderRadius: theme.radius.sm,
            background: theme.colors.card,
            cursor: 'pointer',
            color: theme.colors.textSecondary,
          }}
        >
          <RefreshCw size={14} />
          Change setup (new session)
        </button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginTop: 10 }}>
        {steps.map((s) => (
          <div
            key={s.n}
            style={{
              padding: '8px 10px',
              borderRadius: theme.radius.sm,
              background: theme.colors.panel,
              borderLeft: `3px solid ${s.ok ? theme.colors.success : theme.colors.warning}`,
            }}
          >
            <div style={{ fontSize: 10, fontWeight: 600, color: theme.colors.textMuted, textTransform: 'uppercase' }}>
              Step {s.n} · {s.label}
            </div>
            <div style={{ fontSize: 12, fontWeight: 500, color: theme.colors.text, marginTop: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {s.value}
            </div>
          </div>
        ))}
      </div>
      <p style={{ fontSize: 11, color: theme.colors.textMuted, margin: '8px 0 0' }}>
        To replace the original image, change input mode, or pick different algorithms — click <strong>Change setup</strong> above.
        Image-to-check upload: use <strong>Start</strong> (camera) or <strong>Upload</strong> (video/batch) in the Live Inspection Zone center panel.
      </p>
    </SurfaceCard>
  );
}
