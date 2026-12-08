import type { ReinforcementBar } from './reinforcement-bar';
import type { SectionPoint } from './section-point';

export interface Drawing {
  readonly section: readonly SectionPoint[];
  readonly fireExposedEdges: readonly boolean[];
  readonly bars: readonly ReinforcementBar[];
}
