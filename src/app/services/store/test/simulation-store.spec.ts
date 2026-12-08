import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CalculationService } from '../../calculation.service';
import { CalculationServiceMock } from '../../calculation.service.mock';
import { CalculationHistory } from '../../history/calculation-history';
import { SimulationStore } from '../simulation-store';

describe('SimulationStore', () => {
  let store: SimulationStore;
  let calculation: CalculationServiceMock;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: CalculationService, useClass: CalculationServiceMock }],
    });
    store = TestBed.inject(SimulationStore);
    calculation = TestBed.inject(CalculationService) as unknown as CalculationServiceMock;
    vi.spyOn(calculation, 'start');
    vi.spyOn(calculation, 'pause');
    vi.spyOn(calculation, 'reset');
    TestBed.tick();
  });

  it('locks inputs and start in edit mode', () => {
    store.beginEdit();

    expect(store.inputsLocked()).toBe(true);
    expect(store.canToggleRun()).toBe(false);
    expect(store.updateSettings({ meshSizeMm: 10 })).toBe(false);
    expect(store.settings().meshSizeMm).toBe(1);
  });

  it('refuses edit mode and input changes while running', () => {
    store.toggleRun();

    expect(vi.mocked(calculation.start)).toHaveBeenCalledOnce();
    expect(store.beginEdit()).toBe(false);
    expect(store.updateSettings({ durationMinutes: 30 })).toBe(false);
  });

  it('resets the calculation when the configuration changes', () => {
    vi.mocked(calculation.reset).mockClear();
    store.updateSettings({ fireCurve: 'hydrocarbon' });
    TestBed.tick();

    expect(vi.mocked(calculation.reset)).toHaveBeenCalled();
  });

  it('only edits the drawing in edit mode', () => {
    expect(store.setFireExposure(2, true)).toBe(false);

    store.beginEdit();

    expect(store.setFireExposure(2, true)).toBe(true);
    expect(store.fireExposedEdges()[2]).toBe(true);
  });

  it('places bars only inside the section and without overlap', () => {
    store.beginEdit();

    expect(store.addBar({ x: -10, y: 50 }, 20)).toEqual({ type: 'outside' });
    expect(store.addBar({ x: 60, y: 50 }, 20)).toEqual({ type: 'overlap', bar: { id: 1, x: 50, y: 50, diameter: 20 } });
    expect(store.addBar({ x: 150, y: 300 }, 20)).toMatchObject({ type: 'placed', bar: { x: 150, y: 300, diameter: 20 } });
  });

  it('drops bars outside a newly applied section', () => {
    store.beginEdit();
    store.applySection([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ]);

    expect(store.bars().map((bar) => bar.x)).toEqual([50]);
    expect(store.fireExposedEdges()).toEqual([false, false, false, false]);
  });

  it('starts with the configuration and step count, and pauses on the next toggle', () => {
    store.toggleRun();
    expect(vi.mocked(calculation.start)).toHaveBeenCalledWith(store.configuration(), store.timeStepping().totalSteps);

    store.toggleRun();
    expect(vi.mocked(calculation.pause)).toHaveBeenCalledOnce();
    expect(store.status()).toBe('paused');
  });

  it('does not start without a section', () => {
    store.beginEdit();
    store.clearDrawing();
    store.saveEdit();

    store.toggleRun();

    expect(vi.mocked(calculation.start)).not.toHaveBeenCalled();
  });

  it('delegates reset to the calculation', () => {
    vi.mocked(calculation.reset).mockClear();
    store.reset();

    expect(vi.mocked(calculation.reset)).toHaveBeenCalledOnce();
  });

  it('accepts input changes when unlocked', () => {
    expect(store.updateSettings({ meshSizeMm: 10, durationMinutes: 90 })).toBe(true);
    expect(store.settings()).toMatchObject({ meshSizeMm: 10, durationMinutes: 90 });
  });

  it('starts in view mode and enters edit mode only once', () => {
    expect(store.mode()).toBe('view');
    expect(store.saveEdit()).toBe(false);
    expect(store.cancelEdit()).toBe(false);

    expect(store.beginEdit()).toBe(true);
    store.clearDrawing();
    expect(store.beginEdit()).toBe(true);

    expect(store.mode()).toBe('edit');
    expect(store.hasSection()).toBe(false);
  });

  it('cancel discards every change of the draft at once', () => {
    const saved = store.drawing();
    store.beginEdit();
    store.setFireExposure(2, true);
    store.addBar({ x: 150, y: 300 }, 16);
    store.applySection([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
    ]);
    expect(store.hasUnsavedChanges()).toBe(true);

    expect(store.cancelEdit()).toBe(true);

    expect(store.mode()).toBe('view');
    expect(store.drawing()).toBe(saved);
    expect(store.hasUnsavedChanges()).toBe(false);
  });

  it('save commits every change of the draft at once', () => {
    store.beginEdit();
    store.setFireExposure(2, true);
    const placement = store.addBar({ x: 150, y: 300 }, 16);
    const bar = placement.type === 'placed' ? placement.bar : null;

    expect(store.saveEdit()).toBe(true);

    expect(store.mode()).toBe('view');
    expect(store.fireExposedEdges()).toEqual([true, true, true, true]);
    expect(store.bars()).toContainEqual(bar);
    expect(store.hasUnsavedChanges()).toBe(false);
  });

  it('keeps the calculation on the saved drawing while editing', () => {
    const configuration = store.configuration();
    store.beginEdit();
    store.clearDrawing();

    expect(store.configuration()).toBe(configuration);
    expect(store.barResults()).toHaveLength(3);
  });

  it('keeps the results when the edit is cancelled', () => {
    vi.mocked(calculation.reset).mockClear();
    store.beginEdit();
    store.clearDrawing();
    TestBed.tick();
    store.cancelEdit();
    TestBed.tick();

    expect(vi.mocked(calculation.reset)).not.toHaveBeenCalled();
  });

  it('discards the results when a changed section or fire exposure is saved', () => {
    vi.mocked(calculation.reset).mockClear();
    store.beginEdit();
    store.setFireExposure(2, true);
    store.saveEdit();
    TestBed.tick();

    expect(vi.mocked(calculation.reset)).toHaveBeenCalled();
  });

  it('keeps the results when only the bars change', () => {
    vi.mocked(calculation.reset).mockClear();
    store.beginEdit();
    store.addBar({ x: 150, y: 300 }, 16);
    store.saveEdit();
    TestBed.tick();

    expect(vi.mocked(calculation.reset)).not.toHaveBeenCalled();
    expect(store.barResults()).toHaveLength(4);
  });

  it('allows leaving edit mode while running', () => {
    store.beginEdit();
    calculation.status.set('running');

    expect(store.cancelEdit()).toBe(true);
    expect(store.mode()).toBe('view');
  });

  it('ignores sections with fewer than three points or outside edit mode', () => {
    const triangle = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 0, y: 100 },
    ];
    store.applySection(triangle);
    expect(store.section()).toHaveLength(4);

    store.beginEdit();
    store.applySection(triangle.slice(0, 2));
    expect(store.section()).toHaveLength(4);

    store.applySection(triangle);
    expect(store.section()).toEqual(triangle);
  });

  it('clears the section, fire exposure and bars only in edit mode', () => {
    store.clearDrawing();
    expect(store.hasSection()).toBe(true);

    store.beginEdit();
    store.clearDrawing();

    expect(store.section()).toEqual([]);
    expect(store.fireExposedEdges()).toEqual([]);
    expect(store.bars()).toEqual([]);
    expect(store.hasSection()).toBe(false);
  });

  it('rejects fire exposure changes for unknown edges or unchanged values', () => {
    store.beginEdit();

    expect(store.setFireExposure(-1, true)).toBe(false);
    expect(store.setFireExposure(4, true)).toBe(false);
    expect(store.setFireExposure(0, true)).toBe(false);
    expect(store.setFireExposure(0, false)).toBe(true);
    expect(store.fireExposedEdges()[0]).toBe(false);
  });

  it('adds bars only in edit mode, with unique ids', () => {
    expect(store.addBar({ x: 150, y: 300 }, 16)).toEqual({ type: 'not-editing' });

    store.beginEdit();
    const first = store.addBar({ x: 150, y: 300 }, 16);
    const second = store.addBar({ x: 150, y: 400 }, 16);

    expect(first.type === 'placed' && second.type === 'placed' && first.bar.id !== second.bar.id).toBe(true);
    expect(store.bars()).toHaveLength(5);
  });

  it('removes bars only in edit mode', () => {
    const id = store.bars()[0]!.id;
    store.removeBar(id);
    expect(store.bars()).toHaveLength(3);

    store.beginEdit();
    store.removeBar(id);

    expect(store.bars().map((bar) => bar.id)).not.toContain(id);
    expect(store.bars()).toHaveLength(2);
  });

  it('exposes the gas temperature and progress of the current step', () => {
    const { deltaT, totalSteps } = store.timeStepping();
    calculation.currentStep.set(totalSteps / 2);

    expect(store.elapsedSeconds()).toBeCloseTo((totalSteps / 2) * deltaT, 9);
    expect(store.progress()).toBe(0.5);
    expect(store.gasTemperature()).toBeGreaterThan(20);
  });

  it('shows the selected history frame, while the progress stays live', async () => {
    const history = TestBed.inject(CalculationHistory);
    const { columns, rows } = store.gridBounds();
    const { deltaT, totalSteps } = store.timeStepping();
    calculation.currentStep.set(totalSteps / 2);
    calculation.temperatures.set(new Float32Array(columns * rows).fill(600));
    calculation.frames.set(10, { step: 10, temperatures: new Float32Array(columns * rows).fill(100) });
    calculation.historySteps.set([10, totalSteps / 2]);

    history.select(0);
    TestBed.tick();
    await Promise.resolve();
    await Promise.resolve();

    expect(store.viewedStep()).toBe(10);
    expect(store.elapsedSeconds()).toBeCloseTo(10 * deltaT, 9);
    expect(store.barResults()[0]!.temperature).toBeCloseTo(100, 6);
    expect(store.progress()).toBe(0.5);

    history.live();
    TestBed.tick();
    await Promise.resolve();

    expect(store.viewedStep()).toBe(totalSteps / 2);
    expect(store.barResults()[0]!.temperature).toBeCloseTo(600, 6);
  });

  it('has no results while the field does not match the grid', () => {
    calculation.temperatures.set(new Float32Array(3));

    expect(store.temperatureField()).toBeNull();
    expect(store.isotherm()).toBeNull();
    expect(store.barResults().every((result) => result.temperature === null)).toBe(true);
  });

  it('derives bar temperatures and the effective area from the field', () => {
    const { columns, rows } = store.gridBounds();
    const values = new Float32Array(columns * rows).fill(300);
    values.fill(700, 0, columns * (20 / store.settings().meshSizeMm));
    calculation.temperatures.set(values);

    const isotherm = store.isotherm()!;
    expect(isotherm.sectionArea).toBe(300 * 600);
    expect(isotherm.effectiveArea).toBe(300 * 580);
    expect(store.barResults()[0]!.temperature).toBeCloseTo(300, 6);
    expect(store.barResults()[0]!.strengthReduction).toBe(1);
  });
});
