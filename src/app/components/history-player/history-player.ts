import { Component, computed, effect, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ButtonDirective, ButtonLabel } from '@openng/optimus-ui/button';
import { Slider } from '@openng/optimus-ui/slider';
import { CalculationHistory } from '../../services/history/calculation-history';
import { SimulationStore } from '../../services/store/simulation-store';
import * as derive from './computed';

@Component({
  imports: [ButtonDirective, ButtonLabel, ReactiveFormsModule, Slider],
  selector: 'app-history-player',
  templateUrl: './history-player.html',
})
export class HistoryPlayer {
  protected readonly history = inject(CalculationHistory);
  private readonly store = inject(SimulationStore);

  protected readonly positionControl = new FormControl(0, { nonNullable: true });
  protected readonly maxPosition = computed(() => derive.maxPosition(this.history.count()));
  protected readonly isAtFirst = computed(() => this.history.position() === 0);
  protected readonly isAtNewest = computed(() => this.history.position() === this.maxPosition());
  protected readonly frameLabel = computed(() =>
    derive.frameLabel(this.history.position(), this.history.count(), this.store.viewedStep(), this.store.timeStepping().deltaT, this.history.isLive()),
  );

  constructor() {
    effect(() => {
      this.positionControl.setValue(this.history.position(), { emitEvent: false });
      if (this.history.count() > 1) {
        this.positionControl.enable({ emitEvent: false });
      } else {
        this.positionControl.disable({ emitEvent: false });
      }
    });
    this.positionControl.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => this.history.select(value));
  }
}
