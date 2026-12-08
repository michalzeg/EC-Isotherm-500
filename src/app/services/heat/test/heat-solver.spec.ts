import { describe, expect, it } from 'vitest';
import { DEFAULT_CONCRETE_SETTINGS } from '../../../domain/concrete-thermal-properties';
import type { HeatSolverConfiguration } from '../../calculator.messages';
import { HeatSolver } from '../heat-solver';
import { createTimeStepping, maximumStableTimeStep } from '../heat-solver-utils';

const MESH = 5;

function slab(depthMm: number, durationSeconds: number, exposed = true): HeatSolverConfiguration {
  const stepping = createTimeStepping(durationSeconds, MESH, 'standard', DEFAULT_CONCRETE_SETTINGS);
  return {
    meshSize: MESH,
    deltaT: stepping.deltaT,
    outline: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: depthMm / MESH },
      { x: 0, y: depthMm / MESH },
    ],
    fireExposedEdges: [exposed, false, false, false],
    fireCurve: 'standard',
    concrete: DEFAULT_CONCRETE_SETTINGS,
  };
}

async function runToEnd(configuration: HeatSolverConfiguration, totalSteps: number): Promise<Float32Array> {
  const solver = new HeatSolver(configuration);
  let result: Float32Array = new Float32Array(0);
  await solver.run(totalSteps, (progress) => {
    result = progress.temperatures;
  });
  return result;
}

describe('HeatSolver', () => {
  it('uses a time step of seconds, not milliseconds, for a 5 mm mesh', () => {
    const deltaT = maximumStableTimeStep(5, 'standard', DEFAULT_CONCRETE_SETTINGS);
    expect(deltaT).toBeGreaterThan(0.5);
    expect(deltaT).toBeLessThan(10);
  });

  it('ends the last step exactly at the requested duration', () => {
    const { deltaT, totalSteps } = createTimeStepping(3600, 5, 'standard', DEFAULT_CONCRETE_SETTINGS);
    expect(deltaT * totalSteps).toBeCloseTo(3600, 9);
  });

  it('keeps an unexposed section at ambient temperature', async () => {
    const stepping = createTimeStepping(600, MESH, 'standard', DEFAULT_CONCRETE_SETTINGS);
    const values = await runToEnd(slab(100, 600, false), stepping.totalSteps);
    for (const value of values) {
      expect(value).toBeCloseTo(20, 6);
    }
  });

  it('produces a monotonic profile close to EN 1992-1-2 Annex A for a slab at R60', async () => {
    const stepping = createTimeStepping(3600, MESH, 'standard', DEFAULT_CONCRETE_SETTINGS);
    const values = await runToEnd(slab(200, 3600), stepping.totalSteps);
    const above = values.findIndex((value) => value < 500);
    const depthOf500 = (above - 0.5 + (values[above - 1]! - 500) / (values[above - 1]! - values[above]!)) * MESH;
    expect(depthOf500).toBeGreaterThan(15);
    expect(depthOf500).toBeLessThan(25);
    for (let index = 1; index < values.length; index += 1) {
      expect(values[index]!).toBeLessThanOrEqual(values[index - 1]! + 1e-3);
    }
  });

  it('reports a stopped state when interrupted', async () => {
    const solver = new HeatSolver(slab(100, 600));
    const states: string[] = [];
    await solver.run(
      1000,
      (progress) => void states.push(progress.state),
      () => solver.currentStep >= 3,
    );
    expect(states).toEqual(['stopped']);
    expect(solver.currentStep).toBe(3);
  });

  it('rejects a non-positive or missing time step and mesh size', () => {
    for (const invalid of [0, -1, Number.NaN]) {
      expect(() => new HeatSolver({ ...slab(100, 600), deltaT: invalid })).toThrow('Mesh size and time step must be positive.');
      expect(() => new HeatSolver({ ...slab(100, 600), meshSize: invalid })).toThrow('Mesh size and time step must be positive.');
    }
  });

  it('rejects outlines with fewer than three points', () => {
    expect(
      () =>
        new HeatSolver({
          ...slab(100, 600),
          outline: [
            { x: 0, y: 0 },
            { x: 1, y: 0 },
          ],
        }),
    ).toThrow('A section requires at least three outline points.');
  });
});

function cell(values: Float32Array, columns: number, column: number, row: number): number {
  return values[row * columns + column]!;
}

function square(size: number, exposedEdges: readonly boolean[]): HeatSolverConfiguration {
  return {
    ...slab(size * MESH, 600),
    outline: [
      { x: 0, y: 0 },
      { x: size, y: 0 },
      { x: size, y: size },
      { x: 0, y: size },
    ],
    fireExposedEdges: exposedEdges,
  };
}

