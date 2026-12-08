const HOT_ROLLED_REDUCTION: readonly (readonly [number, number])[] = [
  [20, 1],
  [400, 1],
  [500, 0.78],
  [600, 0.47],
  [700, 0.23],
  [800, 0.11],
  [900, 0.06],
  [1000, 0.04],
  [1100, 0.02],
  [1200, 0],
];

export function steelStrengthReduction(temperatureInCelsius: number): number {
  if (temperatureInCelsius <= HOT_ROLLED_REDUCTION[0]![0]) {
    return 1;
  }
  for (let index = 1; index < HOT_ROLLED_REDUCTION.length; index += 1) {
    const [upperTemperature, upperFactor] = HOT_ROLLED_REDUCTION[index]!;
    if (temperatureInCelsius <= upperTemperature) {
      const [lowerTemperature, lowerFactor] = HOT_ROLLED_REDUCTION[index - 1]!;
      const ratio = (temperatureInCelsius - lowerTemperature) / (upperTemperature - lowerTemperature);
      return lowerFactor + ratio * (upperFactor - lowerFactor);
    }
  }
  return 0;
}
