import { describe, expect, it } from 'vitest';
import { calculateIsotherm, cellTemperatureAt, interpolateTemperature, type TemperatureField } from '../temperature-field';

const field: TemperatureField = {
  bounds: { minX: 1, minY: 0, columns: 3, rows: 2 },
  meshSize: 10,
  values: new Float32Array([700, 300, Number.NaN, 600, 200, 100]),
};

describe('cellTemperatureAt', () => {
  it('returns the temperature of the cell containing the point', () => {
    expect(cellTemperatureAt(field, { x: 15, y: 5 })).toBe(700);
    expect(cellTemperatureAt(field, { x: 39, y: 19 })).toBe(100);
  });

  it('returns null outside the grid', () => {
    expect(cellTemperatureAt(field, { x: 5, y: 5 })).toBeNull();
    expect(cellTemperatureAt(field, { x: 45, y: 5 })).toBeNull();
    expect(cellTemperatureAt(field, { x: 15, y: -1 })).toBeNull();
    expect(cellTemperatureAt(field, { x: 15, y: 25 })).toBeNull();
  });

  it('returns null for a grid cell outside the section', () => {
    expect(cellTemperatureAt(field, { x: 35, y: 5 })).toBeNull();
  });
});

describe('interpolateTemperature', () => {
  it('returns the cell value exactly at a cell centre', () => {
    expect(interpolateTemperature(field, { x: 15, y: 5 })).toBeCloseTo(700, 6);
  });

  it('interpolates bilinearly between four cell centres', () => {
    expect(interpolateTemperature(field, { x: 20, y: 10 })).toBeCloseTo(450, 6);
    expect(interpolateTemperature(field, { x: 17.5, y: 5 })).toBeCloseTo(600, 6);
  });

  it('ignores cells outside the section and renormalises the weights', () => {
    expect(interpolateTemperature(field, { x: 30, y: 10 })).toBeCloseTo(200, 6);
  });

  it('ignores neighbours outside the grid near its edge', () => {
    expect(interpolateTemperature(field, { x: 11, y: 5 })).toBeCloseTo(700, 6);
  });

  it('returns null when no section cell surrounds the point', () => {
    expect(interpolateTemperature(field, { x: 100, y: 100 })).toBeNull();
  });
});

describe('calculateIsotherm', () => {
  it('reports the section and the part at or below 500 °C', () => {
    const result = calculateIsotherm(field);
    expect(result.sectionArea).toBe(5 * 100);
    expect(result.effectiveArea).toBe(3 * 100);
    expect(result.maximumTemperature).toBe(700);
  });

  it('has no effective area when everything is above 500 °C', () => {
    const hot: TemperatureField = { ...field, values: new Float32Array([900, 800, 700, 600, 550, 501]) };
    const result = calculateIsotherm(hot);
    expect(result.effectiveArea).toBe(0);
  });

  it('counts exactly 500 °C as effective', () => {
    const edge: TemperatureField = { ...field, values: new Float32Array([500, 900, 900, 900, 900, 900]) };
    expect(calculateIsotherm(edge).effectiveArea).toBe(100);
  });

  it('reports NaN maximum for a field without section cells', () => {
    const empty: TemperatureField = { ...field, values: new Float32Array(6).fill(Number.NaN) };
    const result = calculateIsotherm(empty);
    expect(result.sectionArea).toBe(0);
    expect(result.maximumTemperature).toBeNaN();
  });
});
