import type { BoundingBox, Detection } from '../types';

export interface CropBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface MergeBoxesOptions {
  includePass?: boolean;
  dedupeIoU?: number;
}

function isRedDefectBox(box: BoundingBox): boolean {
  return box.color === 'red';
}

function isFullFramePassBox(box: BoundingBox): boolean {
  return box.color === 'green' && box.w >= 9000 && box.h >= 9000;
}

export function countDefects(boxes: BoundingBox[]): number {
  return boxes.filter((b) => isRedDefectBox(b) && !isFullFramePassBox(b)).length;
}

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

function redBoxesFromDetection(d: Detection, includePass: boolean): BoundingBox[] {
  const boxes = d.bounding_boxes ?? [];
  if (d.verdict === 'FAIL') {
    return boxes.filter((b) => isRedDefectBox(b));
  }
  if (includePass && d.verdict === 'PASS') {
    return boxes.filter((b) => b.color === 'green');
  }
  return [];
}

export function mergeDetectionBoxes(detections: Detection[], options: MergeBoxesOptions = {}): BoundingBox[] {
  const { includePass = false, dedupeIoU = 0.5 } = options;
  const algoRows = detections.filter((d) => d.algorithm_id !== 'fusion_final');
  const fusion = detections.find((d) => d.algorithm_id === 'fusion_final');

  const collected: BoundingBox[] = [];
  for (const d of algoRows) {
    for (const box of redBoxesFromDetection(d, includePass)) {
      collected.push({
        ...box,
        label: box.label ? `${box.label} (${d.algorithm_id})` : d.algorithm_id,
      });
    }
  }
  if (fusion) {
    for (const box of redBoxesFromDetection(fusion, includePass)) {
      const tagged = box.label?.includes('(') ? box : { ...box, label: box.label ? `${box.label} (fusion)` : 'fusion' };
      collected.push(tagged);
    }
  }

  if (collected.length === 0) {
    const fallback =
      algoRows.find((d) => d.bounding_boxes?.length > 0) ??
      fusion ??
      detections[0];
    if (fallback?.bounding_boxes?.length) {
      return fallback.bounding_boxes;
    }
    if (fallback && fallback.verdict !== 'ERROR') {
      return [
        {
          x: 0,
          y: 0,
          w: 9999,
          h: 9999,
          label: fallback.verdict,
          color: fallback.verdict === 'PASS' ? 'green' : 'red',
        },
      ];
    }
    return [];
  }

  const merged: BoundingBox[] = [];
  for (const box of collected) {
    const duplicate = merged.some((existing) => boxIoU(existing, box) >= dedupeIoU);
    if (!duplicate) merged.push(box);
  }
  return merged;
}

export function groupBoxesByAlgorithm(detections: Detection[]): Map<string, BoundingBox[]> {
  const map = new Map<string, BoundingBox[]>();
  for (const d of detections) {
    if (d.algorithm_id === 'fusion_final') continue;
    const red = redBoxesFromDetection(d, false);
    map.set(d.algorithm_id, red.length > 0 ? red : d.bounding_boxes ?? []);
  }
  return map;
}

export function selectDetectionBoxes(detections: Detection[]): BoundingBox[] {
  return mergeDetectionBoxes(detections);
}

export function selectDetectionBoxesForRun(detections: Detection[], runId: number): BoundingBox[] {
  const batch = detections.filter((d) => d.inspection_run_id === runId);
  return mergeDetectionBoxes(batch.length > 0 ? batch : []);
}
