import { describe, expect, it } from 'vitest';
import * as derive from '../computed';

describe('history-player computed: maxPosition', () => {
  it('is the index of the newest frame, and 0 for an empty history', () => {
    expect(derive.maxPosition(12)).toBe(11);
    expect(derive.maxPosition(1)).toBe(0);
    expect(derive.maxPosition(0)).toBe(0);
  });
});

describe('history-player computed: frameLabel', () => {
  it('numbers the selected frame from 1 and shows its fire time', () => {
    expect(derive.frameLabel(2, 12, 156, 2, false)).toBe('Frame 3 of 12 · t = 00:05:12');
  });

  it('marks the live view as the latest result', () => {
    expect(derive.frameLabel(11, 12, 375, 2, true)).toBe('Latest · t = 00:12:30');
  });
});
