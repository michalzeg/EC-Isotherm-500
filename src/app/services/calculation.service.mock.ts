import { signal } from '@angular/core';
import type { CalculationStatus } from './calculation.service';
import type { HistoryFrame } from './storage';

export class CalculationServiceMock {
  readonly status = signal<CalculationStatus>('idle');
  readonly currentStep = signal(0);
  readonly temperatures = signal<Float32Array | null>(null);
  readonly errorMessage = signal<string | null>(null);
  readonly historySteps = signal<readonly number[]>([]);
  readonly frames = new Map<number, HistoryFrame>();

  start(): void {
    this.status.set('running');
  }

  pause(): void {
    this.status.set('paused');
  }

  reset(): void {
    this.status.set('idle');
    this.currentStep.set(0);
    this.temperatures.set(null);
    this.errorMessage.set(null);
    this.historySteps.set([]);
  }

  async loadFrame(step: number): Promise<HistoryFrame | null> {
    return this.frames.get(step) ?? null;
  }
}
