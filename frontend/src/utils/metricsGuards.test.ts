import { describe, expect, it } from 'vitest';

function shouldShowValidatedMetric(insufficient: boolean, sampleSize: number, value: number | null) {
  if (insufficient || sampleSize < 10) return null;
  return value;
}

describe('validated metric guards', () => {
  it('hides precision when insufficient_data', () => {
    expect(shouldShowValidatedMetric(true, 5, 0.92)).toBeNull();
  });

  it('shows precision when enough samples', () => {
    expect(shouldShowValidatedMetric(false, 12, 0.85)).toBe(0.85);
  });

  it('hides when sample below threshold', () => {
    expect(shouldShowValidatedMetric(false, 8, 0.9)).toBeNull();
  });
});

describe('measured bar guard', () => {
  it('returns no data when insufficient', () => {
    const stats = { insufficient_data: true, precision: 0.9 };
    const show = !stats.insufficient_data && stats.precision != null;
    expect(show).toBe(false);
  });
});
