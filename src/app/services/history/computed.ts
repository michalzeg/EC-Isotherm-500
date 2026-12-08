import type { HistoryFrame } from '../storage';

export function keepSelection(count: number, selected: number | null): number | null {
  return selected !== null && selected >= 0 && selected < count ? selected : null;
}

export function stepAt(steps: readonly number[], selected: number | null): number | null {
  return selected === null ? null : (steps[selected] ?? null);
}

export function viewedFrame(frame: HistoryFrame | null, selectedStep: number | null): HistoryFrame | null {
  return selectedStep === null ? null : frame;
}

export function position(count: number, selected: number | null): number {
  return selected ?? Math.max(0, count - 1);
}

export function previousIndex(count: number, selected: number | null): number | null {
  return count === 0 ? null : Math.max(0, position(count, selected) - 1);
}

export function nextIndex(count: number, selected: number | null): number | null {
  return selected === null || count === 0 ? null : Math.min(count - 1, selected + 1);
}
