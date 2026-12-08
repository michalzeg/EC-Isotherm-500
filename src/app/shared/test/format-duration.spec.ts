import { describe, expect, it } from 'vitest';
import { formatDuration } from '../format-duration';

describe('formatDuration', () => {
  it('formats seconds as zero-padded hh:mm:ss', () => {
    expect(formatDuration(0)).toBe('00:00:00');
    expect(formatDuration(65)).toBe('00:01:05');
    expect(formatDuration(3 * 3600 + 7 * 60 + 9)).toBe('03:07:09');
  });

  it('drops fractions of a second', () => {
    expect(formatDuration(59.9)).toBe('00:00:59');
  });
});
