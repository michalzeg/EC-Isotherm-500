import { describe, expect, it } from 'vitest';
import * as derive from '../computed';

const frame = { step: 20, temperatures: new Float32Array([1]) };

describe('history computed: keepSelection', () => {
  it('keeps a selection that still points at a frame', () => {
    expect(derive.keepSelection(5, 2)).toBe(2);
    expect(derive.keepSelection(5, 4)).toBe(4);
  });

  it('falls back to live when live, out of range or cleared', () => {
    expect(derive.keepSelection(5, null)).toBeNull();
    expect(derive.keepSelection(5, 5)).toBeNull();
    expect(derive.keepSelection(0, 0)).toBeNull();
    expect(derive.keepSelection(5, -1)).toBeNull();
  });
});

describe('history computed: stepAt', () => {
  it('maps a selection to its step', () => {
    expect(derive.stepAt([10, 20, 30], 1)).toBe(20);
  });

  it('is null while live or out of range', () => {
    expect(derive.stepAt([10, 20, 30], null)).toBeNull();
    expect(derive.stepAt([10, 20, 30], 3)).toBeNull();
  });
});

describe('history computed: viewedFrame', () => {
  it('shows the loaded frame only while a frame is selected', () => {
    expect(derive.viewedFrame(frame, 30)).toBe(frame);
    expect(derive.viewedFrame(frame, null)).toBeNull();
    expect(derive.viewedFrame(null, 30)).toBeNull();
  });
});

describe('history computed: position, previousIndex and nextIndex', () => {
  it('positions the live view on the newest frame', () => {
    expect(derive.position(5, null)).toBe(4);
    expect(derive.position(5, 1)).toBe(1);
    expect(derive.position(0, null)).toBe(0);
  });

  it('steps back from the selection or from the newest frame, stopping at the first', () => {
    expect(derive.previousIndex(5, 3)).toBe(2);
    expect(derive.previousIndex(5, null)).toBe(3);
    expect(derive.previousIndex(5, 0)).toBe(0);
    expect(derive.previousIndex(0, null)).toBeNull();
  });

  it('steps forward to the newest frame and stays live when live', () => {
    expect(derive.nextIndex(5, 2)).toBe(3);
    expect(derive.nextIndex(5, 4)).toBe(4);
    expect(derive.nextIndex(5, null)).toBeNull();
    expect(derive.nextIndex(0, 0)).toBeNull();
  });
});
