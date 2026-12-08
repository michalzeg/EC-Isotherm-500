import type { SectionPoint } from '../models/section-point';
import { distanceToSegment } from './distance-to-segment';

export function closestSegmentIndex(point: SectionPoint, outline: readonly SectionPoint[], maximumDistance: number): number | null {
  let closestIndex: number | null = null;
  let closestDistance = Infinity;
  outline.forEach((start, index) => {
    const end = outline[(index + 1) % outline.length];
    if (!end) {
      return;
    }
    const distance = distanceToSegment(point, start, end);
    if (distance < closestDistance) {
      closestDistance = distance;
      closestIndex = index;
    }
  });
  return closestDistance <= maximumDistance ? closestIndex : null;
}
