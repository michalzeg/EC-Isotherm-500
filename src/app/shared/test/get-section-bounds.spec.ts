import { describe, expect, it } from 'vitest';
import { getSectionBounds } from '../get-section-bounds';

const square = [
  { x: 0, y: 0 },
  { x: 10, y: 0 },
  { x: 10, y: 10 },
  { x: 0, y: 10 },
];

describe('getSectionBounds', () => {
  it('returns a single cell for an empty outline', () => {
    expect(getSectionBounds([])).toEqual({ minX: 0, minY: 0, columns: 1, rows: 1 });
  });

  it('encloses the outline in whole cells, including negative and fractional coordinates', () => {
    expect(getSectionBounds(square)).toEqual({ minX: 0, minY: 0, columns: 10, rows: 10 });
    expect(
      getSectionBounds([
        { x: -2.5, y: 1.2 },
        { x: 3.1, y: 4 },
      ]),
    ).toEqual({ minX: -3, minY: 1, columns: 7, rows: 3 });
  });

  it('never returns zero columns or rows for degenerate outlines', () => {
    expect(getSectionBounds([{ x: 4, y: 4 }])).toEqual({ minX: 4, minY: 4, columns: 1, rows: 1 });
  });
});
