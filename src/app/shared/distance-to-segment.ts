import type { SectionPoint } from '../models/section-point';

export function distanceToSegment(point: SectionPoint, start: SectionPoint, end: SectionPoint): number {
  const deltaX = end.x - start.x;
  const deltaY = end.y - start.y;
  const lengthSquared = deltaX ** 2 + deltaY ** 2;
  if (lengthSquared === 0) {
    return Math.hypot(point.x - start.x, point.y - start.y);
  }
  const progress = Math.max(0, Math.min(1, ((point.x - start.x) * deltaX + (point.y - start.y) * deltaY) / lengthSquared));
  return Math.hypot(point.x - (start.x + progress * deltaX), point.y - (start.y + progress * deltaY));
}
