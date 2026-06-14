import { CheckCircle, Circle, Loader2, ScanLine, X } from 'lucide-react';
import { theme } from '../../styles/theme';
import type { AlgorithmInfo, InputMode } from '../../types';

const INPUT_LABELS: Record<InputMode, string> = {
  camera: 'Live Camera',
  video: 'Upload Video',
  image: 'Image Batch',
};

interface SetupReviewPanelProps {
  categoryName?: string;
  inputMode: InputMode;
  referenceFile: File | null;
  referencePreview: string | null;
  selected: string[];
  algorithms: AlgorithmInfo[];
  canStart: boolean;
  loading: boolean;
  disabled?: boolean;
  error?: string;
  onToggleAlgo: (id: string) => void;
  onSubmit: () => void;
}

function CheckItem({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
      {ok ? (
        <CheckCircle size={14} color={theme.colors.pass} />
      ) : (
        <Circle size={14} color={theme.colors.textMuted} />
      )}
      <span style={{ color: ok ? theme.colors.text : theme.colors.textMuted }}>{label}</span>
    </div>
  );
}

export default function SetupReviewPanel({
  categoryName,
  inputMode,
  referenceFile,
  referencePreview,
  selected,
  algorithms,
  canStart,
  loading,
  error,
  onToggleAlgo,
  onSubmit,
}: SetupReviewPanelProps) {
  const selectedAlgos = algorithms.filter((a) => selected.includes(a.id));

  return (
    <div
      className="card"
      style={{
        padding: 12,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        minHeight: 0,
        overflow: 'hidden',
      }}
    >
      <h3
        style={{
          fontSize: 12,
          fontWeight: 700,
          color: theme.colors.textSecondary,
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
          margin: '0 0 10px',
        }}
      >
        Review
      </h3>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0 }}>
        <CheckItem ok={!!categoryName} label={categoryName ? `Category: ${categoryName}` : 'Category not selected'} />
        <CheckItem ok={!!referenceFile} label={referenceFile ? `Reference: ${referenceFile.name}` : 'Reference image required'} />
        <CheckItem ok={selected.length > 0} label={selected.length > 0 ? `${selected.length} algorithm(s) selected` : 'Select at least one algorithm'} />
        <CheckItem ok={!!inputMode} label={`Input: ${INPUT_LABELS[inputMode]}`} />
      </div>

      {referencePreview && referenceFile && (
        <div style={{ marginTop: 10, flexShrink: 0 }}>
          <img
            src={referencePreview}
            alt="Reference"
            style={{
              width: '100%',
              aspectRatio: '4 / 3',
              objectFit: 'contain',
              borderRadius: 8,
              border: `1px solid ${theme.colors.border}`,
              background: theme.colors.panel,
            }}
          />
        </div>
      )}

      <div style={{ marginTop: 10, flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <p style={{ fontSize: 11, fontWeight: 600, color: theme.colors.textMuted, margin: '0 0 6px' }}>Selected algorithms</p>
        <div style={{ flex: 1, minHeight: 60, overflowY: 'auto', display: 'flex', flexWrap: 'wrap', gap: 6, alignContent: 'flex-start' }}>
          {selectedAlgos.length === 0 ? (
            <span style={{ fontSize: 11, color: theme.colors.textMuted }}>None selected yet</span>
          ) : (
            selectedAlgos.map((a) => (
              <button
                key={a.id}
                type="button"
                onClick={() => onToggleAlgo(a.id)}
                title="Remove"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 10,
                  fontFamily: 'monospace',
                  padding: '4px 8px',
                  borderRadius: 6,
                  border: `1px solid ${theme.colors.borderActive}`,
                  background: theme.colors.activeBg,
                  color: theme.colors.primary,
                  cursor: 'pointer',
                }}
              >
                {a.id}
                <X size={10} />
              </button>
            ))
          )}
        </div>
      </div>

      <div style={{ marginTop: 12, flexShrink: 0 }}>
        {error && (
          <p style={{ fontSize: 11, color: theme.colors.fail, marginBottom: 8 }}>{error}</p>
        )}
        {!referenceFile && (
          <p style={{ fontSize: 10, color: theme.colors.warn, marginBottom: 6 }}>Upload a reference image to continue</p>
        )}
        {referenceFile && selected.length === 0 && (
          <p style={{ fontSize: 10, color: theme.colors.warn, marginBottom: 6 }}>Select at least one algorithm</p>
        )}
        <button
          type="button"
          onClick={onSubmit}
          disabled={!canStart}
          style={{
            width: '100%',
            height: 44,
            background: canStart ? theme.colors.primary : theme.colors.textMuted,
            color: 'white',
            border: 'none',
            borderRadius: 10,
            fontSize: 14,
            fontWeight: 700,
            cursor: canStart ? 'pointer' : 'not-allowed',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            boxShadow: canStart ? '0 4px 14px rgba(37,99,235,0.25)' : 'none',
          }}
        >
          {loading ? (
            <>
              <Loader2 size={16} className="animate-spin" /> Starting…
            </>
          ) : (
            <>
              <ScanLine size={16} /> Start Inspection Session
            </>
          )}
        </button>
      </div>
    </div>
  );
}
