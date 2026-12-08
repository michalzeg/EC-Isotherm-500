import type { SectionPoint } from '../models/section-point';

export function isOnSegment(a: SectionPoint, b: SectionPoint, point: SectionPoint): boolean {
  return Math.min(a.x, b.x) <= point.x && point.x <= Math.max(a.x, b.x) && Math.min(a.y, b.y) <= point.y && point.y <= Math.max(a.y, b.y);
}
