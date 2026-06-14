import type { Detection } from '../../types';
import { theme } from '../../styles/theme';

const AI_ALGORITHMS = new Set(['openai_vision', 'gemini_vision', 'llm_explain', 'llm_reasoning', 'claude_vision', 'deep_learning']);
const RULE_ALGORITHMS = new Set([
  'rule_pipeline',
  'canny_edge',
  'ssim',
  'template_match',
  'contour_analysis',
  'pixel_diff',
  'blob_detect',
]);

function isAiDetection(d: Detection): boolean {
  if (AI_ALGORITHMS.has(d.algorithm_id)) return true;
  const mode = d.parameters?.detection_mode ?? d.parameters?.mode;
  return mode === 'with_ai';
}

function isRuleDetection(d: Detection): boolean {
  if (d.algorithm_id === 'fusion_final') return false;
  if (RULE_ALGORITHMS.has(d.algorithm_id)) return true;
  const mode = d.parameters?.detection_mode ?? d.parameters?.mode;
  return mode === 'without_ai';
}

function CompCol({ label, pass, fail, conf, color }: { label: string; pass: number; fail: number; conf: number; color: string }) {
  return (
    <div style={{ padding: 8, borderRadius: 8, background: theme.colors.panel, border: `1px solid ${theme.colors.border}` }}>
      <div style={{ fontSize: 11, fontWeight: 700, color }}>{label}</div>
      <div style={{ marginTop: 4, fontSize: 11 }}>
        <span style={{ color: theme.colors.pass, fontWeight: 600 }}>{pass}P</span>
        <span style={{ color: theme.colors.textMuted, margin: '0 4px' }}>·</span>
        <span style={{ color: theme.colors.fail, fontWeight: 600 }}>{fail}F</span>
        <span style={{ color: theme.colors.textMuted, margin: '0 4px' }}>·</span>
        <span style={{ color: theme.colors.textSecondary }}>{(conf * 100).toFixed(0)}% conf</span>
      </div>
    </div>
  );
}

interface ComparisonMiniPanelProps {
  detections: Detection[];
}

export default function ComparisonMiniPanel({ detections }: ComparisonMiniPanelProps) {
  const rule = detections.filter(isRuleDetection);
  const ai = detections.filter(isAiDetection);
  if (rule.length === 0 || ai.length === 0) return null;

  const rulePass = rule.filter((d) => d.verdict === 'PASS').length;
  const ruleFail = rule.filter((d) => d.verdict === 'FAIL').length;
  const aiPass = ai.filter((d) => d.verdict === 'PASS').length;
  const aiFail = ai.filter((d) => d.verdict === 'FAIL').length;
  const ruleAvgConf = rule.reduce((s, d) => s + d.confidence, 0) / rule.length;
  const aiAvgConf = ai.reduce((s, d) => s + d.confidence, 0) / ai.length;

  return (
    <div
      className="card"
      style={{
        padding: '8px 12px',
        flexShrink: 0,
      }}
    >
      <div
        style={{
          fontSize: 11,
          fontWeight: 700,
          color: theme.colors.textSecondary,
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
          marginBottom: 8,
        }}
      >
        Rule-Based vs AI Comparison
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <CompCol label="Rule-Based" pass={rulePass} fail={ruleFail} conf={ruleAvgConf} color={theme.colors.primary} />
        <CompCol label="AI (LLM)" pass={aiPass} fail={aiFail} conf={aiAvgConf} color="#7C3AED" />
      </div>
    </div>
  );
}
