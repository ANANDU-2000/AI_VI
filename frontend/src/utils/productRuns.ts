import type { Detection } from '../types';

export interface ProductRun {
  runId: number;
  productId: string;
  productNumber: number;
  fusion: Detection;
  batch: Detection[];
  verdict: 'PASS' | 'FAIL' | 'ERROR';
  confidence: number;
  createdAt: string;
  rawImagePath?: string | null;
  alignedImagePath?: string | null;
  annotatedImagePath?: string | null;
  llmAnnotatedImagePath?: string | null;
  ruleAnnotatedImagePath?: string | null;
  diffPath?: string | null;
  heatmapPath?: string | null;
}

const LLM_IDS = new Set(['openai_vision', 'gemini_vision', 'claude_vision', 'llm_explain']);

export type AnnotatedPrefer = 'llm' | 'rule' | 'any';

export function pickAnnotatedPath(batch: Detection[], prefer: AnnotatedPrefer): string | null | undefined {
  if (prefer === 'llm') {
    const llm = batch.find((d) => LLM_IDS.has(d.algorithm_id) && d.annotated_image_path);
    if (llm?.annotated_image_path) return llm.annotated_image_path;
  }
  if (prefer === 'rule' || prefer === 'llm') {
    const rule = batch.find((d) => d.algorithm_id === 'rule_pipeline' && d.annotated_image_path);
    if (rule?.annotated_image_path) return rule.annotated_image_path;
    const fail = batch.find((d) => d.verdict === 'FAIL' && d.annotated_image_path);
    if (fail?.annotated_image_path) return fail.annotated_image_path;
  }
  return batch.find((d) => d.annotated_image_path)?.annotated_image_path;
}

export function buildProductRuns(detections: Detection[]): ProductRun[] {
  const runMap = new Map<number, Detection[]>();

  for (const d of detections) {
    const runId = d.inspection_run_id ?? d.id;
    const existing = runMap.get(runId) ?? [];
    existing.push(d);
    runMap.set(runId, existing);
  }

  const runs: ProductRun[] = [];

  for (const [runId, batch] of runMap) {
    const fusion = batch.find((d) => d.algorithm_id === 'fusion_final');
    if (!fusion) continue;

    const algoRows = batch.filter((d) => d.algorithm_id !== 'fusion_final');
    const productId =
      fusion.product_id ??
      (fusion.parameters?.product_id as string) ??
      `RUN-${String(runId).padStart(4, '0')}`;

    const alignedImagePath =
      (fusion.parameters?.aligned_image_path as string | undefined) ??
      (algoRows.find((d) => d.parameters?.aligned_image_path)?.parameters?.aligned_image_path as string | undefined) ??
      null;

    runs.push({
      runId,
      productId,
      productNumber: 0,
      fusion,
      batch: algoRows,
      verdict: fusion.verdict,
      confidence: fusion.confidence,
      createdAt: fusion.created_at,
      rawImagePath: fusion.raw_image_path,
      alignedImagePath: alignedImagePath ?? null,
      annotatedImagePath: pickAnnotatedPath(algoRows, 'any') ?? fusion.annotated_image_path,
      llmAnnotatedImagePath: pickAnnotatedPath(algoRows, 'llm') ?? null,
      ruleAnnotatedImagePath: pickAnnotatedPath(algoRows, 'rule') ?? null,
    });
  }

  runs.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return runs.map((r, i) => ({ ...r, productNumber: runs.length - i }));
}

export function getBatchForRun(detections: Detection[], runId: number): Detection[] {
  return detections.filter((d) => (d.inspection_run_id ?? d.id) === runId && d.algorithm_id !== 'fusion_final');
}

export function boxesForAlgorithm(batch: Detection[], algorithmId: string): import('../types').BoundingBox[] {
  const d = batch.find((x) => x.algorithm_id === algorithmId);
  return d?.bounding_boxes ?? [];
}
