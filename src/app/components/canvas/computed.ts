import type { SectionPoint } from '../../models/section-point';
import type { BarPlacement } from '../../services/store/simulation-store';
import { outwardEdgeNormal } from '../../shared/outward-edge-normal';
import { cellTemperatureAt, ISOTHERM_TEMPERATURE, type TemperatureField } from '../../domain/temperature-field';
import type { PointerState } from '../canvas-base/canvas-base';
import { worldToScreen, type CanvasSize, type ViewState } from '../canvas-base/view-transform';
import { COLORS, GRID_MULTIPLIERS, MIN_GRID_PIXELS } from './defaults';
import type { DrawingTool } from './drawing-menu/drawing-menu';

type Rgb = readonly [number, number, number];

export interface Tooltip {
  readonly position: SectionPoint;
  readonly title: string;
  readonly detail: number | null;
}

export interface FireEdgeLabel {
  readonly edge: number;
  readonly anchor: SectionPoint;
  readonly direction: SectionPoint;
  readonly text: string;
}

export interface TooltipInputs {
  readonly tool: DrawingTool;
  readonly cursor: SectionPoint | null;
  readonly pointer: PointerState | null;
  readonly activeEdge: number | null;
  readonly fireExposedEdges: readonly boolean[];
  readonly field: TemperatureField | null;
  readonly size: CanvasSize;
  readonly view: ViewState;
}

export function barPlacementMessage(placement: Exclude<BarPlacement, { type: 'placed' }>, point: SectionPoint, diameter: number): string {
  switch (placement.type) {
    case 'not-editing':
      return 'Click Edit before placing bars.';
    case 'outside':
      return `The bar centre at x ${point.x} mm, y ${point.y} mm lies outside the section.`;
    case 'overlap': {
      const { bar } = placement;
      return `A Ø${diameter} mm bar at x ${point.x} mm, y ${point.y} mm would overlap the Ø${bar.diameter} mm bar at x ${bar.x} mm, y ${bar.y} mm.`;
    }
  }
}

export function modeLabel(isEditing: boolean, hasUnsavedChanges: boolean): string {
  if (!isEditing) {
    return 'View mode.';
  }
  return hasUnsavedChanges ? 'Edit mode, unsaved changes.' : 'Edit mode.';
}

export function gridSpacing(meshSize: number, scale: number): number {
  const multiplier = GRID_MULTIPLIERS.find((value) => meshSize * value * scale >= MIN_GRID_PIXELS) ?? 1000;
  return meshSize * multiplier;
}

export function fireEdgeLabels(section: readonly SectionPoint[], fireExposedEdges: readonly boolean[], gasTemperature: number): readonly FireEdgeLabel[] {
  const text = `${Math.round(gasTemperature)} °C`;
  return fireExposedEdges.flatMap((exposed, edge) => {
    const start = section[edge];
    const end = section[(edge + 1) % section.length];
    const direction = outwardEdgeNormal(section, edge);
    if (!exposed || !start || !end || !direction) {
      return [];
    }
    return [{ edge, anchor: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 }, direction, text }];
  });
}

export function tooltip({ tool, cursor, pointer, activeEdge, fireExposedEdges, field, size, view }: TooltipInputs): Tooltip | null {
  if ((tool === 'section' || tool === 'bars') && cursor) {
    return { position: worldToScreen(cursor, size, view), title: `x ${cursor.x} mm, y ${cursor.y} mm`, detail: null };
  }
  if (!pointer) {
    return null;
  }
  if (tool === 'edges') {
    if (activeEdge === null) {
      return null;
    }
    const state = fireExposedEdges[activeEdge] ? 'fire-exposed' : 'adiabatic';
    return { position: pointer.screen, title: `Edge ${activeEdge + 1}: ${state}`, detail: null };
  }
  return {
    position: pointer.screen,
    title: `x ${pointer.world.x.toFixed(0)} mm, y ${pointer.world.y.toFixed(0)} mm`,
    detail: field ? cellTemperatureAt(field, pointer.world) : null,
  };
}

export function heatColor(temperature: number): Rgb {
  if (temperature > ISOTHERM_TEMPERATURE) {
    return COLORS.hot;
  }
  const ratio = Math.max(0, Math.min(1, (temperature - 20) / (ISOTHERM_TEMPERATURE - 20)));
  const channel = (index: 0 | 1 | 2): number => Math.round(COLORS.cold[index] + ratio * (COLORS.warm[index] - COLORS.cold[index]));
  return [channel(0), channel(1), channel(2)];
}

export function heatmapPixels(field: TemperatureField): Uint8ClampedArray {
  const { columns, rows } = field.bounds;
  const pixels = new Uint8ClampedArray(columns * rows * 4);
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      const value = field.values[row * columns + column]!;
      if (Number.isNaN(value)) {
        continue;
      }
      const offset = ((rows - 1 - row) * columns + column) * 4;
      pixels.set([...heatColor(value), 255], offset);
    }
  }
  return pixels;
}

export function heatmapImage(field: TemperatureField | null, document: Document): HTMLCanvasElement | null {
  if (!field) {
    return null;
  }
  const { columns, rows } = field.bounds;
  const image = document.createElement('canvas');
  image.width = columns;
  image.height = rows;
  const context = image.getContext('2d');
  if (!context) {
    return null;
  }
  const data = context.createImageData(columns, rows);
  data.data.set(heatmapPixels(field));
  context.putImageData(data, 0, 0);
  return image;
}
