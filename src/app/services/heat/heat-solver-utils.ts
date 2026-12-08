import { CONCRETE_EMISSIVITY, concreteHeatCapacity, concreteThermalConductivity, type ConcreteSettings } from '../../domain/concrete-thermal-properties';
import { FIRE_CURVES, type FireCurveId } from '../../domain/fire-curves';
import { KELVIN, STABILITY_GAS_TEMPERATURE, STABILITY_SAFETY_FACTOR, STEFAN_BOLTZMANN } from './heat-constants';

export function maximumStableTimeStep(meshSizeMm: number, fireCurveId: FireCurveId, concrete: ConcreteSettings): number {
  const deltaX = meshSizeMm / 1000;
  let minimumCapacity = Infinity;
  let maximumConductivity = 0;
  for (let temperature = 20; temperature <= 1200; temperature += 1) {
    minimumCapacity = Math.min(minimumCapacity, concreteHeatCapacity(temperature, concrete.moistureContent));
    maximumConductivity = Math.max(maximumConductivity, concreteThermalConductivity(temperature, concrete.conductivityLimit));
  }
  const maximumSurfaceCoefficient =
    FIRE_CURVES[fireCurveId].convectionCoefficient + 4 * CONCRETE_EMISSIVITY * STEFAN_BOLTZMANN * (STABILITY_GAS_TEMPERATURE + KELVIN) ** 3;
  return (STABILITY_SAFETY_FACTOR * minimumCapacity * deltaX ** 2) / (4 * Math.max(maximumConductivity, maximumSurfaceCoefficient * deltaX));
}

export interface TimeStepping {
  readonly deltaT: number;
  readonly totalSteps: number;
}

export function createTimeStepping(durationSeconds: number, meshSizeMm: number, fireCurveId: FireCurveId, concrete: ConcreteSettings): TimeStepping {
  const totalSteps = Math.max(1, Math.ceil(durationSeconds / maximumStableTimeStep(meshSizeMm, fireCurveId, concrete)));
  return { deltaT: durationSeconds / totalSteps, totalSteps };
}
