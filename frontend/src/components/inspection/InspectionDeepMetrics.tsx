import SurfaceCard from '../layout/SurfaceCard';
import { theme } from '../../styles/theme';
import type { RunMetrics } from '../../types';

interface InspectionDeepMetricsProps {
  runMetrics?: RunMetrics | null;
}

function MetricRow({ label, value, ok }: { label: string; value: string | number; ok?: boolean }) {
  const color =
    ok === undefined ? theme.colors.text : ok ? theme.colors.pass : theme.colors.fail;
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, gap: 8 }}>
      <span style={{ color: theme.colors.textMuted }}>{label}</span>
      <span style={{ fontWeight: 600, fontFamily: 'monospace', color }}>{value}</span>
    </div>
  );
}

export default function InspectionDeepMetrics({ runMetrics }: InspectionDeepMetricsProps) {
  if (!runMetrics) return null;
  const tol = runMetrics.within_tolerance as Record<string, boolean> | undefined;

  return (
    <SurfaceCard padding={10} style={{ flexShrink: 0 }}>
      <p style={{ fontSize: 11, fontWeight: 700, color: theme.colors.textMuted, textTransform: 'uppercase', margin: '0 0 8px' }}>
        Deep metrics
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <MetricRow label="Shape match" value={`${runMetrics.shape_match_pct ?? '—'}%`} ok={tol?.contour_iou} />
        <MetricRow label="Contour IoU" value={runMetrics.contour_iou ?? '—'} ok={tol?.contour_iou} />
        <MetricRow
          label="Area diff"
          value={
            runMetrics.area_diff_px2 != null
              ? `${Math.round(runMetrics.area_diff_px2)} px² (${runMetrics.area_diff_pct ?? 0}%)`
              : '—'
          }
          ok={tol?.area_pct}
        />
        <MetricRow label="Side count" value={`${runMetrics.side_count_ref ?? '—'} vs ${runMetrics.side_count_cap ?? '—'}`} />
        <MetricRow label="Color ΔE" value={runMetrics.color_delta_e ?? '—'} ok={tol?.delta_e} />
        <MetricRow label="SSIM" value={runMetrics.ssim_score ?? '—'} ok={tol?.ssim} />
        <MetricRow label="Edge diff regions" value={runMetrics.edge_diff_regions ?? 0} />
        <MetricRow label="Blob anomalies" value={runMetrics.blob_count ?? 0} />
        <MetricRow label="LLM findings" value={runMetrics.llm_finding_count ?? 0} />
        <MetricRow label="Fusion confidence" value={`${runMetrics.fusion_confidence ?? '—'}%`} />
        <MetricRow label="Severity" value={runMetrics.defect_severity ?? '—'} />
        <MetricRow label="Process time" value={`${runMetrics.process_time_ms ?? '—'} ms`} />
        {runMetrics.alignment_ok === false && (
          <p style={{ fontSize: 10, color: theme.colors.fail, margin: '4px 0 0' }}>Alignment below template threshold</p>
        )}
      </div>
    </SurfaceCard>
  );
}
