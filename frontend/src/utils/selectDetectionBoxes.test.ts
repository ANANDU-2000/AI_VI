import { describe, expect, it } from 'vitest';
import { computeLetterboxLayout } from './bboxOverlay';
import { countDefects, mergeDetectionBoxes, selectDetectionBoxes } from './selectDetectionBoxes';
import type { Detection } from '../types';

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

describe('selectDetectionBoxes', () => {
  it('prefers merged non-fusion detection boxes', () => {
    const detections: Detection[] = [
      det({
        id: 1,
        algorithm_id: 'rule_pipeline',
        verdict: 'FAIL',
        bounding_boxes: [{ x: 10, y: 20, w: 30, h: 40, label: 'scratch', color: 'red' }],
      }),
      det({
        id: 2,
        algorithm_id: 'fusion_final',
        verdict: 'FAIL',
        bounding_boxes: [],
      }),
    ];
    const boxes = selectDetectionBoxes(detections);
    expect(boxes[0].x).toBe(10);
  });
});

describe('mergeDetectionBoxes', () => {
  it('merges boxes from multiple failing algos', () => {
    const detections: Detection[] = [
      det({
        id: 1,
        algorithm_id: 'rule_pipeline',
        verdict: 'FAIL',
        bounding_boxes: [{ x: 10, y: 10, w: 20, h: 20, label: 'a', color: 'red' }],
      }),
      det({
        id: 2,
        algorithm_id: 'canny_edge',
        verdict: 'FAIL',
        bounding_boxes: [{ x: 200, y: 200, w: 30, h: 30, label: 'b', color: 'red' }],
      }),
    ];
    const merged = mergeDetectionBoxes(detections);
    expect(merged).toHaveLength(2);
  });

  it('dedupes overlapping boxes', () => {
    const detections: Detection[] = [
      det({
        id: 1,
        algorithm_id: 'rule_pipeline',
        verdict: 'FAIL',
        bounding_boxes: [{ x: 10, y: 10, w: 50, h: 50, label: 'a', color: 'red' }],
      }),
      det({
        id: 2,
        algorithm_id: 'ssim',
        verdict: 'FAIL',
        bounding_boxes: [{ x: 12, y: 12, w: 48, h: 48, label: 'b', color: 'red' }],
      }),
    ];
    const merged = mergeDetectionBoxes(detections, { dedupeIoU: 0.5 });
    expect(merged).toHaveLength(1);
  });
});

describe('countDefects', () => {
  it('counts only red non-fullframe boxes', () => {
    expect(
      countDefects([
        { x: 1, y: 1, w: 10, h: 10, label: 'd', color: 'red' },
        { x: 0, y: 0, w: 9999, h: 9999, label: 'PASS', color: 'green' },
      ])
    ).toBe(1);
  });
});

describe('computeLetterboxLayout', () => {
  it('centers letterbox offsets', () => {
    const layout = computeLetterboxLayout(400, 300, 800, 600);
    expect(layout.scale).toBeCloseTo(0.5);
    expect(layout.offX).toBe(0);
    expect(layout.offY).toBe(0);
  });
});
