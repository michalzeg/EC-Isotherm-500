import type { SectionPoint } from '../models/section-point';
import { signedPolygonArea } from './signed-polygon-area';

export function outwardEdgeNormal(outline: readonly SectionPoint[], index: number): SectionPoint | null {
  const start = outline[index];
  const end = outline[(index + 1) % outline.length];
  const orientation = Math.sign(signedPolygonArea(outline));
  if (!start || !end || orientation === 0) {
    return null;
  }
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  if (length === 0) {
    return null;
  }
  return { x: (orientation * dy) / length + 0, y: (-orientation * dx) / length + 0 };
}
