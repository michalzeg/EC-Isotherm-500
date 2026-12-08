import { describe, expect, it } from 'vitest';
import { isInsidePolygon } from '../is-inside-polygon';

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

describe('isInsidePolygon', () => {
  it('detects points inside and outside a convex polygon', () => {
    expect(isInsidePolygon({ x: 5, y: 5 }, square)).toBe(true);
    expect(isInsidePolygon({ x: 15, y: 5 }, square)).toBe(false);
    expect(isInsidePolygon({ x: 5, y: -1 }, square)).toBe(false);
  });

  it('handles the cut-out of a concave polygon', () => {
    expect(isInsidePolygon({ x: 2.5, y: 7.5 }, lShape)).toBe(true);
    expect(isInsidePolygon({ x: 7.5, y: 7.5 }, lShape)).toBe(false);
  });

  it('is false for an empty outline', () => {
    expect(isInsidePolygon({ x: 0, y: 0 }, [])).toBe(false);
  });
});
