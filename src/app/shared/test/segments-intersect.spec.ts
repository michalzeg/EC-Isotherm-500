import { describe, expect, it } from 'vitest';
import { segmentsIntersect } from '../segments-intersect';

describe('segmentsIntersect', () => {
  const a = { x: 0, y: 0 };
  const b = { x: 10, y: 10 };

  it('detects a proper crossing', () => {
    expect(segmentsIntersect(a, b, { x: 0, y: 10 }, { x: 10, y: 0 })).toBe(true);
  });

  it('is false for separate and for parallel segments', () => {
    expect(segmentsIntersect(a, b, { x: 20, y: 0 }, { x: 30, y: 5 })).toBe(false);
    expect(segmentsIntersect(a, b, { x: 0, y: 1 }, { x: 10, y: 11 })).toBe(false);
  });

  it('counts touching and collinear overlap as intersecting', () => {
    expect(segmentsIntersect(a, b, { x: 5, y: 5 }, { x: 10, y: 0 })).toBe(true);
    expect(segmentsIntersect(a, b, { x: 5, y: 5 }, { x: 15, y: 15 })).toBe(true);
    expect(segmentsIntersect(a, b, b, { x: 20, y: 0 })).toBe(true);
  });

  it('is false for collinear segments that do not overlap', () => {
    expect(segmentsIntersect(a, b, { x: 11, y: 11 }, { x: 20, y: 20 })).toBe(false);
  });
});
