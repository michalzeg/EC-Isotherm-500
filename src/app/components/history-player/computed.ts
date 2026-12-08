import { formatDuration } from '../../shared/format-duration';

export function maxPosition(count: number): number {
  return Math.max(0, count - 1);
}

export function frameLabel(position: number, count: number, step: number, deltaT: number, isLive: boolean): string {
  const time = `t = ${formatDuration(step * deltaT)}`;
  return isLive ? `Latest · ${time}` : `Frame ${position + 1} of ${count} · ${time}`;
}
