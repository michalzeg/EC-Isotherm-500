import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CalculationService } from '../calculation.service';
import type { CalculatorRequest, HeatSolverConfiguration, StartCalculationMessage } from '../calculator.messages';
import { CalculationStorage, type CalculationSnapshot } from '../storage';

class FakeWorker {
  static instances: FakeWorker[] = [];
  readonly messages: CalculatorRequest[] = [];
  terminated = false;
  private errorListener: ((event: ErrorEvent) => void) | undefined;

  constructor() {
    FakeWorker.instances.push(this);
  }

  postMessage(message: CalculatorRequest): void {
    this.messages.push(message);
  }

  terminate(): void {
    this.terminated = true;
  }

  addEventListener(type: string, listener: (event: ErrorEvent) => void): void {
    if (type === 'error') {
      this.errorListener = listener;
    }
  }

  raiseError(message: string): void {
    this.errorListener?.({ message, preventDefault: () => undefined } as ErrorEvent);
  }
}

const configuration: HeatSolverConfiguration = {
  meshSize: 5,
  deltaT: 2,
  outline: [
    { x: 0, y: 0 },
    { x: 2, y: 0 },
    { x: 2, y: 2 },
  ],
  fireExposedEdges: [true, false, false],
  fireCurve: 'standard',
  concrete: { conductivityLimit: 'lower', moistureContent: 1.5 },
};

const POLL_MS = 500;

