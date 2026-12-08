import { describe, expect, it } from 'vitest';
import { createMaterialMask } from '../create-material-mask';
import { getSectionBounds } from '../get-section-bounds';

const square = [
  { x: 0, y: 0 },
  { x: 10, y: 0 },
  { x: 10, y: 10 },
  { x: 0, y: 10 },
];

const lShape = [
  { x: 0, y: 0 },
  { x: 10, y: 0 },
  { x: 10, y: 5 },
  { x: 5, y: 5 },
  { x: 5, y: 10 },
  { x: 0, y: 10 },
];

describe('createMaterialMask', () => {
  it('is empty for an outline with fewer than three points', () => {
    const bounds = { minX: 0, minY: 0, columns: 2, rows: 2 };
    expect(Array.from(createMaterialMask(bounds, square.slice(0, 2)))).toEqual([0, 0, 0, 0]);
  });

  it('marks every cell whose centre is inside, also for concave outlines', () => {
    const outline = lShape.map((point) => ({ x: point.x / 5, y: point.y / 5 }));
    const mask = createMaterialMask(getSectionBounds(outline), outline);
    expect(Array.from(mask)).toEqual([1, 1, 1, 0]);
  });
});
