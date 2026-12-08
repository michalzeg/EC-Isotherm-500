import type { SectionPoint } from '../models/section-point';
import { signedPolygonArea } from './signed-polygon-area';

export function polygonArea(outline: readonly SectionPoint[]): number {
  return Math.abs(signedPolygonArea(outline));
}
