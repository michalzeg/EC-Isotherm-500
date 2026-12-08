import type { SectionPoint } from '../models/section-point';
import { orientation } from './orientation';
import { segmentsIntersect } from './segments-intersect';

export function createsSelfIntersection(polyline: readonly SectionPoint[], next: SectionPoint, closing = false): boolean {
  const last = polyline[polyline.length - 1];
  if (!last) {
    return false;
  }
  const lastSegment = polyline.length - 2;
  const firstAllowed = closing ? 1 : 0;
  for (let index = firstAllowed; index < lastSegment; index += 1) {
    if (segmentsIntersect(polyline[index]!, polyline[index + 1]!, last, next)) {
      return true;
    }
  }
  if (!closing) {
    if (polyline.slice(0, -1).some((point) => point.x === next.x && point.y === next.y)) {
      return true;
    }
    const previous = polyline[polyline.length - 2];
    if (previous && orientation(previous, last, next) === 0) {
      const backwards = (next.x - last.x) * (last.x - previous.x) + (next.y - last.y) * (last.y - previous.y) < 0;
      if (backwards) {
        return true;
      }
    }
  }
  return false;
}
