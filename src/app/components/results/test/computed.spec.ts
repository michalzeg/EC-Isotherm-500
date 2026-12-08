import { describe, expect, it } from 'vitest';
import type { IsothermResult } from '../../../domain/temperature-field';
import * as derive from '../computed';

const result = (sectionArea: number, effectiveArea: number): IsothermResult => ({
  sectionArea,
  effectiveArea,
  maximumTemperature: 600,
});

describe('results computed: effectiveRatio', () => {
  it('divides the effective area by the section area', () => {
    expect(derive.effectiveRatio(result(1000, 250))).toBe(0.25);
  });

  it('is 0 without a result or with an empty section', () => {
    expect(derive.effectiveRatio(null)).toBe(0);
    expect(derive.effectiveRatio(result(0, 0))).toBe(0);
  });
});
