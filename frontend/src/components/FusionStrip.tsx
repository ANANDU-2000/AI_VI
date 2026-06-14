import { VerdictBadge } from './VerdictBadge';
import { cardStyle, colors } from '../styles/theme';
import type { Detection } from '../types';

interface FusionConstituent {
  algorithm_id?: string;
  verdict?: string;
  confidence?: number;
  error_message?: string | null;
  error_code?: string | null;
  runner?: string | null;
}

interface FusionStripProps {
  fusion: Record<string, unknown> | null;
  constituents?: FusionConstituent[];
  batch?: Detection[];
}

function defectCount(d: Detection): number {
  const fromParams = d.parameters?.defect_count;
  if (typeof fromParams === 'number') return fromParams;
  return (d.bounding_boxes ?? []).filter((b) => b.color === 'red' && b.w < 9000).length;
}

const LLM_IDS = new Set(['openai_vision', 'gemini_vision', 'claude_vision', 'llm_explain']);
const RULE_PREFIXES = ['rule_', 'canny', 'ssim', 'template', 'contour', 'pixel', 'blob', 'orb', 'sift', 'surf', 'akaze', 'brisk'];

function isRuleAlgo(id: string): boolean {
  return RULE_PREFIXES.some((p) => id.startsWith(p) || id.includes(p));
}

export default function FusionStrip({ fusion, constituents, batch = [] }: FusionStripProps) {
  const rows = constituents ?? (fusion?.constituent_results as FusionConstituent[] | undefined) ?? [];
  if (!fusion && rows.length === 0) return null;

  const ruleFindings = batch.filter((d) => isRuleAlgo(d.algorithm_id) && d.verdict === 'FAIL').reduce((s, d) => s + defectCount(d), 0);
  const llmFindings = batch.filter((d) => LLM_IDS.has(d.algorithm_id) && d.verdict === 'FAIL').reduce((s, d) => s + defectCount(d), 0);
  const aiFindings = batch
    .filter((d) => !isRuleAlgo(d.algorithm_id) && !LLM_IDS.has(d.algorithm_id) && d.algorithm_id !== 'fusion_final' && d.verdict === 'FAIL')
    .reduce((s, d) => s + defectCount(d), 0);

  const findingsSubtitle =
    batch.length > 0
      ? `${ruleFindings} rule + ${aiFindings} CV + ${llmFindings} LLM findings`
      : null;

  return (
    <div style={{ ...cardStyle, flexShrink: 0, padding: '10px 12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: colors.textSecondary }}>FUSION</span>
        {fusion && (
          <>
            <VerdictBadge verdict={String(fusion.final_verdict) as 'PASS' | 'FAIL' | 'ERROR'} />
            <span style={{ fontSize: 12, fontFamily: 'monospace' }}>
              {(Number(fusion.final_confidence) * 100).toFixed(0)}% · {String(fusion.fusion_strategy ?? '')}
            </span>
            {findingsSubtitle && (
              <span style={{ fontSize: 11, color: colors.textMuted }}>{findingsSubtitle}</span>
            )}
          </>
        )}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {rows.map((c) => {
          const algoId = String(c.algorithm_id);
          const det = batch.find((d) => d.algorithm_id === algoId);
          const regions = det ? defectCount(det) : 0;
          return (
            <div
              key={algoId}
              style={{
                fontSize: 11,
                padding: '6px 10px',
                border: `1px solid ${colors.border}`,
                borderRadius: 6,
                background: '#FAFAFA',
                minWidth: 140,
              }}
            >
              <div style={{ fontFamily: 'monospace', fontWeight: 600 }}>{algoId}</div>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 4, flexWrap: 'wrap' }}>
                <VerdictBadge verdict={String(c.verdict) as 'PASS' | 'FAIL' | 'ERROR'} />
                <span>{((Number(c.confidence) || 0) * 100).toFixed(0)}%</span>
                {regions > 0 && <span style={{ color: colors.fail, fontSize: 10 }}>{regions} regions</span>}
              </div>
              {c.error_code && (
                <div style={{ fontSize: 9, color: colors.fail, marginTop: 4 }}>{c.error_code}</div>
              )}
              {c.error_message && !c.error_code && (
                <div style={{ fontSize: 9, color: colors.warn, marginTop: 4 }}>{c.error_message}</div>
              )}
              {c.runner && <div style={{ fontSize: 9, color: colors.textMuted, marginTop: 2 }}>{c.runner}</div>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
