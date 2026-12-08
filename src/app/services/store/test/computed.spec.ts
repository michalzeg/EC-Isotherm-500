import { describe, expect, it } from 'vitest';
import type { TemperatureField } from '../../../domain/temperature-field';
import * as derive from '../computed';
import { DEFAULT_DRAWING, DEFAULT_SETTINGS } from '../defaults';

const square = [
  { x: 0, y: 0 },
  { x: 100, y: 0 },
  { x: 100, y: 100 },
  { x: 0, y: 100 },
];

const field: TemperatureField = {
  bounds: { minX: 0, minY: 0, columns: 2, rows: 2 },
  meshSize: 50,
  values: new Float32Array([600, 200, 600, 200]),
};

describe('computed: mode and status', () => {
  it('isRunning is true only for the running status', () => {
    expect(derive.isRunning('running')).toBe(true);
    for (const status of ['idle', 'paused', 'completed', 'error'] as const) {
      expect(derive.isRunning(status)).toBe(false);
    }
  });

  it('viewedStep and viewedTemperatures prefer a history frame over the live result', () => {
    const frame = { step: 7, temperatures: new Float32Array([300]) };
    const live = new Float32Array([500]);

    expect(derive.viewedStep(frame, 42)).toBe(7);
    expect(derive.viewedStep(null, 42)).toBe(42);
    expect(derive.viewedTemperatures(frame, live)).toBe(frame.temperatures);
    expect(derive.viewedTemperatures(null, live)).toBe(live);
    expect(derive.viewedTemperatures(null, null)).toBeNull();
  });

  it('canvasMode is edit exactly while there is a draft', () => {
    expect(derive.canvasMode(null)).toBe('view');
    expect(derive.canvasMode(DEFAULT_DRAWING)).toBe('edit');
  });

  it('visibleDrawing prefers the draft over the saved drawing', () => {
    const draft = { ...DEFAULT_DRAWING, bars: [] };
    expect(derive.visibleDrawing(draft, DEFAULT_DRAWING)).toBe(draft);
    expect(derive.visibleDrawing(null, DEFAULT_DRAWING)).toBe(DEFAULT_DRAWING);
  });

  it('hasUnsavedChanges is true once the draft was replaced by an edit', () => {
    expect(derive.hasUnsavedChanges(null, DEFAULT_DRAWING)).toBe(false);
    expect(derive.hasUnsavedChanges(DEFAULT_DRAWING, DEFAULT_DRAWING)).toBe(false);
    expect(derive.hasUnsavedChanges({ ...DEFAULT_DRAWING }, DEFAULT_DRAWING)).toBe(true);
  });

  it('isEditing is true only in edit mode', () => {
    expect(derive.isEditing('edit')).toBe(true);
    expect(derive.isEditing('view')).toBe(false);
  });

  it('hasSection needs at least three vertices', () => {
    expect(derive.hasSection(square.slice(0, 2))).toBe(false);
    expect(derive.hasSection(square.slice(0, 3))).toBe(true);
    expect(derive.hasSection([])).toBe(false);
  });

  it('inputsLocked when running or editing', () => {
    expect(derive.inputsLocked(false, false)).toBe(false);
    expect(derive.inputsLocked(true, false)).toBe(true);
    expect(derive.inputsLocked(false, true)).toBe(true);
  });

  describe('canToggleRun', () => {
    it('allows pausing a running calculation, even in edit mode', () => {
      expect(derive.canToggleRun('running', true, true)).toBe(true);
    });

    it('allows starting or resuming in view mode with a section', () => {
      expect(derive.canToggleRun('idle', false, true)).toBe(true);
      expect(derive.canToggleRun('paused', false, true)).toBe(true);
    });

    it('blocks starting in edit mode, without a section, or after the run ended', () => {
      expect(derive.canToggleRun('idle', true, true)).toBe(false);
      expect(derive.canToggleRun('idle', false, false)).toBe(false);
      expect(derive.canToggleRun('completed', false, true)).toBe(false);
      expect(derive.canToggleRun('error', false, true)).toBe(false);
    });
  });
});

