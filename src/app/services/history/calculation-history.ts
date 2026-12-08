import { computed, effect, inject, linkedSignal, Service, signal, untracked } from '@angular/core';
import { CalculationService } from '../calculation.service';
import type { HistoryFrame } from '../storage';
import * as derive from './computed';

@Service()
export class CalculationHistory {
  private readonly calculation = inject(CalculationService);

  readonly steps = this.calculation.historySteps;
  readonly count = computed(() => this.steps().length);
  readonly selectedIndex = linkedSignal<readonly number[], number | null>({
    source: this.steps,
    computation: (steps, previous) => derive.keepSelection(steps.length, previous?.value ?? null),
  });
  readonly isLive = computed(() => this.selectedIndex() === null);
  readonly selectedStep = computed(() => derive.stepAt(this.steps(), this.selectedIndex()));
  readonly position = computed(() => derive.position(this.count(), this.selectedIndex()));

  private readonly loadedFrame = signal<HistoryFrame | null>(null);
  readonly frame = computed(() => derive.viewedFrame(this.loadedFrame(), this.selectedStep()));

  constructor() {
    effect(() => {
      const step = this.selectedStep();
      untracked(() => void this.load(step));
    });
  }

  select(index: number): void {
    const count = this.count();
    if (count > 0) {
      this.selectedIndex.set(Math.max(0, Math.min(count - 1, Math.round(index))));
    }
  }

  first(): void {
    this.select(0);
  }

  previous(): void {
    this.selectedIndex.set(derive.previousIndex(this.count(), this.selectedIndex()));
  }

  next(): void {
    this.selectedIndex.set(derive.nextIndex(this.count(), this.selectedIndex()));
  }

  live(): void {
    this.selectedIndex.set(null);
  }

  private async load(step: number | null): Promise<void> {
    if (step === null) {
      this.loadedFrame.set(null);
      return;
    }
    const frame = await this.calculation.loadFrame(step);
    if (frame && this.selectedStep() === step) {
      this.loadedFrame.set(frame);
    }
  }
}
