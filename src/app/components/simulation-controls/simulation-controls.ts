import { DecimalPipe, PercentPipe } from '@angular/common';
import { Component, computed, effect, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Button } from '@openng/optimus-ui/button';
import { Message } from '@openng/optimus-ui/message';
import { ProgressBar } from '@openng/optimus-ui/progressbar';
import { Select } from '@openng/optimus-ui/select';
import { DEFAULT_SETTINGS } from '../../services/store/defaults';
import { SimulationStore } from '../../services/store/simulation-store';
import { FIRE_CURVES } from '../../domain/fire-curves';
import { formatDuration } from '../../shared/format-duration';
import { Charts } from '../charts/charts';
import { HistoryPlayer } from '../history-player/history-player';
import { Results } from '../results/results';
import * as derive from './computed';

const STATUS_LABELS = {
  idle: 'Ready',
  running: 'Calculation running',
  paused: 'Calculation paused',
  completed: 'Calculation complete',
  error: 'Calculation failed',
} as const;

@Component({
  host: { class: 'block h-full min-h-0 min-w-0' },
  imports: [Button, Charts, DecimalPipe, HistoryPlayer, Message, PercentPipe, ProgressBar, ReactiveFormsModule, Results, Select],
  selector: 'app-simulation-controls',
  templateUrl: './simulation-controls.html',
})
export class SimulationControls {
  protected readonly store = inject(SimulationStore);

  protected readonly settingsForm = new FormGroup({
    fireCurve: new FormControl(DEFAULT_SETTINGS.fireCurve, { nonNullable: true }),
    durationMinutes: new FormControl(DEFAULT_SETTINGS.durationMinutes, { nonNullable: true }),
    conductivityLimit: new FormControl(DEFAULT_SETTINGS.conductivityLimit, { nonNullable: true }),
    moistureContent: new FormControl(DEFAULT_SETTINGS.moistureContent, { nonNullable: true }),
    meshSizeMm: new FormControl(DEFAULT_SETTINGS.meshSizeMm, { nonNullable: true }),
  });

  constructor() {
    effect(() => {
      this.settingsForm.setValue(this.store.settings(), { emitEvent: false });
      if (this.store.inputsLocked()) {
        this.settingsForm.disable({ emitEvent: false });
      } else {
        this.settingsForm.enable({ emitEvent: false });
      }
    });
    this.settingsForm.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => this.store.updateSettings(this.settingsForm.getRawValue()));
  }

  protected readonly durationOptions = [30, 60, 90, 120, 180, 240].map((value) => ({
    label: `${value} min (R${value})`,
    value,
  }));
  protected readonly meshSizeOptions = [1, 2, 5, 10].map((value) => ({
    label: `${value} mm`,
    value,
  }));
  protected readonly fireCurveOptions = Object.values(FIRE_CURVES).map((curve) => ({
    label: curve.label,
    value: curve.id,
  }));
  protected readonly conductivityOptions = [
    { label: 'Lower limit (recommended)', value: 'lower' },
    { label: 'Upper limit', value: 'upper' },
  ];
  protected readonly moistureOptions = [
    { label: '0 % (dry)', value: 0 },
    { label: '1.5 %', value: 1.5 },
    { label: '3 %', value: 3 },
  ];

  protected readonly statusLabel = computed(() => STATUS_LABELS[this.store.status()]);
  protected readonly elapsedTime = computed(() => formatDuration(this.store.elapsedSeconds()));
  protected readonly runLabel = computed(() => derive.runLabel(this.store.isRunning(), this.store.status()));
  protected readonly lockReason = computed(() => derive.lockReason(this.store.isRunning(), this.store.isEditing()));
  protected readonly elapsedMinutes = computed(() => this.store.elapsedSeconds() / 60);
  protected readonly concreteSettings = computed(() => derive.concreteSettings(this.store.settings()));
}