describe('computed: time', () => {
  it('timeStepping covers the duration exactly with seconds-long steps on a 5 mm mesh', () => {
    const { deltaT, totalSteps } = derive.timeStepping({ ...DEFAULT_SETTINGS, meshSizeMm: 5 });
    expect(deltaT * totalSteps).toBeCloseTo(DEFAULT_SETTINGS.durationMinutes * 60, 9);
    expect(deltaT).toBeGreaterThan(0.5);
  });

  it('timeStepping uses smaller steps for a finer mesh', () => {
    const coarse = derive.timeStepping({ ...DEFAULT_SETTINGS, meshSizeMm: 5 });
    const fine = derive.timeStepping({ ...DEFAULT_SETTINGS, meshSizeMm: 1 });
    expect(fine.deltaT).toBeLessThan(coarse.deltaT);
  });

  it('elapsedSeconds multiplies steps by the time step', () => {
    expect(derive.elapsedSeconds(0, 2.5)).toBe(0);
    expect(derive.elapsedSeconds(10, 2.5)).toBe(25);
  });

  it('progress is the done fraction', () => {
    expect(derive.progress(0, 200)).toBe(0);
    expect(derive.progress(50, 200)).toBe(0.25);
    expect(derive.progress(200, 200)).toBe(1);
  });

  it('gasTemperature follows the selected fire curve', () => {
    expect(derive.gasTemperature('standard', 0)).toBeCloseTo(20, 6);
    expect(derive.gasTemperature('standard', 30 * 60)).toBeCloseTo(841.8, 1);
    expect(derive.gasTemperature('hydrocarbon', 30 * 60)).toBeGreaterThan(derive.gasTemperature('standard', 30 * 60));
  });
});

describe('computed: geometry', () => {
  it('gridOutline converts millimetres to grid units, rounding to the nearest cell', () => {
    expect(derive.gridOutline(square, 5)).toEqual([
      { x: 0, y: 0 },
      { x: 20, y: 0 },
      { x: 20, y: 20 },
      { x: 0, y: 20 },
    ]);
    expect(derive.gridOutline([{ x: 107, y: 12 }], 10)).toEqual([{ x: 11, y: 1 }]);
  });

  it('gridBounds encloses the outline in whole cells', () => {
    expect(derive.gridBounds(derive.gridOutline(square, 5))).toEqual({
      minX: 0,
      minY: 0,
      columns: 20,
      rows: 20,
    });
  });

  it('solverConfiguration collects everything the worker needs', () => {
    const outline = derive.gridOutline(square, 5);
    const edges = [true, false, false, false];
    expect(derive.solverConfiguration(DEFAULT_SETTINGS, 2, outline, edges)).toEqual({
      meshSize: DEFAULT_SETTINGS.meshSizeMm,
      deltaT: 2,
      outline,
      fireExposedEdges: edges,
      fireCurve: DEFAULT_SETTINGS.fireCurve,
      concrete: {
        conductivityLimit: DEFAULT_SETTINGS.conductivityLimit,
        moistureContent: DEFAULT_SETTINGS.moistureContent,
      },
    });
  });
});

describe('computed: results', () => {
  const bounds = field.bounds;

  it('temperatureField is null without results', () => {
    expect(derive.temperatureField(null, bounds, 50)).toBeNull();
  });

  it('temperatureField rejects results computed for a different grid', () => {
    expect(derive.temperatureField(new Float32Array(3), bounds, 50)).toBeNull();
  });

  it('temperatureField pairs matching results with their grid', () => {
    expect(derive.temperatureField(field.values, bounds, 50)).toEqual(field);
  });

  it('isotherm is null without a field', () => {
    expect(derive.isotherm(null)).toBeNull();
  });

  it('isotherm keeps only concrete at or below 500 °C', () => {
    const result = derive.isotherm(field)!;
    expect(result.sectionArea).toBe(100 * 100);
    expect(result.effectiveArea).toBe(50 * 100);
    expect(result.maximumTemperature).toBe(600);
  });

  it('barResults has no temperatures without a field', () => {
    const bar = { id: 1, x: 25, y: 25, diameter: 16 };
    expect(derive.barResults([bar], null)).toEqual([{ bar, temperature: null, strengthReduction: null }]);
  });

  it('barResults interpolates the temperature and applies k_s(θ)', () => {
    const cold = { id: 1, x: 75, y: 50, diameter: 16 };
    const hot = { id: 2, x: 25, y: 50, diameter: 16 };
    const [coldResult, hotResult] = derive.barResults([cold, hot], field);
    expect(coldResult!.temperature).toBeCloseTo(200, 6);
    expect(coldResult!.strengthReduction).toBe(1);
    expect(hotResult!.temperature).toBeCloseTo(600, 6);
    expect(hotResult!.strengthReduction).toBeCloseTo(0.47, 6);
  });
});
