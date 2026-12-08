import type { SectionPoint } from '../models/section-point';

export function orientation(a: SectionPoint, b: SectionPoint, c: SectionPoint): number {
  return Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));
}
