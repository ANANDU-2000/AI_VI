import { describe, expect, it } from 'vitest';
import { buildDifferenceSummary, llmIncrementalBoxes } from './differenceSummary';
import type { BoundingBox, Detection } from '../types';

function box(x: number, y: number, w: number, h: number, label = 'defect'): BoundingBox {
  return { x, y, w, h, color: 'red', label };
}

function det(partial: Partial<Detection> & Pick<Detection, 'id' | 'algorithm_id' | 'verdict'>): Detection {
  return {
    session_id: 1,
    confidence: 0.9,
    parameters: {},
    raw_image_path: null,
    annotated_image_path: null,
    error_message: null,
    created_at: new Date().toISOString(),
    bounding_boxes: [],
    ...partial,
  };
}

describe('llmIncrementalBoxes', () => {
  it('returns LLM boxes that do not overlap rule boxes at IoU >= 0.5', () => {
    const rule = [box(0, 0, 10, 10, 'rule')];
    const llm = [box(0, 0, 10, 10, 'same'), box(50, 50, 10, 10, 'extra')];
    const extra = llmIncrementalBoxes(rule, llm);
    expect(extra).toHaveLength(1);
    expect(extra[0].label).toBe('extra');
  });
});

describe('buildDifferenceSummary', () => {
  it('reads comparison_summary from fusion parameters when present', () => {
    const fusion = det({
      id: 1,
      inspection_run_id: 99,
      algorithm_id: 'fusion_final',
      verdict: 'FAIL',
      parameters: {
        comparison_summary: {
          rule_region_count: 2,
          llm_region_count: 3,
          cv_region_count: 1,
          merged_unique_count: 4,
          llm_extra_count: 1,
          diff_region_count: 5,
          shape_labels: ['scratch'],
        },
      },
    });
    const summary = buildDifferenceSummary([fusion], 99);
    expect(summary.merged_unique_count).toBe(4);
    expect(summary.llm_extra_count).toBe(1);
    expect(summary.shape_labels).toEqual(['scratch']);
  });
});
