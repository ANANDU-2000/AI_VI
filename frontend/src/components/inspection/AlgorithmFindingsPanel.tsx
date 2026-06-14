import type { Detection } from '../../types';
import { theme } from '../../styles/theme';
import { buildDifferenceSummary, type ComparisonSummary } from '../../utils/differenceSummary';
import { countDefects } from '../../utils/selectDetectionBoxes';

const LLM_IDS = new Set(['openai_vision', 'gemini_vision', 'claude_vision', 'llm_explain', 'llm_reasoning']);
const RULE_IDS = new Set([
  'rule_pipeline',
  'canny_edge',
  'ssim',
  'template_match',
  'contour_analysis',
  'pixel_diff',
  'blob_detect',
  'canny_contour',
  'blob_detection',
]);

function isLlm(d: Detection): boolean {
  return LLM_IDS.has(d.algorithm_id);
}

function isRule(d: Detection): boolean {
  if (d.algorithm_id === 'fusion_final') return false;
  if (RULE_IDS.has(d.algorithm_id)) return true;
  const mode = d.parameters?.detection_mode ?? d.parameters?.mode;
  return mode === 'without_ai';
}

function isAiCv(d: Detection): boolean {
  if (d.algorithm_id === 'fusion_final' || isLlm(d) || isRule(d)) return false;
  const mode = d.parameters?.detection_mode ?? d.parameters?.mode;
  return mode === 'with_ai' || mode === 'combined';
}

function defectCount(d: Detection): number {
  const fromParams = d.parameters?.defect_count;
  if (typeof fromParams === 'number') return fromParams;
  return countDefects(d.bounding_boxes ?? []);
}

