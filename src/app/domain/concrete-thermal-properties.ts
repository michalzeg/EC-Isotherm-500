export type ConductivityLimit = 'lower' | 'upper';
export type MoistureContent = 0 | 1.5 | 3;

export interface ConcreteSettings {
  readonly conductivityLimit: ConductivityLimit;
  readonly moistureContent: MoistureContent;
}

export const DEFAULT_CONCRETE_SETTINGS: ConcreteSettings = {
  conductivityLimit: 'lower',
  moistureContent: 1.5,
};

export const CONCRETE_EMISSIVITY = 0.7;

const DENSITY_AT_20 = 2300;
const SPECIFIC_HEAT_PEAK: Readonly<Record<MoistureContent, number>> = {
  0: 900,
  1.5: 1470,
  3: 2020,
};

function clampTemperature(temperatureInCelsius: number): number {
  return Math.max(20, Math.min(1200, temperatureInCelsius));
}

export function concreteThermalConductivity(temperatureInCelsius: number, limit: ConductivityLimit = DEFAULT_CONCRETE_SETTINGS.conductivityLimit): number {
  const ratio = clampTemperature(temperatureInCelsius) / 100;
  return limit === 'upper' ? 2 - 0.2451 * ratio + 0.0107 * ratio ** 2 : 1.36 - 0.136 * ratio + 0.0057 * ratio ** 2;
}

export function concreteSpecificHeat(temperatureInCelsius: number, moistureContent: MoistureContent = DEFAULT_CONCRETE_SETTINGS.moistureContent): number {
  const temperature = clampTemperature(temperatureInCelsius);
  if (moistureContent > 0 && temperature > 100 && temperature <= 200) {
    const peak = SPECIFIC_HEAT_PEAK[moistureContent];
    return temperature <= 115 ? peak : peak + ((1000 - peak) * (temperature - 115)) / 85;
  }
  if (temperature <= 100) {
    return 900;
  }
  if (temperature <= 200) {
    return 900 + temperature - 100;
  }
  if (temperature <= 400) {
    return 1000 + (temperature - 200) / 2;
  }
  return 1100;
}

export function concreteDensity(temperatureInCelsius: number): number {
  const temperature = clampTemperature(temperatureInCelsius);
  if (temperature <= 115) {
    return DENSITY_AT_20;
  }
  if (temperature <= 200) {
    return DENSITY_AT_20 * (1 - (0.02 * (temperature - 115)) / 85);
  }
  if (temperature <= 400) {
    return DENSITY_AT_20 * (0.98 - (0.03 * (temperature - 200)) / 200);
  }
  return DENSITY_AT_20 * (0.95 - (0.07 * (temperature - 400)) / 800);
}

export function concreteHeatCapacity(temperatureInCelsius: number, moistureContent: MoistureContent = DEFAULT_CONCRETE_SETTINGS.moistureContent): number {
  return concreteDensity(temperatureInCelsius) * concreteSpecificHeat(temperatureInCelsius, moistureContent);
}

export function concreteThermalDiffusivity(temperatureInCelsius: number, settings: ConcreteSettings = DEFAULT_CONCRETE_SETTINGS): number {
  return concreteThermalConductivity(temperatureInCelsius, settings.conductivityLimit) / concreteHeatCapacity(temperatureInCelsius, settings.moistureContent);
}
