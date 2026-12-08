import { describe, expect, it } from 'vitest';
import { polygonArea } from '../polygon-area';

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

describe('polygonArea', () => {
  it('computes the area regardless of winding direction', () => {
    expect(polygonArea(square)).toBe(100);
    expect(polygonArea([...square].reverse())).toBe(100);
  });

  it('handles concave polygons', () => {
    expect(polygonArea(lShape)).toBe(75);
  });

  it('is zero for fewer than three points', () => {
    expect(polygonArea([])).toBe(0);
    expect(polygonArea(square.slice(0, 2))).toBe(0);
  });
});
