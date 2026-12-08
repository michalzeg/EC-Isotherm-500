import type { DrawingTool } from './drawing-menu/drawing-menu';

export const MIN_SCALE = 0.02;
export const MAX_SCALE = 20;
export const MIN_GRID_PIXELS = 8;
export const GRID_MULTIPLIERS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];
export const FIT_MARGIN = 0.1;
export const PAN_THRESHOLD_PX = 3;
export const EDGE_PICK_DISTANCE_PX = 12;

export const COLORS = {
  background: '#f8fafc',
  grid: '#cbd5e1',
  xAxis: '#15803d',
  yAxis: '#b91c1c',
  outline: '#334155',
  fireEdge: '#ea580c',
  activeEdge: '#7c3aed',
  fireLabel: '#9a3412',
  fireLabelBackground: '#ffffff',
  draft: '#0369a1',
  bar: '#1e293b',
  barStroke: '#ffffff',
  hot: [153, 27, 27],
  cold: [254, 243, 199],
  warm: [249, 115, 22],
} as const;

export const TOOL_HINTS: Readonly<Record<DrawingTool, string>> = {
  none: 'Drag to pan, scroll to zoom.',
  section:
    'Click or press Enter to add a vertex; click the first vertex to close. Arrow keys move the cursor, Backspace or right-click removes the last vertex, Escape cancels.',
  edges: 'Left-click an edge to expose it to fire, right-click to remove exposure. With the keyboard, arrow keys choose an edge and Enter toggles it.',
  bars: 'Click or press Enter to place a bar; right-click or Delete removes the bar under the cursor. Arrow keys move the cursor.',
};