describe('CalculationService', () => {
  let service: CalculationService;
  let stored: CalculationSnapshot | null;
  let storedSteps: readonly number[];
  let load: ReturnType<typeof vi.spyOn>;
  let clear: ReturnType<typeof vi.spyOn>;

  const worker = (): FakeWorker => FakeWorker.instances.at(-1)!;
  const startToken = (): string =>
    (
      worker()
        .messages.filter((m) => m.type === 'start')
        .at(-1) as StartCalculationMessage
    ).token;
  const snapshot = (overrides: Partial<CalculationSnapshot>): CalculationSnapshot => ({
    token: startToken(),
    state: 'progress',
    currentStep: 10,
    temperatures: new Float32Array([20, 30]),
    ...overrides,
  });

  beforeEach(() => {
    vi.useFakeTimers();
    FakeWorker.instances = [];
    vi.stubGlobal('Worker', FakeWorker);
    stored = null;
    storedSteps = [];
    vi.spyOn(CalculationStorage.prototype, 'frameSteps').mockImplementation(async () => storedSteps);
    load = vi.spyOn(CalculationStorage.prototype, 'load').mockImplementation(async () => stored);
    clear = vi.spyOn(CalculationStorage.prototype, 'clear').mockResolvedValue();
    TestBed.configureTestingModule({});
    service = TestBed.inject(CalculationService);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('clears old results from storage when created', () => {
    expect(clear).toHaveBeenCalledOnce();
    expect(service.status()).toBe('idle');
  });

  it('starts the worker with the configuration and a fresh token', () => {
    service.start(configuration, 100);

    expect(service.status()).toBe('running');
    expect(worker().messages).toEqual([{ type: 'start', token: expect.any(String), totalSteps: 100, configuration }]);
  });

  it('ignores start while already running', () => {
    service.start(configuration, 100);
    service.start(configuration, 100);

    expect(worker().messages).toHaveLength(1);
  });

  it('pauses only a running calculation', () => {
    service.pause();
    expect(FakeWorker.instances).toHaveLength(0);

    service.start(configuration, 100);
    service.pause();

    expect(service.status()).toBe('paused');
    expect(worker().messages.at(-1)).toEqual({ type: 'stop' });
  });

  it('applies progress snapshots of the current segment while polling', async () => {
    service.start(configuration, 100);
    stored = snapshot({ currentStep: 42 });

    await vi.advanceTimersByTimeAsync(POLL_MS);

    expect(service.currentStep()).toBe(42);
    expect(service.temperatures()).toEqual(new Float32Array([20, 30]));
    expect(service.status()).toBe('running');
  });

  it('lists the saved history steps along with the snapshot', async () => {
    service.start(configuration, 100);
    stored = snapshot({ currentStep: 42 });
    storedSteps = [10, 25, 42];

    await vi.advanceTimersByTimeAsync(POLL_MS);

    expect(service.historySteps()).toEqual([10, 25, 42]);
  });

  it('ignores the history while the snapshot belongs to another segment', async () => {
    service.start(configuration, 100);
    stored = snapshot({ token: 'stale' });
    storedSteps = [10];

    await vi.advanceTimersByTimeAsync(POLL_MS);

    expect(service.historySteps()).toEqual([]);
  });

  it('forgets the history on reset', async () => {
    service.start(configuration, 100);
    stored = snapshot({});
    storedSteps = [10];
    await vi.advanceTimersByTimeAsync(POLL_MS);

    service.reset();

    expect(service.historySteps()).toEqual([]);
  });

  it('loads history frames from storage', async () => {
    const frame = { step: 10, temperatures: new Float32Array([20, 30]) };
    const loadFrame = vi.spyOn(CalculationStorage.prototype, 'loadFrame').mockResolvedValue(frame);

    expect(await service.loadFrame(10)).toBe(frame);
    expect(loadFrame).toHaveBeenCalledWith(10);
  });

  it('ignores snapshots written by another segment', async () => {
    service.start(configuration, 100);
    stored = snapshot({ token: 'stale', currentStep: 99 });

    await vi.advanceTimersByTimeAsync(POLL_MS);

    expect(service.currentStep()).toBe(0);
  });

  it('keeps the previous temperatures when a snapshot has none', async () => {
    service.start(configuration, 100);
    stored = snapshot({});
    await vi.advanceTimersByTimeAsync(POLL_MS);
    stored = snapshot({ temperatures: null, currentStep: 11 });
    await vi.advanceTimersByTimeAsync(POLL_MS);

    expect(service.currentStep()).toBe(11);
    expect(service.temperatures()).toEqual(new Float32Array([20, 30]));
  });

  it('completes and stops polling on a completed snapshot', async () => {
    service.start(configuration, 100);
    stored = snapshot({ state: 'completed', currentStep: 100 });
    await vi.advanceTimersByTimeAsync(POLL_MS);
    const reads = load.mock.calls.length;

    await vi.advanceTimersByTimeAsync(POLL_MS * 4);

    expect(service.status()).toBe('completed');
    expect(load.mock.calls.length).toBe(reads);
    service.start(configuration, 100);
    expect(worker().messages.filter((m) => m.type === 'start')).toHaveLength(1);
  });

  it('stops polling on the stopped snapshot after a pause', async () => {
    service.start(configuration, 100);
    service.pause();
    stored = snapshot({ state: 'stopped', currentStep: 30 });
    await vi.advanceTimersByTimeAsync(POLL_MS);
    const reads = load.mock.calls.length;

    await vi.advanceTimersByTimeAsync(POLL_MS * 4);

    expect(service.status()).toBe('paused');
    expect(service.currentStep()).toBe(30);
    expect(load.mock.calls.length).toBe(reads);
  });

  it('uses a new token when resuming, so a late stopped snapshot cannot pause the new segment', async () => {
    service.start(configuration, 100);
    const firstToken = startToken();
    service.pause();
    service.start(configuration, 100);
    stored = snapshot({ token: firstToken, state: 'stopped' });

    await vi.advanceTimersByTimeAsync(POLL_MS);

    expect(startToken()).not.toBe(firstToken);
    expect(service.status()).toBe('running');
  });

  it('fails with the worker message on an error snapshot', async () => {
    service.start(configuration, 100);
    stored = snapshot({ state: 'error', errorMessage: 'boom' });

    await vi.advanceTimersByTimeAsync(POLL_MS);

    expect(service.status()).toBe('error');
    expect(service.errorMessage()).toBe('boom');
    expect(worker().terminated).toBe(true);
  });

  it('uses a default message for an error snapshot without one', async () => {
    service.start(configuration, 100);
    stored = snapshot({ state: 'error' });

    await vi.advanceTimersByTimeAsync(POLL_MS);

    expect(service.errorMessage()).toBe('The calculation failed.');
  });

  it('fails when the worker itself crashes', () => {
    service.start(configuration, 100);
    worker().raiseError('');

    expect(service.status()).toBe('error');
    expect(service.errorMessage()).toBe('The calculator stopped unexpectedly.');
    expect(worker().terminated).toBe(true);
  });

  it('reset discards the worker and results, and ignores reads still in flight', async () => {
    service.start(configuration, 100);
    stored = snapshot({ currentStep: 50 });
    await vi.advanceTimersByTimeAsync(POLL_MS);
    const running = worker();
    let resolveLoad: (value: CalculationSnapshot | null) => void = () => undefined;
    load.mockImplementationOnce(() => new Promise((resolve) => (resolveLoad = resolve)));
    await vi.advanceTimersByTimeAsync(POLL_MS);

    service.reset();
    resolveLoad(snapshot({ currentStep: 77 }));
    await vi.advanceTimersByTimeAsync(0);

    expect(running.terminated).toBe(true);
    expect(service.status()).toBe('idle');
    expect(service.currentStep()).toBe(0);
    expect(service.temperatures()).toBeNull();
    expect(clear).toHaveBeenCalledTimes(2);
  });

  it('creates a new worker for the next start after a reset', () => {
    service.start(configuration, 100);
    service.reset();
    service.start(configuration, 100);

    expect(FakeWorker.instances).toHaveLength(2);
  });
});
