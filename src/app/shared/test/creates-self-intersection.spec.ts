import { describe, expect, it } from 'vitest';
import { createsSelfIntersection } from '../creates-self-intersection';

describe('createsSelfIntersection', () => {
  const open = [
    { x: 0, y: 0 },
    { x: 10, y: 0 },
    { x: 10, y: 10 },
  ];

  it('accepts anything for an empty polyline', () => {
    expect(createsSelfIntersection([], { x: 1, y: 1 })).toBe(false);
  });

  it('accepts a vertex that keeps the polyline simple', () => {
    expect(createsSelfIntersection(open, { x: 0, y: 10 })).toBe(false);
  });

  it('accepts continuing straight on along the previous segment', () => {
    expect(createsSelfIntersection(open, { x: 10, y: 20 })).toBe(false);
  });

  it('rejects a segment that crosses an earlier one', () => {
    expect(createsSelfIntersection([...open, { x: 5, y: 10 }], { x: 5, y: -5 })).toBe(true);
  });

  it('rejects revisiting an earlier vertex', () => {
    expect(createsSelfIntersection([...open, { x: 0, y: 10 }], { x: 10, y: 0 })).toBe(true);
  });

  it('rejects folding back over the previous segment', () => {
    expect(createsSelfIntersection(open, { x: 10, y: 5 })).toBe(true);
  });

  it('checks the closing segment', () => {
    const hook = [
      { x: 0, y: 5 },
      { x: 5, y: 5 },
      { x: 5, y: 10 },
      { x: 10, y: 10 },
      { x: 10, y: 6 },
    ];
    expect(createsSelfIntersection(hook.slice(0, -1), hook.at(-1)!)).toBe(false);
    expect(createsSelfIntersection(hook, hook[0]!, true)).toBe(true);
    expect(createsSelfIntersection([...open, { x: 0, y: 10 }], open[0]!, true)).toBe(false);
  });
});
