import type { SectionBounds } from '../models/section-bounds';
import type { SectionPoint } from '../models/section-point';

export function getSectionBounds(points: readonly SectionPoint[]): SectionBounds {
  if (points.length === 0) {
    return { minX: 0, minY: 0, columns: 1, rows: 1 };
  }

  const xCoordinates = points.map((point) => point.x);
  const yCoordinates = points.map((point) => point.y);
  const minX = Math.floor(Math.min(...xCoordinates));
  const minY = Math.floor(Math.min(...yCoordinates));
  const maxX = Math.ceil(Math.max(...xCoordinates));
  const maxY = Math.ceil(Math.max(...yCoordinates));
  const columns = Math.max(1, maxX - minX);
  const rows = Math.max(1, maxY - minY);
  return { minX, minY, columns, rows };
}
