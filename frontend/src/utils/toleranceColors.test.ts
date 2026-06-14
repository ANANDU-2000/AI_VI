import { describe, expect, it } from 'vitest';

function metricOk(value: number, threshold: number, higherIsBetter: boolean): boolean {
  return higherIsBetter ? value >= threshold : value <= threshold;
}

describe('toleranceColors', () => {
  it('flags SSIM below minimum as fail', () => {
    expect(metricOk(0.88, 0.92, true)).toBe(false);
    expect(metricOk(0.95, 0.92, true)).toBe(true);
  });

  it('flags delta E above maximum as fail', () => {
    expect(metricOk(12, 10, false)).toBe(false);
    expect(metricOk(8, 10, false)).toBe(true);
  });
});
