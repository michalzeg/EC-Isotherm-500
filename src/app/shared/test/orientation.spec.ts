import { describe, expect, it } from 'vitest';
import { orientation } from '../orientation';

describe('orientation', () => {
  const a = { x: 0, y: 0 };
  const b = { x: 10, y: 0 };

  it('is 1 for a counter-clockwise turn and -1 for a clockwise turn', () => {
    expect(orientation(a, b, { x: 10, y: 10 })).toBe(1);
    expect(orientation(a, b, { x: 10, y: -10 })).toBe(-1);
  });

  it('is 0 for collinear points', () => {
    expect(orientation(a, b, { x: 20, y: 0 })).toBe(0);
  });
});
