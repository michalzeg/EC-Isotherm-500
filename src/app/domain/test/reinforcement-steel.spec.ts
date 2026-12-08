import { describe, expect, it } from 'vitest';
import { steelStrengthReduction } from '../reinforcement-steel';

describe('steelStrengthReduction', () => {
  it('interpolates EN 1992-1-2 Table 3.2a for hot-rolled bars', () => {
    expect(steelStrengthReduction(-10)).toBe(1);
    expect(steelStrengthReduction(20)).toBe(1);
    expect(steelStrengthReduction(300)).toBe(1);
    expect(steelStrengthReduction(500)).toBeCloseTo(0.78, 6);
    expect(steelStrengthReduction(550)).toBeCloseTo(0.625, 6);
    expect(steelStrengthReduction(1200)).toBe(0);
    expect(steelStrengthReduction(1300)).toBe(0);
  });
});
