import type { ReinforcementBar } from '../models/reinforcement-bar';
import type { SectionPoint } from '../models/section-point';
import { isInsidePolygon } from './is-inside-polygon';

export type BarPlacementIssue = { readonly type: 'outside' } | { readonly type: 'overlap'; readonly bar: ReinforcementBar };

export function barPlacementIssue(
  point: SectionPoint,
  diameter: number,
  section: readonly SectionPoint[],
  bars: readonly ReinforcementBar[],
): BarPlacementIssue | null {
  if (!isInsidePolygon(point, section)) {
    return { type: 'outside' };
  }
  const bar = bars.find((other) => Math.hypot(other.x - point.x, other.y - point.y) < (other.diameter + diameter) / 2);
  return bar ? { type: 'overlap', bar } : null;
}
