export type FireCurveId = 'standard' | 'external' | 'hydrocarbon';

export interface FireCurve {
  readonly id: FireCurveId;
  readonly label: string;
  readonly convectionCoefficient: number;
  readonly temperature: (timeInSeconds: number) => number;
}

function toMinutes(timeInSeconds: number): number {
  if (timeInSeconds < 0) {
    throw new Error('Time cannot be negative');
  }
  return timeInSeconds / 60;
}

export const FIRE_CURVES: Readonly<Record<FireCurveId, FireCurve>> = {
  standard: {
    id: 'standard',
    label: 'Standard (ISO 834)',
    convectionCoefficient: 25,
    temperature: (seconds) => 20 + 345 * Math.log10(8 * toMinutes(seconds) + 1),
  },
  external: {
    id: 'external',
    label: 'External fire',
    convectionCoefficient: 25,
    temperature: (seconds) => {
      const t = toMinutes(seconds);
      return 660 * (1 - 0.687 * Math.exp(-0.32 * t) - 0.313 * Math.exp(-3.8 * t)) + 20;
    },
  },
  hydrocarbon: {
    id: 'hydrocarbon',
    label: 'Hydrocarbon',
    convectionCoefficient: 50,
    temperature: (seconds) => {
      const t = toMinutes(seconds);
      return 1080 * (1 - 0.325 * Math.exp(-0.167 * t) - 0.675 * Math.exp(-2.5 * t)) + 20;
    },
  },
};
