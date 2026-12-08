import { FIRE_CURVES, type FireCurveId } from '../../domain/fire-curves';
import { steelStrengthReduction } from '../../domain/reinforcement-steel';
import { getSectionBounds } from '../../shared/get-section-bounds';
import { calculateIsotherm, interpolateTemperature, type IsothermResult, type TemperatureField } from '../../domain/temperature-field';
import type { CalculationStatus } from '../calculation.service';
import type { HeatSolverConfiguration } from '../calculator.messages';
import { createTimeStepping, type TimeStepping } from '../heat/heat-solver-utils';
import type { Drawing } from '../../models/drawing';
import type { HistoryFrame } from '../storage';
import type { ReinforcementBar } from '../../models/reinforcement-bar';
import type { SectionBounds } from '../../models/section-bounds';
import type { SectionPoint } from '../../models/section-point';
import type { BarResult, CanvasMode, SimulationSettings } from './simulation-store';

export function viewedStep(frame: HistoryFrame | null, liveStep: number): number {
  return frame?.step ?? liveStep;
}

export function viewedTemperatures(frame: HistoryFrame | null, liveTemperatures: Float32Array | null): Float32Array | null {
  return frame?.temperatures ?? liveTemperatures;
}

export function isRunning(status: CalculationStatus): boolean {
  return status === 'running';
}

export function canvasMode(draft: Drawing | null): CanvasMode {
  return draft === null ? 'view' : 'edit';
}

export function visibleDrawing(draft: Drawing | null, saved: Drawing): Drawing {
  return draft ?? saved;
}

export function hasUnsavedChanges(draft: Drawing | null, saved: Drawing): boolean {
  return draft !== null && draft !== saved;
}

export function isEditing(mode: CanvasMode): boolean {
  return mode === 'edit';
}

export function hasSection(section: readonly SectionPoint[]): boolean {
  return section.length >= 3;
}

export function inputsLocked(running: boolean, editing: boolean): boolean {
  return running || editing;
}

export function canToggleRun(status: CalculationStatus, editing: boolean, sectionExists: boolean): boolean {
  return isRunning(status) || (!editing && sectionExists && (status === 'idle' || status === 'paused'));
}

export function timeStepping(settings: SimulationSettings): TimeStepping {
  return createTimeStepping(settings.durationMinutes * 60, settings.meshSizeMm, settings.fireCurve, settings);
}

export function elapsedSeconds(currentStep: number, deltaT: number): number {
  return currentStep * deltaT;
}

export function progress(currentStep: number, totalSteps: number): number {
  return currentStep / totalSteps;
}

export function gasTemperature(fireCurve: FireCurveId, elapsed: number): number {
  return FIRE_CURVES[fireCurve].temperature(elapsed);
}

export function gridOutline(section: readonly SectionPoint[], meshSizeMm: number): readonly SectionPoint[] {
  return section.map((point) => ({
    x: Math.round(point.x / meshSizeMm),
    y: Math.round(point.y / meshSizeMm),
  }));
}

export function gridBounds(outline: readonly SectionPoint[]): SectionBounds {
  return getSectionBounds(outline);
}

export function solverConfiguration(settings: SimulationSettings, deltaT: number, outline: readonly SectionPoint[], fireExposedEdges: readonly boolean[]) {
  return {
    meshSize: settings.meshSizeMm,
    deltaT,
    outline,
    fireExposedEdges,
    fireCurve: settings.fireCurve,
    concrete: {
      conductivityLimit: settings.conductivityLimit,
      moistureContent: settings.moistureContent,
    },
  } satisfies HeatSolverConfiguration;
}

export function temperatureField(values: Float32Array | null, bounds: SectionBounds, meshSizeMm: number): TemperatureField | null {
  if (!values || values.length !== bounds.columns * bounds.rows) {
    return null;
  }
  return { bounds, meshSize: meshSizeMm, values };
}

export function isotherm(field: TemperatureField | null): IsothermResult | null {
  return field ? calculateIsotherm(field) : null;
}

export function barResults(bars: readonly ReinforcementBar[], field: TemperatureField | null): readonly BarResult[] {
  return bars.map((bar) => {
    const temperature = field ? interpolateTemperature(field, bar) : null;
    return {
      bar,
      temperature,
      strengthReduction: temperature === null ? null : steelStrengthReduction(temperature),
    };
  });
}
