import { describe, expect, it } from 'vitest';
import { concreteDensity, concreteSpecificHeat, concreteThermalConductivity } from '../concrete-thermal-properties';

describe('concrete thermal properties', () => {
  it('uses the lower and upper conductivity limits', () => {
    expect(concreteThermalConductivity(20, 'lower')).toBeCloseTo(1.333, 3);
    expect(concreteThermalConductivity(20, 'upper')).toBeCloseTo(1.951, 3);
    expect(concreteThermalConductivity(1200, 'lower')).toBeCloseTo(0.549, 3);
  });

  it('applies the moisture peak of specific heat', () => {
    expect(concreteSpecificHeat(110, 0)).toBe(910);
    expect(concreteSpecificHeat(110, 1.5)).toBe(1470);
    expect(concreteSpecificHeat(110, 3)).toBe(2020);
    expect(concreteSpecificHeat(200, 3)).toBe(1000);
    expect(concreteSpecificHeat(500, 3)).toBe(1100);
  });

  it('reduces density with temperature', () => {
    expect(concreteDensity(20)).toBe(2300);
    expect(concreteDensity(1200)).toBeCloseTo(2024, 0);
  });
});
