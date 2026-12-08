import { DestroyRef, inject, Service, signal } from '@angular/core';
import { v4 as createToken } from 'uuid';
import type { CalculatorRequest, HeatSolverConfiguration } from './calculator.messages';
import { CalculationStorage, type CalculationSnapshot, type HistoryFrame } from './storage';

export type CalculationStatus = 'idle' | 'running' | 'paused' | 'completed' | 'error';

const POLLING_INTERVAL_MS = 500;

@Service()
export class CalculationService {
  private readonly storage = new CalculationStorage();
  private worker: Worker | undefined;
  private token: string | null = null;
  private pollingId: ReturnType<typeof setInterval> | undefined;

  private readonly statusSignal = signal<CalculationStatus>('idle');
  private readonly currentStepSignal = signal(0);
  private readonly temperaturesSignal = signal<Float32Array | null>(null);
  private readonly errorMessageSignal = signal<string | null>(null);
  private readonly historyStepsSignal = signal<readonly number[]>([]);

  readonly status = this.statusSignal.asReadonly();
  readonly currentStep = this.currentStepSignal.asReadonly();
  readonly temperatures = this.temperaturesSignal.asReadonly();
  readonly errorMessage = this.errorMessageSignal.asReadonly();
  readonly historySteps = this.historyStepsSignal.asReadonly();

  constructor() {
    void this.storage.clear();
    inject(DestroyRef).onDestroy(() => this.disposeWorker());
  }

  start(configuration: HeatSolverConfiguration, totalSteps: number): void {
    const status = this.statusSignal();
    if (status === 'running' || status === 'completed' || status === 'error') {
      return;
    }
    this.token = createToken();
    this.errorMessageSignal.set(null);
    this.statusSignal.set('running');
    this.post({ type: 'start', token: this.token, totalSteps, configuration });
    this.startPolling();
  }

  pause(): void {
    if (this.statusSignal() !== 'running') {
      return;
    }
    this.statusSignal.set('paused');
    this.post({ type: 'stop' });
  }

  reset(): void {
    this.disposeWorker();
    this.token = null;
    this.stopPolling();
    this.statusSignal.set('idle');
    this.currentStepSignal.set(0);
    this.temperaturesSignal.set(null);
    this.errorMessageSignal.set(null);
    this.historyStepsSignal.set([]);
    void this.storage.clear();
  }

  loadFrame(step: number): Promise<HistoryFrame | null> {
    return this.storage.loadFrame(step);
  }

  private post(message: CalculatorRequest): void {
    this.worker ??= this.createWorker();
    this.worker.postMessage(message);
  }

  private createWorker(): Worker {
    const worker = new Worker(new URL('../calculator.worker', import.meta.url), {
      type: 'module',
    });
    worker.addEventListener('error', (event) => {
      event.preventDefault();
      this.fail(event.message || 'The calculator stopped unexpectedly.');
    });
    return worker;
  }

  private disposeWorker(): void {
    this.worker?.terminate();
    this.worker = undefined;
  }

  private fail(message: string): void {
    this.disposeWorker();
    this.stopPolling();
    this.errorMessageSignal.set(message);
    this.statusSignal.set('error');
  }

  private startPolling(): void {
    this.stopPolling();
    this.pollingId = setInterval(() => void this.poll(), POLLING_INTERVAL_MS);
  }

  private stopPolling(): void {
    if (this.pollingId !== undefined) {
      clearInterval(this.pollingId);
      this.pollingId = undefined;
    }
  }

  private async poll(): Promise<void> {
    const token = this.token;
    const [snapshot, steps] = await Promise.all([this.storage.load(), this.storage.frameSteps()]);
    if (!snapshot || token === null || snapshot.token !== token || this.token !== token) {
      return;
    }
    this.historyStepsSignal.set(steps);
    this.apply(snapshot);
  }

  private apply(snapshot: CalculationSnapshot): void {
    this.currentStepSignal.set(snapshot.currentStep);
    if (snapshot.temperatures) {
      this.temperaturesSignal.set(snapshot.temperatures);
    }
    switch (snapshot.state) {
      case 'progress':
        return;
      case 'stopped':
        this.stopPolling();
        return;
      case 'completed':
        this.stopPolling();
        this.statusSignal.set('completed');
        return;
      case 'error':
        this.fail(snapshot.errorMessage ?? 'The calculation failed.');
        return;
    }
  }
}
