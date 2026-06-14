import { CheckCircle, Circle, Loader2, ScanLine, X } from 'lucide-react';
import { theme } from '../../styles/theme';
import type { AlgorithmInfo, InputMode, ToleranceConfig } from '../../types';

const INPUT_LABELS: Record<InputMode, string> = {
  camera: 'Live Camera',
  video: 'Upload Video',
  image: 'Image Batch',
};

const CHECK_LABELS: Record<string, string> = {
  surface_finish: 'Check surface finish',
  connector_count: 'Check connector pin count',
  surface_coating: 'Check surface coating',
  bore_geometry: 'Check bore geometry',
  color_uniformity: 'Check color uniformity',
  mold_spots: 'Detect mold spots',
  seal_continuity: 'Check seal continuity',
  label_presence: 'Check label presence',
  foreign_object: 'Foreign object detection',
  crack_detection: 'Crack detection',
  texture_uniformity: 'Texture uniformity',
  weight_proxy: 'Weight proxy (pixel area)',
  rust_detection: 'Rust / corrosion detection',
};

interface SetupReviewPanelProps {
  categoryName?: string;
  inputMode: InputMode;
  referenceFile: File | null;
  referencePreview: string | null;
  selected: string[];
  algorithms: AlgorithmInfo[];
  profileReady: boolean;
  tolerances: ToleranceConfig | null;
  categoryChecks: Record<string, boolean>;
  onToleranceChange: (key: keyof ToleranceConfig, value: number) => void;
  onCategoryCheckChange: (key: string, value: boolean) => void;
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
      {ok ? <CheckCircle size={14} color={theme.colors.pass} /> : <Circle size={14} color={theme.colors.textMuted} />}
      <span style={{ color: ok ? theme.colors.text : theme.colors.textMuted }}>{label}</span>
    </div>
  );
}

function ToleranceSlider({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <label style={{ display: 'block', fontSize: 10, marginBottom: 6 }}>
      <span style={{ display: 'flex', justifyContent: 'space-between', color: theme.colors.textSecondary, marginBottom: 2 }}>
        <span>{label}</span>
        <span style={{ fontFamily: 'monospace', fontWeight: 600 }}>{value}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ width: '100%' }} />
    </label>
  );
}

export default function SetupReviewPanel({
  categoryName,
  inputMode,
  referenceFile,
  selected,
  algorithms,
  profileReady,
  tolerances,
  categoryChecks,
  onToleranceChange,
  onCategoryCheckChange,
  canStart,
  loading,
  error,
  onToggleAlgo,
  onSubmit,
}: SetupReviewPanelProps) {
  const selectedAlgos = algorithms.filter((a) => selected.includes(a.id));
  const checkKeys = Object.keys(categoryChecks);

  return (
    <div className="card" style={{ padding: 12, height: '100%', display: 'flex', flexDirection: 'column', minHeight: 0, overflow: 'hidden' }}>
      <h3 style={{ fontSize: 12, fontWeight: 700, color: theme.colors.textSecondary, textTransform: 'uppercase', letterSpacing: '0.06em', margin: '0 0 10px' }}>
        Review
      </h3>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0 }}>
        <CheckItem ok={!!categoryName} label={categoryName ? `Category: ${categoryName}` : 'Category not selected'} />
        <CheckItem ok={!!referenceFile} label={referenceFile ? `Reference: ${referenceFile.name}` : 'Reference image required'} />
        <CheckItem ok={profileReady} label={profileReady ? 'Golden profile built' : 'Build golden profile required'} />
        <CheckItem ok={selected.length > 0} label={selected.length > 0 ? `${selected.length} algorithm(s) selected` : 'Select at least one algorithm'} />
        <CheckItem ok={!!inputMode} label={`Input: ${INPUT_LABELS[inputMode]}`} />
      </div>

      {tolerances && (
        <div style={{ marginTop: 10, flexShrink: 0, padding: 8, borderRadius: 8, background: theme.colors.panel, border: `1px solid ${theme.colors.border}` }}>
          <p style={{ fontSize: 10, fontWeight: 700, color: theme.colors.textMuted, margin: '0 0 6px', textTransform: 'uppercase' }}>Tolerances</p>
          <ToleranceSlider label="Contour area %" value={tolerances.contour_area_tolerance_pct} min={1} max={15} step={0.5} onChange={(v) => onToleranceChange('contour_area_tolerance_pct', v)} />
          <ToleranceSlider label="Color ΔE max" value={tolerances.color_delta_e_max} min={2} max={25} step={0.5} onChange={(v) => onToleranceChange('color_delta_e_max', v)} />
          <ToleranceSlider label="Min defect px" value={tolerances.min_defect_size_px} min={4} max={40} step={1} onChange={(v) => onToleranceChange('min_defect_size_px', v)} />
        </div>
      )}

      {checkKeys.length > 0 && (
        <div style={{ marginTop: 8, flexShrink: 0 }}>
          <p style={{ fontSize: 10, fontWeight: 700, color: theme.colors.textMuted, margin: '0 0 6px', textTransform: 'uppercase' }}>Category checks</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            {checkKeys.map((key) => (
              <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, cursor: 'pointer' }}>
                <input type="checkbox" checked={categoryChecks[key]} onChange={(e) => onCategoryCheckChange(key, e.target.checked)} />
                {CHECK_LABELS[key] ?? key}
              </label>
            ))}
          </div>
        </div>
      )}

      <div style={{ marginTop: 10, flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <p style={{ fontSize: 11, fontWeight: 600, color: theme.colors.textMuted, margin: '0 0 6px' }}>Selected algorithms</p>
        <div style={{ flex: 1, minHeight: 40, overflowY: 'auto', display: 'flex', flexWrap: 'wrap', gap: 6, alignContent: 'flex-start' }}>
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
        {error && <p style={{ fontSize: 11, color: theme.colors.fail, marginBottom: 8 }}>{error}</p>}
        {!profileReady && referenceFile && (
          <p style={{ fontSize: 10, color: theme.colors.warn, marginBottom: 6 }}>Build golden profile before starting</p>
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
