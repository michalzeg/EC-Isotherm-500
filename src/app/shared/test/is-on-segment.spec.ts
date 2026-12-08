import { describe, expect, it } from 'vitest';
import { isOnSegment } from '../is-on-segment';

describe('isOnSegment', () => {
  const a = { x: 0, y: 0 };
  const b = { x: 10, y: 10 };

  it('is true for collinear points between and at the end points', () => {
    expect(isOnSegment(a, b, { x: 5, y: 5 })).toBe(true);
    expect(isOnSegment(a, b, b)).toBe(true);
  });

  it('is false for collinear points beyond the segment', () => {
    expect(isOnSegment(a, b, { x: 11, y: 11 })).toBe(false);
    expect(isOnSegment(a, b, { x: -1, y: -1 })).toBe(false);
  });
});