function GroupBlock({
  title,
  color,
  detections,
  onAlgoClick,
}: {
  title: string;
  color: string;
  detections: Detection[];
  onAlgoClick?: (d: Detection) => void;
}) {
  const totalDefects = detections.reduce((s, d) => s + defectCount(d), 0);
  const fails = detections.filter((d) => d.verdict === 'FAIL').length;
  const errors = detections.filter((d) => d.verdict === 'ERROR').length;

  return (
    <div style={{ padding: 8, borderRadius: 8, background: theme.colors.panel, border: `1px solid ${theme.colors.border}` }}>
      <div style={{ fontSize: 11, fontWeight: 700, color }}>{title}</div>
      <div style={{ marginTop: 4, fontSize: 10, color: theme.colors.textSecondary }}>
        {detections.length} algo{detections.length !== 1 ? 's' : ''} · {fails} fail
        {errors > 0 ? ` · ${errors} err` : ''} · {totalDefects} regions
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
        {detections.length === 0 ? (
          <span style={{ fontSize: 10, color: theme.colors.textMuted }}>None run</span>
        ) : (
          detections.map((d) => {
            const isError = d.verdict === 'ERROR';
            const isFail = d.verdict === 'FAIL';
            const clickable = isLlm(d) && onAlgoClick;
            return (
              <button
                key={d.id}
                type="button"
                disabled={!clickable}
                onClick={() => clickable && onAlgoClick?.(d)}
                title={
                  isError
                    ? String(d.error_message ?? d.parameters?.error_code ?? 'Error')
                    : `${d.algorithm_id}: ${defectCount(d)} regions`
                }
                style={{
                  fontSize: 9,
                  fontFamily: 'monospace',
                  padding: '2px 6px',
                  borderRadius: 4,
                  background: isError ? theme.colors.errorBg : isFail ? theme.colors.failBg : theme.colors.passBg,
                  color: isError ? theme.colors.error : isFail ? theme.colors.fail : theme.colors.pass,
                  border: `1px solid ${theme.colors.border}`,
                  cursor: clickable ? 'pointer' : 'default',
                }}
              >
                {d.algorithm_id} {isFail ? defectCount(d) : isError ? 'ERR' : '0'}
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

interface AlgorithmFindingsPanelProps {
  detections: Detection[];
  runId?: number | null;
  sessionAlgorithms?: string[];
  connected?: boolean;
  hasReference?: boolean;
  onLlmClick?: (d: Detection) => void;
  alignmentOk?: boolean;
  templateMatchScore?: number | null;
}

function PreInspectPanel({
  sessionAlgorithms,
  connected,
  hasReference,
}: {
  sessionAlgorithms: string[];
  connected?: boolean;
  hasReference?: boolean;
}) {
  return (
    <div className="card" style={{ padding: '8px 12px', flexShrink: 0 }}>
      <p style={{ fontSize: 11, fontWeight: 700, color: theme.colors.textSecondary, textTransform: 'uppercase', margin: '0 0 8px' }}>
        Ready to compare
      </p>
      <div style={{ fontSize: 10, color: theme.colors.textSecondary, marginBottom: 8 }}>
        Upload an image to compare against the golden reference. Differences will be boxed in red.
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 10, marginBottom: 8 }}>
        <span style={{ color: hasReference ? theme.colors.pass : theme.colors.warn }}>
          {hasReference ? '✓' : '○'} Golden reference loaded
        </span>
        <span style={{ color: sessionAlgorithms.length > 0 ? theme.colors.pass : theme.colors.warn }}>
          {sessionAlgorithms.length > 0 ? '✓' : '○'} {sessionAlgorithms.length} algorithm(s) active
        </span>
        <span style={{ color: connected ? theme.colors.pass : theme.colors.fail }}>
          {connected ? '✓' : '○'} WebSocket {connected ? 'connected' : 'offline'}
        </span>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
        {sessionAlgorithms.map((a) => (
          <span
            key={a}
            style={{
              fontSize: 9,
              fontFamily: 'monospace',
              padding: '2px 6px',
              borderRadius: 4,
              background: theme.colors.panel,
              border: `1px solid ${theme.colors.border}`,
            }}
          >
            {a}
          </span>
        ))}
      </div>
    </div>
  );
}

function SummaryRow({ summary }: { summary: ComparisonSummary }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 8, fontSize: 10 }}>
      <div style={{ padding: 6, borderRadius: 6, background: theme.colors.panel }}>
        <div style={{ color: theme.colors.textMuted }}>Rule-based</div>
        <div style={{ fontWeight: 700, fontFamily: 'monospace' }}>{summary.rule_region_count} regions</div>
      </div>
      <div style={{ padding: 6, borderRadius: 6, background: theme.colors.panel }}>
        <div style={{ color: theme.colors.textMuted }}>CV / AI</div>
        <div style={{ fontWeight: 700, fontFamily: 'monospace' }}>{summary.cv_region_count} regions</div>
      </div>
      <div style={{ padding: 6, borderRadius: 6, background: theme.colors.panel }}>
        <div style={{ color: theme.colors.textMuted }}>LLM found</div>
        <div style={{ fontWeight: 700, fontFamily: 'monospace' }}>{summary.llm_region_count} regions</div>
      </div>
      <div
        style={{
          padding: 6,
          borderRadius: 6,
          background: summary.llm_extra_count > 0 ? '#F5F3FF' : theme.colors.panel,
          border: summary.llm_extra_count > 0 ? '1px solid #C4B5FD' : undefined,
        }}
      >
        <div style={{ color: theme.colors.textMuted }}>LLM extra</div>
        <div style={{ fontWeight: 700, fontFamily: 'monospace', color: summary.llm_extra_count > 0 ? '#7C3AED' : theme.colors.text }}>
          +{summary.llm_extra_count}
        </div>
      </div>
    </div>
  );
}

export default function AlgorithmFindingsPanel({
  detections,
  runId,
  sessionAlgorithms = [],
  connected,
  hasReference,
  onLlmClick,
  alignmentOk,
  templateMatchScore,
}: AlgorithmFindingsPanelProps) {
  const hasRun = runId != null && detections.some((d) => d.inspection_run_id === runId);

  if (!hasRun) {
    return (
      <PreInspectPanel sessionAlgorithms={sessionAlgorithms} connected={connected} hasReference={hasReference} />
    );
  }

  const batch = detections.filter((d) => d.inspection_run_id === runId && d.algorithm_id !== 'fusion_final');
  const summary = buildDifferenceSummary(detections, runId);

  const rule = batch.filter(isRule);
  const aiCv = batch.filter(isAiCv);
  const llm = batch.filter(isLlm);

  return (
    <div className="card" style={{ padding: '8px 12px', flexShrink: 0 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 8,
          gap: 8,
          flexWrap: 'wrap',
        }}
      >
        <span style={{ fontSize: 11, fontWeight: 700, color: theme.colors.textSecondary, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          Difference findings
        </span>
        <span style={{ fontSize: 11, fontWeight: 700, color: theme.colors.fail, fontFamily: 'monospace' }}>
          Total: {summary.merged_unique_count}
        </span>
      </div>

      <SummaryRow summary={summary} />

      {alignmentOk === false && (
        <p style={{ fontSize: 10, color: theme.colors.fail, margin: '0 0 8px' }}>
          Alignment failed — template match {templateMatchScore != null ? templateMatchScore.toFixed(2) : '—'}
        </p>
      )}

      {summary.shape_labels.length > 0 && (
        <p style={{ fontSize: 9, color: theme.colors.textMuted, margin: '0 0 8px' }}>
          Shapes: {summary.shape_labels.slice(0, 5).join(', ')}
          {summary.shape_labels.length > 5 ? '…' : ''}
        </p>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
        <GroupBlock title="Rule-based" color={theme.colors.primary} detections={rule} />
        <GroupBlock title="With AI (CV)" color="#0D9488" detections={aiCv} />
        <GroupBlock title="LLM vision" color="#7C3AED" detections={llm} onAlgoClick={onLlmClick} />
      </div>
    </div>
  );
}
