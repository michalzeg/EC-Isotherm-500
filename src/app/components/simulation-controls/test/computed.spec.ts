import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '../../../services/store/defaults';
import * as derive from '../computed';

describe('simulation-controls computed: runLabel', () => {
  it('offers to pause while running', () => {
    expect(derive.runLabel(true, 'running')).toBe('Pause');
  });

  it('offers to resume when paused and to start otherwise', () => {
    expect(derive.runLabel(false, 'paused')).toBe('Resume');
    for (const status of ['idle', 'completed', 'error'] as const) {
      expect(derive.runLabel(false, status)).toBe('Start');
    }
  });
});

describe('simulation-controls computed: lockReason', () => {
  it('explains the lock while running, even in edit mode', () => {
    expect(derive.lockReason(true, true)).toContain('while the calculation runs');
    expect(derive.lockReason(true, false)).toContain('while the calculation runs');
  });

  it('explains the lock in edit mode', () => {
    expect(derive.lockReason(false, true)).toContain('in edit mode');
  });

  it('is null when the inputs are unlocked', () => {
    expect(derive.lockReason(false, false)).toBeNull();
  });
});

describe('simulation-controls computed: concreteSettings', () => {
  it('picks the conductivity limit and moisture content', () => {
    const settings = { ...DEFAULT_SETTINGS, conductivityLimit: 'upper', moistureContent: 3 } as const;
    expect(derive.concreteSettings(settings)).toEqual({ conductivityLimit: 'upper', moistureContent: 3 });
  });
});
