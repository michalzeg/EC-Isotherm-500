import { computed, effect, inject, Service, signal, untracked } from '@angular/core';
import type { ConductivityLimit, MoistureContent } from '../../domain/concrete-thermal-properties';
import type { FireCurveId } from '../../domain/fire-curves';
import { barPlacementIssue, type BarPlacementIssue } from '../../shared/bar-placement-issue';
import { isInsidePolygon } from '../../shared/is-inside-polygon';
import { CalculationService } from '../calculation.service';
import { CalculationHistory } from '../history/calculation-history';
import type { Drawing } from '../../models/drawing';
import type { ReinforcementBar } from '../../models/reinforcement-bar';
import type { SectionPoint } from '../../models/section-point';
import * as derive from './computed';
import { DEFAULT_BARS, DEFAULT_DRAWING, DEFAULT_SETTINGS } from './defaults';

export type CanvasMode = 'view' | 'edit';

export interface SimulationSettings {
  readonly durationMinutes: number;
  readonly meshSizeMm: number;
  readonly fireCurve: FireCurveId;
  readonly conductivityLimit: ConductivityLimit;
  readonly moistureContent: MoistureContent;
}

export type BarPlacement = { readonly type: 'placed'; readonly bar: ReinforcementBar } | { readonly type: 'not-editing' } | BarPlacementIssue;

export interface BarResult {
  readonly bar: ReinforcementBar;
  readonly temperature: number | null;
  readonly strengthReduction: number | null;
}

@Service()
export class SimulationStore {
  private readonly calculation = inject(CalculationService);
  private readonly history = inject(CalculationHistory);
  private nextBarId = DEFAULT_BARS.length + 1;

  private readonly settingsSignal = signal<SimulationSettings>(DEFAULT_SETTINGS);
  readonly settings = this.settingsSignal.asReadonly();
  private readonly savedSignal = signal<Drawing>(DEFAULT_DRAWING);
  private readonly draftSignal = signal<Drawing | null>(null);

  readonly drawing = computed(() => derive.visibleDrawing(this.draftSignal(), this.savedSignal()));
  readonly section = computed(() => this.drawing().section);
  readonly fireExposedEdges = computed(() => this.drawing().fireExposedEdges);
  readonly bars = computed(() => this.drawing().bars);
  readonly mode = computed(() => derive.canvasMode(this.draftSignal()));
  readonly hasUnsavedChanges = computed(() => derive.hasUnsavedChanges(this.draftSignal(), this.savedSignal()));
  private readonly savedSection = computed(() => this.savedSignal().section);
  private readonly savedFireExposedEdges = computed(() => this.savedSignal().fireExposedEdges);
  private readonly savedBars = computed(() => this.savedSignal().bars);

  readonly status = this.calculation.status;
  readonly errorMessage = this.calculation.errorMessage;
  readonly currentStep = this.calculation.currentStep;
  readonly isRunning = computed(() => derive.isRunning(this.status()));
  readonly isEditing = computed(() => derive.isEditing(this.mode()));
  readonly hasSection = computed(() => derive.hasSection(this.section()));
  readonly inputsLocked = computed(() => derive.inputsLocked(this.isRunning(), this.isEditing()));
  readonly canToggleRun = computed(() => derive.canToggleRun(this.status(), this.isEditing(), this.hasSection()));
  readonly timeStepping = computed(() => derive.timeStepping(this.settings()));
  readonly viewedStep = computed(() => derive.viewedStep(this.history.frame(), this.currentStep()));
  private readonly viewedTemperatures = computed(() => derive.viewedTemperatures(this.history.frame(), this.calculation.temperatures()));
  readonly elapsedSeconds = computed(() => derive.elapsedSeconds(this.viewedStep(), this.timeStepping().deltaT));
  readonly progress = computed(() => derive.progress(this.currentStep(), this.timeStepping().totalSteps));
  readonly gasTemperature = computed(() => derive.gasTemperature(this.settings().fireCurve, this.elapsedSeconds()));
  private readonly gridOutline = computed(() => derive.gridOutline(this.savedSection(), this.settings().meshSizeMm));
  readonly gridBounds = computed(() => derive.gridBounds(this.gridOutline()));
  readonly configuration = computed(() =>
    derive.solverConfiguration(this.settings(), this.timeStepping().deltaT, this.gridOutline(), this.savedFireExposedEdges()),
  );
  readonly temperatureField = computed(() => derive.temperatureField(this.viewedTemperatures(), this.gridBounds(), this.settings().meshSizeMm));
  readonly isotherm = computed(() => derive.isotherm(this.temperatureField()));
  readonly barResults = computed(() => derive.barResults(this.savedBars(), this.temperatureField()));

  constructor() {
    effect(() => {
      this.configuration();
      untracked(() => this.calculation.reset());
    });
  }

  toggleRun(): void {
    if (this.isRunning()) {
      this.calculation.pause();
      return;
    }
    if (this.canToggleRun()) {
      this.calculation.start(this.configuration(), this.timeStepping().totalSteps);
    }
  }

  reset(): void {
    this.calculation.reset();
  }

  updateSettings(changes: Partial<SimulationSettings>): boolean {
    if (this.inputsLocked()) {
      return false;
    }
    this.settingsSignal.update((settings) => ({ ...settings, ...changes }));
    return true;
  }

  beginEdit(): boolean {
    if (this.isRunning()) {
      return false;
    }
    if (!this.isEditing()) {
      this.draftSignal.set(this.savedSignal());
    }
    return true;
  }

  saveEdit(): boolean {
    const draft = this.draftSignal();
    if (!draft) {
      return false;
    }
    this.savedSignal.set(draft);
    this.draftSignal.set(null);
    return true;
  }

  cancelEdit(): boolean {
    if (!this.isEditing()) {
      return false;
    }
    this.draftSignal.set(null);
    return true;
  }

  applySection(points: readonly SectionPoint[]): void {
    if (points.length < 3) {
      return;
    }
    this.updateDraft((drawing) => ({
      section: points,
      fireExposedEdges: points.map(() => false),
      bars: drawing.bars.filter((bar) => isInsidePolygon(bar, points)),
    }));
  }

  clearDrawing(): void {
    this.updateDraft(() => ({ section: [], fireExposedEdges: [], bars: [] }));
  }

  setFireExposure(edgeIndex: number, isFireExposed: boolean): boolean {
    const edges = this.fireExposedEdges();
    if (!this.isEditing() || edgeIndex < 0 || edgeIndex >= edges.length) {
      return false;
    }
    if (edges[edgeIndex] === isFireExposed) {
      return false;
    }
    this.updateDraft((drawing) => ({ ...drawing, fireExposedEdges: edges.map((value, index) => (index === edgeIndex ? isFireExposed : value)) }));
    return true;
  }

  addBar(point: SectionPoint, diameter: number): BarPlacement {
    if (!this.isEditing()) {
      return { type: 'not-editing' };
    }
    const issue = barPlacementIssue(point, diameter, this.section(), this.bars());
    if (issue) {
      return issue;
    }
    const bar: ReinforcementBar = { id: this.nextBarId++, x: point.x, y: point.y, diameter };
    this.updateDraft((drawing) => ({ ...drawing, bars: [...drawing.bars, bar] }));
    return { type: 'placed', bar };
  }

  removeBar(id: number): void {
    this.updateDraft((drawing) => ({ ...drawing, bars: drawing.bars.filter((bar) => bar.id !== id) }));
  }

  private updateDraft(change: (drawing: Drawing) => Drawing): void {
    const draft = this.draftSignal();
    if (draft) {
      this.draftSignal.set(change(draft));
    }
  }
}
