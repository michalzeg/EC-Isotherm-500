import { describe, expect, it } from 'vitest';
import { distanceToSegment } from '../distance-to-segment';

describe('distanceToSegment', () => {
  const start = { x: 0, y: 0 };
  const end = { x: 10, y: 0 };

  it('measures perpendicular distance to the segment interior', () => {
    expect(distanceToSegment({ x: 5, y: 3 }, start, end)).toBe(3);
  });

  it('measures distance to the nearest end point beyond the segment', () => {
    expect(distanceToSegment({ x: -3, y: 4 }, start, end)).toBe(5);
    expect(distanceToSegment({ x: 13, y: 4 }, start, end)).toBe(5);
  });

  it('treats a zero-length segment as a point', () => {
    expect(distanceToSegment({ x: 3, y: 4 }, start, start)).toBe(5);
  });
});
