import type { CalculationStatus } from '../../services/calculation.service';
import type { SimulationSettings } from '../../services/store/simulation-store';
import type { ConcreteSettings } from '../../domain/concrete-thermal-properties';

export function runLabel(isRunning: boolean, status: CalculationStatus): string {
  if (isRunning) {
    return 'Pause';
  }
  return status === 'paused' ? 'Resume' : 'Start';
}

export function lockReason(isRunning: boolean, isEditing: boolean): string | null {
  if (isRunning) {
    return 'Inputs are locked while the calculation runs. Pause or reset to change them.';
  }
  if (isEditing) {
    return 'Inputs are locked in edit mode. Save or cancel the drawing changes to change them or to start.';
  }
  return null;
}

export function concreteSettings(settings: SimulationSettings): ConcreteSettings {
  return {
    conductivityLimit: settings.conductivityLimit,
    moistureContent: settings.moistureContent,
  };
}
