import { describe, expect, it } from 'vitest';
import { outwardEdgeNormal } from '../outward-edge-normal';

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

describe('outwardEdgeNormal', () => {
  it('points out of a counter-clockwise outline', () => {
    expect(outwardEdgeNormal(square, 0)).toEqual({ x: 0, y: -1 });
    expect(outwardEdgeNormal(square, 1)).toEqual({ x: 1, y: 0 });
    expect(outwardEdgeNormal(square, 3)).toEqual({ x: -1, y: 0 });
  });

  it('points out of a clockwise outline', () => {
    const clockwise = [...square].reverse();
    expect(outwardEdgeNormal(clockwise, 0)).toEqual({ x: 0, y: 1 });
    expect(outwardEdgeNormal(clockwise, 3)).toEqual({ x: -1, y: 0 });
  });

  it('points out of the concave corner of an L-shape', () => {
    expect(outwardEdgeNormal(lShape, 2)).toEqual({ x: 0, y: 1 });
    expect(outwardEdgeNormal(lShape, 3)).toEqual({ x: 1, y: 0 });
  });

  it('is null for unknown edges, zero-length edges and outlines without area', () => {
    expect(outwardEdgeNormal(square, 4)).toBeNull();
    expect(outwardEdgeNormal([square[0]!, square[0]!, square[1]!, square[2]!], 0)).toBeNull();
    expect(outwardEdgeNormal(square.slice(0, 2), 0)).toBeNull();
  });
});
