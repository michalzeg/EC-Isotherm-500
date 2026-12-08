import { DEFAULT_CONCRETE_SETTINGS } from '../../domain/concrete-thermal-properties';
import type { Drawing } from '../../models/drawing';
import type { ReinforcementBar } from '../../models/reinforcement-bar';
import type { SectionPoint } from '../../models/section-point';
import type { SimulationSettings } from './simulation-store';

export const DEFAULT_SECTION_POINTS: readonly SectionPoint[] = [
  { x: 0, y: 0 },
  { x: 300, y: 0 },
  { x: 300, y: 600 },
  { x: 0, y: 600 },
];

export const DEFAULT_FIRE_EXPOSED_EDGES: readonly boolean[] = [true, true, false, true];

export const DEFAULT_BARS: readonly ReinforcementBar[] = [
  { id: 1, x: 50, y: 50, diameter: 20 },
  { id: 2, x: 150, y: 50, diameter: 20 },
  { id: 3, x: 250, y: 50, diameter: 20 },
];

export const DEFAULT_DRAWING: Drawing = {
  section: DEFAULT_SECTION_POINTS,
  fireExposedEdges: DEFAULT_FIRE_EXPOSED_EDGES,
  bars: DEFAULT_BARS,
};

export const DEFAULT_SETTINGS: SimulationSettings = {
  durationMinutes: 60,
  meshSizeMm: 1,
  fireCurve: 'standard',
  ...DEFAULT_CONCRETE_SETTINGS,
};
