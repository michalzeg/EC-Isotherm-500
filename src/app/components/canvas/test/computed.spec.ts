import { describe, expect, it, vi } from 'vitest';
import type { TemperatureField } from '../../../domain/temperature-field';
import * as derive from '../computed';
import { COLORS } from '../defaults';

const size = { width: 800, height: 600 };
const view = { center: { x: 0, y: 0 }, scale: 2 };
const pointer = { screen: { x: 10, y: 20 }, world: { x: 75.4, y: 24.6 } };

const field: TemperatureField = {
  bounds: { minX: 0, minY: 0, columns: 2, rows: 2 },
  meshSize: 50,
  values: new Float32Array([20, 800, Number.NaN, 260]),
};

const inputs: derive.TooltipInputs = {
  tool: 'none',
  cursor: null,
  pointer: null,
  activeEdge: null,
  fireExposedEdges: [true, false],
  field: null,
  size,
  view,
};

describe('canvas computed: barPlacementMessage', () => {
  const point = { x: 120, y: 60 };

  it('asks to enter edit mode first', () => {
    expect(derive.barPlacementMessage({ type: 'not-editing' }, point, 20)).toBe('Click Edit before placing bars.');
  });

  it('names the centre that lies outside the section', () => {
    expect(derive.barPlacementMessage({ type: 'outside' }, point, 20)).toBe('The bar centre at x 120 mm, y 60 mm lies outside the section.');
  });

  it('names the bar that would be overlapped', () => {
    const bar = { id: 2, x: 150, y: 50, diameter: 25 };
    expect(derive.barPlacementMessage({ type: 'overlap', bar }, point, 20)).toBe(
      'A Ø20 mm bar at x 120 mm, y 60 mm would overlap the Ø25 mm bar at x 150 mm, y 50 mm.',
    );
  });
});

describe('canvas computed: modeLabel', () => {
  it('names the mode and flags unsaved changes while editing', () => {
    expect(derive.modeLabel(false, false)).toBe('View mode.');
    expect(derive.modeLabel(true, false)).toBe('Edit mode.');
    expect(derive.modeLabel(true, true)).toBe('Edit mode, unsaved changes.');
  });
});

describe('canvas computed: fireEdgeLabels', () => {
  const beam = [
    { x: 0, y: 0 },
    { x: 300, y: 0 },
    { x: 300, y: 600 },
    { x: 0, y: 600 },
  ];

  it('labels each fire-exposed edge at its midpoint, pointing out of the section', () => {
    expect(derive.fireEdgeLabels(beam, [true, true, false, true], 841.6)).toEqual([
      { edge: 0, anchor: { x: 150, y: 0 }, direction: { x: 0, y: -1 }, text: '842 °C' },
      { edge: 1, anchor: { x: 300, y: 300 }, direction: { x: 1, y: 0 }, text: '842 °C' },
      { edge: 3, anchor: { x: 0, y: 300 }, direction: { x: -1, y: 0 }, text: '842 °C' },
    ]);
  });

  it('points outwards for a clockwise outline too', () => {
    const clockwise = [...beam].reverse();
    expect(derive.fireEdgeLabels(clockwise, [true, false, false, false], 20)).toEqual([
      { edge: 0, anchor: { x: 150, y: 600 }, direction: { x: 0, y: 1 }, text: '20 °C' },
    ]);
  });

  it('has no labels without exposed edges or without a section', () => {
    expect(derive.fireEdgeLabels(beam, [false, false, false, false], 500)).toEqual([]);
    expect(derive.fireEdgeLabels([], [], 500)).toEqual([]);
  });
});

describe('canvas computed: gridSpacing', () => {
  it('uses the mesh size when its lines are far enough apart', () => {
    expect(derive.gridSpacing(5, 1.6)).toBe(5);
  });

  it('coarsens to the first multiple that is at least 8 px wide', () => {
    expect(derive.gridSpacing(5, 0.8)).toBe(10);
    expect(derive.gridSpacing(10, 0.1)).toBe(100);
  });

  it('falls back to 1000 × the mesh size when zoomed far out', () => {
    expect(derive.gridSpacing(1, 0.000001)).toBe(1000);
  });
});

describe('canvas computed: tooltip', () => {
  it('follows the snapped cursor for the section and bar tools', () => {
    for (const tool of ['section', 'bars'] as const) {
      expect(derive.tooltip({ ...inputs, tool, cursor: { x: 10, y: -5 }, pointer })).toEqual({
        position: { x: 420, y: 310 },
        title: 'x 10 mm, y -5 mm',
        detail: null,
      });
    }
  });

  it('is hidden without a pointer when there is no cursor to follow', () => {
    expect(derive.tooltip(inputs)).toBeNull();
    expect(derive.tooltip({ ...inputs, tool: 'section' })).toBeNull();
  });

  it('names the edge under the pointer for the edges tool', () => {
    expect(derive.tooltip({ ...inputs, tool: 'edges', pointer })).toBeNull();
    expect(derive.tooltip({ ...inputs, tool: 'edges', pointer, activeEdge: 0 })?.title).toBe('Edge 1: fire-exposed');
    expect(derive.tooltip({ ...inputs, tool: 'edges', pointer, activeEdge: 1 })).toEqual({
      position: pointer.screen,
      title: 'Edge 2: adiabatic',
      detail: null,
    });
  });

  it('shows the rounded pointer position and the temperature under it', () => {
    expect(derive.tooltip({ ...inputs, pointer })).toEqual({ position: pointer.screen, title: 'x 75 mm, y 25 mm', detail: null });
    expect(derive.tooltip({ ...inputs, pointer, field })?.detail).toBe(800);
  });
});

describe('canvas computed: heatColor', () => {
  it('is the cold colour at or below 20 °C', () => {
    expect(derive.heatColor(20)).toEqual(COLORS.cold);
    expect(derive.heatColor(-10)).toEqual(COLORS.cold);
  });

  it('reaches the warm colour at the isotherm and turns hot above it', () => {
    expect(derive.heatColor(500)).toEqual(COLORS.warm);
    expect(derive.heatColor(501)).toEqual(COLORS.hot);
  });

  it('interpolates each channel in between', () => {
    expect(derive.heatColor(260)).toEqual([252, 179, 111]);
  });
});

describe('canvas computed: heatmap', () => {
  it('writes one opaque pixel per cell, flipping rows and skipping NaN', () => {
    const pixels = derive.heatmapPixels(field);
    expect(Array.from(pixels)).toEqual([0, 0, 0, 0, 252, 179, 111, 255, ...COLORS.cold, 255, ...COLORS.hot, 255]);
  });

  it('renders no image without a field', () => {
    expect(derive.heatmapImage(null, document)).toBeNull();
  });

  it('renders the pixels to an offscreen canvas sized to the grid', () => {
    const putImageData = vi.fn();
    const context = {
      createImageData: (width: number, height: number) => ({ data: new Uint8ClampedArray(width * height * 4) }),
      putImageData,
    };
    const canvas = { width: 0, height: 0, getContext: () => context };
    const fakeDocument = { createElement: () => canvas } as unknown as Document;

    expect(derive.heatmapImage(field, fakeDocument)).toBe(canvas);
    expect(canvas).toMatchObject({ width: 2, height: 2 });
    expect(Array.from(putImageData.mock.calls[0]![0].data)).toEqual(Array.from(derive.heatmapPixels(field)));
  });

  it('renders no image without a 2D context', () => {
    const fakeDocument = { createElement: () => ({ getContext: () => null }) } as unknown as Document;
    expect(derive.heatmapImage(field, fakeDocument)).toBeNull();
  });
});
