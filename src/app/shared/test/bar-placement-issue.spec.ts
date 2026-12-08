import { describe, expect, it } from 'vitest';
import { barPlacementIssue } from '../bar-placement-issue';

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

describe('barPlacementIssue', () => {
  const bars = [{ id: 1, x: 5, y: 5, diameter: 2 }];

  it('accepts a bar inside the section that clears the other bars', () => {
    expect(barPlacementIssue({ x: 8, y: 5 }, 2, square, bars)).toBeNull();
  });

  it('refuses a centre outside the section, including the concave notch of an L-shape', () => {
    expect(barPlacementIssue({ x: 11, y: 5 }, 2, square, bars)).toEqual({ type: 'outside' });
    expect(barPlacementIssue({ x: 7, y: 7 }, 1, lShape, [])).toEqual({ type: 'outside' });
  });

  it('names the bar a new bar would overlap', () => {
    expect(barPlacementIssue({ x: 6.5, y: 5 }, 2, square, bars)).toEqual({ type: 'overlap', bar: bars[0] });
  });
});
