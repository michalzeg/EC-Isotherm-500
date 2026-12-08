import type { IsothermResult } from '../../domain/temperature-field';

export function effectiveRatio(isotherm: IsothermResult | null): number {
  return isotherm && isotherm.sectionArea > 0 ? isotherm.effectiveArea / isotherm.sectionArea : 0;
}
