import type { SectionPoint } from '../models/section-point';
import { isOnSegment } from './is-on-segment';
import { orientation } from './orientation';

export function segmentsIntersect(a: SectionPoint, b: SectionPoint, c: SectionPoint, d: SectionPoint): boolean {
  const o1 = orientation(a, b, c);
  const o2 = orientation(a, b, d);
  const o3 = orientation(c, d, a);
  const o4 = orientation(c, d, b);
  if (o1 !== o2 && o3 !== o4) {
    return true;
  }
  return (o1 === 0 && isOnSegment(a, b, c)) || (o2 === 0 && isOnSegment(a, b, d)) || (o3 === 0 && isOnSegment(c, d, a)) || (o4 === 0 && isOnSegment(c, d, b));
}
