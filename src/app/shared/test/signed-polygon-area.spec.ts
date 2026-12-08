import { describe, expect, it } from 'vitest';
import { signedPolygonArea } from '../signed-polygon-area';

const square = [
  { x: 0, y: 0 },
  { x: 10, y: 0 },
  { x: 10, y: 10 },
  { x: 0, y: 10 },
];

describe('signedPolygonArea', () => {
  it('is positive counter-clockwise and negative clockwise', () => {
    expect(signedPolygonArea(square)).toBe(100);
    expect(signedPolygonArea([...square].reverse())).toBe(-100);
  });
});
