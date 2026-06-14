import type { BoundingBox, Detection } from '../types';
import { countDefects, mergeDetectionBoxes } from './selectDetectionBoxes';

export interface ComparisonSummary {
  rule_region_count: number;
  llm_region_count: number;
  cv_region_count: number;
  merged_unique_count: number;
  llm_extra_count: number;
  diff_region_count: number;
  shape_labels: string[];
}

const LLM_IDS = new Set(['openai_vision', 'gemini_vision', 'claude_vision', 'llm_reasoning']);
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

function boxIoU(a: BoundingBox, b: BoundingBox): number {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.w, b.x + b.w);
  const y2 = Math.min(a.y + a.h, b.y + b.h);
  const interW = Math.max(0, x2 - x1);
  const interH = Math.max(0, y2 - y1);
  const inter = interW * interH;
  if (inter <= 0) return 0;
  const union = a.w * a.h + b.w * b.h - inter;
  return union > 0 ? inter / union : 0;
}

export function llmIncrementalBoxes(ruleBoxes: BoundingBox[], llmBoxes: BoundingBox[]): BoundingBox[] {
  return llmBoxes.filter((lb) => !ruleBoxes.some((rb) => boxIoU(lb, rb) >= 0.5));
}

function isRule(d: Detection): boolean {
  if (RULE_IDS.has(d.algorithm_id)) return true;
  const mode = d.parameters?.detection_mode ?? d.parameters?.mode;
  return mode === 'without_ai';
}

function isLlm(d: Detection): boolean {
  return LLM_IDS.has(d.algorithm_id);
}

function redBoxes(d: Detection): BoundingBox[] {
  return (d.bounding_boxes ?? []).filter((b) => b.color === 'red' && b.w < 9000);
}

export function buildDifferenceSummary(detections: Detection[], runId?: number | null): ComparisonSummary {
  const runRows =
    runId != null ? detections.filter((d) => d.inspection_run_id === runId) : detections;
  const fusion = runRows.find((d) => d.algorithm_id === 'fusion_final');
  const fromParams = fusion?.parameters?.comparison_summary as Partial<ComparisonSummary> | undefined;
  if (fromParams && typeof fromParams.merged_unique_count === 'number') {
    return {
      rule_region_count: Number(fromParams.rule_region_count ?? 0),
      llm_region_count: Number(fromParams.llm_region_count ?? 0),
      cv_region_count: Number(fromParams.cv_region_count ?? 0),
      merged_unique_count: Number(fromParams.merged_unique_count ?? 0),
      llm_extra_count: Number(fromParams.llm_extra_count ?? 0),
      diff_region_count: Number(fromParams.diff_region_count ?? 0),
      shape_labels: Array.isArray(fromParams.shape_labels) ? fromParams.shape_labels.map(String) : [],
    };
  }

  const batch = runRows.filter((d) => d.algorithm_id !== 'fusion_final' && d.verdict === 'FAIL');
  let ruleBoxes: BoundingBox[] = [];
  let llmBoxes: BoundingBox[] = [];
  let cvBoxes: BoundingBox[] = [];
  for (const d of batch) {
    const reds = redBoxes(d);
    if (isLlm(d)) llmBoxes = llmBoxes.concat(reds);
    else if (isRule(d)) ruleBoxes = ruleBoxes.concat(reds);
    else cvBoxes = cvBoxes.concat(reds);
  }

  const merged = mergeDetectionBoxes(runRows);
  const incremental = llmIncrementalBoxes(ruleBoxes, llmBoxes);

  return {
    rule_region_count: countDefects(ruleBoxes),
    llm_region_count: countDefects(llmBoxes),
    cv_region_count: countDefects(cvBoxes),
    merged_unique_count: countDefects(merged),
    llm_extra_count: incremental.length,
    diff_region_count: Number(fusion?.parameters?.diff_region_count ?? 0),
    shape_labels: [...new Set(merged.map((b) => b.label).filter(Boolean))].slice(0, 20),
  };
}

export function emptyComparisonSummary(): ComparisonSummary {
  return {
    rule_region_count: 0,
    llm_region_count: 0,
    cv_region_count: 0,
    merged_unique_count: 0,
    llm_extra_count: 0,
    diff_region_count: 0,
    shape_labels: [],
  };
}
