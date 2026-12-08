import { describe, expect, it } from 'vitest';
import { closestSegmentIndex } from '../closest-segment-index';

const square = [
  { x: 0, y: 0 },
  { x: 10, y: 0 },
  { x: 10, y: 10 },
  { x: 0, y: 10 },
];

describe('closestSegmentIndex', () => {
  it('returns the index of the nearest edge (edge i runs from vertex i to i + 1)', () => {
    expect(closestSegmentIndex({ x: 5, y: 1 }, square, 2)).toBe(0);
    expect(closestSegmentIndex({ x: 9, y: 5 }, square, 2)).toBe(1);
    expect(closestSegmentIndex({ x: 5, y: 9 }, square, 2)).toBe(2);
    expect(closestSegmentIndex({ x: 1, y: 5 }, square, 2)).toBe(3);
  });

  it('returns null when no edge is within the maximum distance', () => {
    expect(closestSegmentIndex({ x: 5, y: 5 }, square, 2)).toBeNull();
    expect(closestSegmentIndex({ x: 5, y: 5 }, [], 100)).toBeNull();
  });

  it('prefers the first edge on a tie', () => {
    expect(closestSegmentIndex({ x: 0, y: 0 }, square, 1)).toBe(0);
  });
});