describe('HeatSolver in two dimensions', () => {
  const SIZE = 6;
  const steps = createTimeStepping(600, MESH, 'standard', DEFAULT_CONCRETE_SETTINGS).totalSteps;

  it.each([
    { edge: 0, side: 'bottom', hot: [2, 0], cold: [2, SIZE - 1] },
    { edge: 1, side: 'right', hot: [SIZE - 1, 2], cold: [0, 2] },
    { edge: 2, side: 'top', hot: [2, SIZE - 1], cold: [2, 0] },
    { edge: 3, side: 'left', hot: [0, 2], cold: [SIZE - 1, 2] },
  ])('heats the $side side when only that edge is exposed', async ({ edge, hot, cold }) => {
    const edges = [false, false, false, false];
    edges[edge] = true;
    const values = await runToEnd(square(SIZE, edges), steps);

    expect(cell(values, SIZE, hot[0]!, hot[1]!)).toBeGreaterThan(cell(values, SIZE, cold[0]!, cold[1]!) + 100);
  });

  it('heats a section exposed on all sides symmetrically, hottest at the corners', async () => {
    const values = await runToEnd(square(SIZE, [true, true, true, true]), steps);
    const corner = cell(values, SIZE, 0, 0);

    expect(cell(values, SIZE, SIZE - 1, SIZE - 1)).toBeCloseTo(corner, 3);
    expect(cell(values, SIZE, 0, 2)).toBeCloseTo(cell(values, SIZE, SIZE - 1, 2), 3);
    expect(corner).toBeGreaterThan(cell(values, SIZE, 2, 0));
    expect(cell(values, SIZE, 2, 2)).toBeLessThan(cell(values, SIZE, 2, 0));
  });

  it('does not expose the side face of a corner cell when only the bottom is exposed', async () => {
    const values = await runToEnd(square(SIZE, [true, false, false, false]), steps);

    for (let column = 1; column < SIZE; column += 1) {
      expect(cell(values, SIZE, column, 0)).toBeCloseTo(cell(values, SIZE, 0, 0), 3);
    }
  });

  it('handles concave sections: empty cells are NaN and inner edges can be exposed', async () => {
    const configuration: HeatSolverConfiguration = {
      ...slab(20, 600),
      outline: [
        { x: 0, y: 0 },
        { x: 4, y: 0 },
        { x: 4, y: 2 },
        { x: 2, y: 2 },
        { x: 2, y: 4 },
        { x: 0, y: 4 },
      ],
      fireExposedEdges: [false, false, true, true, false, false],
    };
    const values = await runToEnd(configuration, steps);

    expect(cell(values, 4, 3, 3)).toBeNaN();
    expect(cell(values, 4, 2, 2)).toBeNaN();
    expect(cell(values, 4, 3, 1)).toBeGreaterThan(cell(values, 4, 0, 0) + 100);
    expect(cell(values, 4, 1, 3)).toBeGreaterThan(cell(values, 4, 0, 0) + 100);
  });
});

describe('HeatSolver.run', () => {
  it('reports progress periodically and completes', async () => {
    const solver = new HeatSolver(slab(50, 60));
    const states: string[] = [];

    await solver.run(5, (progress) => void states.push(progress.state), undefined, { reportInterval: 0 });

    expect(states).toEqual(['progress', 'progress', 'progress', 'progress', 'progress', 'completed']);
    expect(solver.currentStep).toBe(5);
  });

  it('yields to the event loop between reports, so a stop request can arrive', async () => {
    const solver = new HeatSolver(slab(50, 60));
    let stopRequested = false;
    setTimeout(() => (stopRequested = true), 0);

    const states: string[] = [];
    await solver.run(
      Number.MAX_SAFE_INTEGER,
      (progress) => void states.push(progress.state),
      () => stopRequested,
      {
        reportInterval: Number.MAX_SAFE_INTEGER,
        yieldInterval: 0,
      },
    );

    expect(states).toEqual(['stopped']);
    expect(solver.currentStep).toBeGreaterThan(0);
  });

  it('resumes from the step where it stopped', async () => {
    const solver = new HeatSolver(slab(50, 60));
    await solver.run(
      10,
      () => undefined,
      () => solver.currentStep >= 4,
    );
    expect(solver.currentStep).toBe(4);

    await solver.run(10, () => undefined);

    expect(solver.currentStep).toBe(10);
  });

  it('snapshot is a copy that later steps do not change', async () => {
    const solver = new HeatSolver(slab(50, 600));
    await solver.run(1, () => undefined);
    const first = solver.snapshot();

    await solver.run(50, () => undefined);

    expect(solver.snapshot()[0]).toBeGreaterThan(first[0]!);
  });
});
