import { describe, expect, it } from 'vitest';
import { FIRE_CURVES } from '../fire-curves';

describe('FIRE_CURVES', () => {
  it('starts every curve at ambient temperature', () => {
    for (const curve of Object.values(FIRE_CURVES)) {
      expect(curve.temperature(0)).toBeCloseTo(20, 6);
    }
  });

  it('converts seconds to minutes for the standard fire curve', () => {
    expect(FIRE_CURVES.standard.temperature(60)).toBeCloseTo(349.21, 2);
    expect(FIRE_CURVES.standard.temperature(30 * 60)).toBeCloseTo(841.8, 2);
  });

  it('approaches the asymptotes of the external and hydrocarbon curves', () => {
    expect(FIRE_CURVES.external.temperature(120 * 60)).toBeCloseTo(680, 0);
    expect(FIRE_CURVES.hydrocarbon.temperature(120 * 60)).toBeCloseTo(1100, 0);
  });

  it('rejects negative exposure times', () => {
    expect(() => FIRE_CURVES.standard.temperature(-1)).toThrow('Time cannot be negative');
  });
});
