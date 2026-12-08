import type { ConcreteSettings } from '../domain/concrete-thermal-properties';
import type { FireCurveId } from '../domain/fire-curves';
import type { SectionPoint } from '../models/section-point';

export interface HeatSolverConfiguration {
  readonly meshSize: number;
  readonly deltaT: number;
  readonly outline: readonly SectionPoint[];
  readonly fireExposedEdges: readonly boolean[];
  readonly fireCurve: FireCurveId;
  readonly concrete: ConcreteSettings;
}

export interface StartCalculationMessage {
  readonly type: 'start';
  readonly token: string;
  readonly totalSteps: number;
  readonly configuration: HeatSolverConfiguration;
}

export interface StopCalculationMessage {
  readonly type: 'stop';
}

export type CalculatorRequest = StartCalculationMessage | StopCalculationMessage;
