import type { SectionPoint } from '../models/section-point';

export function signedPolygonArea(outline: readonly SectionPoint[]): number {
  let doubled = 0;
  outline.forEach((point, index) => {
    const next = outline[(index + 1) % outline.length]!;
    doubled += point.x * next.y - next.x * point.y;
  });
  return doubled / 2;
}
