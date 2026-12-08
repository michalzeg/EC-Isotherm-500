import type { SectionBounds } from '../models/section-bounds';
import type { SectionPoint } from '../models/section-point';

export interface TemperatureField {
  readonly bounds: SectionBounds;
  readonly meshSize: number;
  readonly values: Float32Array;
}

export const ISOTHERM_TEMPERATURE = 500;

export interface IsothermResult {
  readonly sectionArea: number;
  readonly effectiveArea: number;
  readonly maximumTemperature: number;
}

export function cellTemperatureAt(field: TemperatureField, point: SectionPoint): number | null {
  const column = Math.floor(point.x / field.meshSize) - field.bounds.minX;
  const row = Math.floor(point.y / field.meshSize) - field.bounds.minY;
  if (column < 0 || row < 0 || column >= field.bounds.columns || row >= field.bounds.rows) {
    return null;
  }
  const value = field.values[row * field.bounds.columns + column]!;
  return Number.isNaN(value) ? null : value;
}

export function interpolateTemperature(field: TemperatureField, point: SectionPoint): number | null {
  const { bounds, meshSize, values } = field;
  const gridX = point.x / meshSize - bounds.minX - 0.5;
  const gridY = point.y / meshSize - bounds.minY - 0.5;
  const column = Math.floor(gridX);
  const row = Math.floor(gridY);
  const fractionX = gridX - column;
  const fractionY = gridY - row;
  let weightedSum = 0;
  let totalWeight = 0;
  for (const [offsetX, offsetY] of [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ] as const) {
    const c = column + offsetX;
    const r = row + offsetY;
    if (c < 0 || r < 0 || c >= bounds.columns || r >= bounds.rows) {
      continue;
    }
    const value = values[r * bounds.columns + c]!;
    if (Number.isNaN(value)) {
      continue;
    }
    const weight = (offsetX ? fractionX : 1 - fractionX) * (offsetY ? fractionY : 1 - fractionY);
    weightedSum += weight * value;
    totalWeight += weight;
  }
  return totalWeight > 0 ? weightedSum / totalWeight : null;
}

export function calculateIsotherm(field: TemperatureField): IsothermResult {
  const { bounds, meshSize, values } = field;
  const cellArea = meshSize ** 2;
  let sectionCells = 0;
  let effectiveCells = 0;
  let maximumTemperature = -Infinity;
  for (let row = 0; row < bounds.rows; row += 1) {
    for (let column = 0; column < bounds.columns; column += 1) {
      const value = values[row * bounds.columns + column]!;
      if (Number.isNaN(value)) {
        continue;
      }
      sectionCells += 1;
      maximumTemperature = Math.max(maximumTemperature, value);
      if (value <= ISOTHERM_TEMPERATURE) {
        effectiveCells += 1;
      }
    }
  }
  return {
    sectionArea: sectionCells * cellArea,
    effectiveArea: effectiveCells * cellArea,
    maximumTemperature: sectionCells > 0 ? maximumTemperature : Number.NaN,
  };
}
