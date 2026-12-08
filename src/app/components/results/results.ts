import { DecimalPipe, PercentPipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { SimulationStore } from '../../services/store/simulation-store';
import * as derive from './computed';

@Component({
  imports: [DecimalPipe, PercentPipe],
  selector: 'app-results',
  templateUrl: './results.html',
})
export class Results {
  protected readonly store = inject(SimulationStore);
  protected readonly effectiveRatio = computed(() => derive.effectiveRatio(this.store.isotherm()));
}
