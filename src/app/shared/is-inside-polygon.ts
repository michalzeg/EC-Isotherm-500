import type { SectionPoint } from '../models/section-point';

export function isInsidePolygon(point: SectionPoint, outline: readonly SectionPoint[]): boolean {
  let isInside = false;
  for (let current = 0, previous = outline.length - 1; current < outline.length; previous = current++) {
    const start = outline[current];
    const end = outline[previous];
    if (!start || !end) {
      continue;
    }
    const crossesRay = start.y > point.y !== end.y > point.y;
    const xAtIntersection = ((end.x - start.x) * (point.y - start.y)) / (end.y - start.y) + start.x;
    if (crossesRay && point.x < xAtIntersection) {
      isInside = !isInside;
    }
  }
  return isInside;
}
