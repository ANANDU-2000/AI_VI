import VideoStream from '../VideoStream';
import { VerdictBadge } from '../VerdictBadge';
import { theme } from '../../styles/theme';
import type { BoundingBox, InputMode } from '../../types';
import type { CropBox } from '../../utils/selectDetectionBoxes';

const MODE_LABELS: Record<InputMode, string> = {
  camera: 'Live Camera',
  video: 'Video File',
  image: 'Image Batch',
};

interface LiveInspectionZoneProps {
  inputMode: InputMode;
  sessionId: number;
  categoryLabel?: string;
  connected: boolean;
  processing: boolean;
  onFrame: (imageB64: string) => void | Promise<void>;
  onError?: (message: string) => void;
  onStatsUpdate?: (stats: { fps: number }) => void;
  latestBoxes?: BoundingBox[];
  cropBox?: CropBox | null;
  productId?: string;
  avgLatencyMs?: number | null;
  fps?: number;
  verdict?: 'PASS' | 'FAIL' | null;
  onChangeSetup?: () => void;
}

export default function LiveInspectionZone({
  inputMode,
  sessionId,
  categoryLabel,
  connected,
  processing,
  onFrame,
  onError,
  onStatsUpdate,
  latestBoxes = [],
  cropBox = null,
  productId = '—',
  avgLatencyMs,
  fps = 0,
  verdict,
  onChangeSetup,
}: LiveInspectionZoneProps) {
  return (
    <div
      className="card"
      style={{
        padding: 10,
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        minHeight: 0,
        borderLeft: connected ? `3px solid ${theme.colors.success}` : undefined,
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 8,
          marginBottom: 6,
          flexShrink: 0,
          minHeight: 32,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: 11 }}>
          <span style={{ fontWeight: 700, color: theme.colors.textSecondary, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
            Live Inspection
          </span>
          <span style={{ color: theme.colors.textMuted }}>·</span>
          <span style={{ fontWeight: 600, color: theme.colors.primary }}>{MODE_LABELS[inputMode]}</span>
          {categoryLabel && (
            <>
              <span style={{ color: theme.colors.textMuted }}>·</span>
              <span style={{ color: theme.colors.textSecondary }}>{categoryLabel}</span>
            </>
          )}
          <span style={{ color: theme.colors.textMuted }}>·</span>
          <span style={{ fontFamily: 'monospace', color: theme.colors.textSecondary }}>#{sessionId}</span>
          <span style={{ color: theme.colors.textMuted }}>·</span>
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              fontWeight: 600,
              color: connected ? theme.colors.success : theme.colors.error,
            }}
          >
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: connected ? theme.colors.success : theme.colors.error }} />
            {connected ? 'WS LIVE' : 'OFFLINE'}
          </span>
          {avgLatencyMs != null && (
            <>
              <span style={{ color: theme.colors.textMuted }}>·</span>
              <span style={{ fontFamily: 'monospace' }}>{Math.round(avgLatencyMs)}ms</span>
            </>
          )}
          {fps > 0 && (
            <>
              <span style={{ color: theme.colors.textMuted }}>·</span>
              <span style={{ fontFamily: 'monospace' }}>{fps} FPS</span>
            </>
          )}
          <span style={{ color: theme.colors.textMuted }}>·</span>
          <span style={{ fontFamily: 'monospace' }}>{productId}</span>
          {processing && <span style={{ color: theme.colors.warning, fontWeight: 600 }}>Inspecting…</span>}
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
          {verdict && <VerdictBadge verdict={verdict} />}
          {onChangeSetup && (
            <button
              type="button"
              onClick={onChangeSetup}
              style={{
                padding: '4px 10px',
                fontSize: 11,
                fontWeight: 600,
                border: `1px solid ${theme.colors.border}`,
                borderRadius: theme.radius.sm,
                background: theme.colors.card,
                cursor: 'pointer',
                color: theme.colors.textSecondary,
              }}
            >
              Change setup
            </button>
          )}
        </div>
      </div>

      {!connected && inputMode === 'camera' && (
        <p style={{ fontSize: 10, color: theme.colors.warning, margin: '0 0 6px', flexShrink: 0 }}>
          WebSocket offline — frames use REST inspect on capture; live auto-inspect disabled until connected.
        </p>
      )}

      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <VideoStream
          inputMode={inputMode}
          onFrame={onFrame}
          onError={onError}
          onStatsUpdate={onStatsUpdate}
          processing={processing}
          latestBoxes={latestBoxes}
          cropBox={cropBox}
        />
      </div>
    </div>
  );
}
