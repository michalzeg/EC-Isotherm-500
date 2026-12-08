import type { SectionBounds } from '../models/section-bounds';
import type { SectionPoint } from '../models/section-point';
import { isInsidePolygon } from './is-inside-polygon';

export function createMaterialMask(bounds: SectionBounds, outline: readonly SectionPoint[]): Uint8Array {
  const mask = new Uint8Array(bounds.columns * bounds.rows);
  if (outline.length < 3) {
    return mask;
  }
  for (let row = 0; row < bounds.rows; row += 1) {
    for (let column = 0; column < bounds.columns; column += 1) {
      const point = { x: bounds.minX + column + 0.5, y: bounds.minY + row + 0.5 };
      if (isInsidePolygon(point, outline)) {
        mask[row * bounds.columns + column] = 1;
      }
    }
  }
  return mask;
}
