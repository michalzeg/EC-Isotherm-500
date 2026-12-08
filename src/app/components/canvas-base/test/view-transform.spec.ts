import { describe, expect, it } from 'vitest';
import { screenToWorld, worldToScreen } from '../view-transform';

const size = { width: 800, height: 600 };
const view = { center: { x: 150, y: 300 }, scale: 2 };

describe('view-transform', () => {
  it('maps the middle of the canvas to the view centre', () => {
    expect(screenToWorld({ x: 400, y: 300 }, size, view)).toEqual({ x: 150, y: 300 });
    expect(worldToScreen({ x: 150, y: 300 }, size, view)).toEqual({ x: 400, y: 300 });
  });

  it('scales distances and flips the y axis', () => {
    expect(worldToScreen({ x: 160, y: 310 }, size, view)).toEqual({ x: 420, y: 280 });
    expect(screenToWorld({ x: 0, y: 0 }, size, view)).toEqual({ x: -50, y: 450 });
  });

  it('round-trips between the two systems', () => {
    const point = { x: 12.5, y: -40 };
    expect(screenToWorld(worldToScreen(point, size, view), size, view)).toEqual(point);
  });
});
