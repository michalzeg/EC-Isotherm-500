import localforage from 'localforage';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CalculationStorage, frameKey, type CalculationSnapshot } from '../storage';

function createMemoryStore(): Pick<LocalForage, 'clear' | 'getItem' | 'setItem' | 'keys'> {
  const items = new Map<string, unknown>();
  return {
    clear: async () => items.clear(),
    keys: async () => [...items.keys()],
    getItem: async <T>(key: string) => (items.has(key) ? structuredClone(items.get(key) as T) : null),
    setItem: async <T>(key: string, value: T) => {
      items.set(key, structuredClone(value));
      return value;
    },
  };
}

describe('CalculationStorage', () => {
  const snapshot: CalculationSnapshot = {
    token: 'abc',
    state: 'progress',
    currentStep: 12,
    temperatures: new Float32Array([20, 512.5, Number.NaN]),
  };
  let createInstance: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    createInstance = vi.spyOn(localforage, 'createInstance').mockImplementation(() => createMemoryStore() as LocalForage);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('uses its own IndexedDB database and store', () => {
    new CalculationStorage();

    expect(createInstance).toHaveBeenCalledWith({ name: 'heat-equation', storeName: 'calculation' });
    expect(createInstance).toHaveBeenCalledWith({ name: 'heat-equation-history', storeName: 'frames' });
  });

  it('pads frame keys so that their text order is step order', () => {
    expect(frameKey(42)).toBe('0000000042');
    expect([frameKey(100), frameKey(9)].sort()).toEqual([frameKey(9), frameKey(100)]);
  });

  it('keeps every frame of the history and lists their steps in order', async () => {
    const storage = new CalculationStorage();
    await storage.saveFrame({ step: 100, temperatures: new Float32Array([300]) });
    await storage.saveFrame({ step: 9, temperatures: new Float32Array([90]) });
    await storage.saveFrame({ step: 1000, temperatures: new Float32Array([800]) });

    expect(await storage.frameSteps()).toEqual([9, 100, 1000]);
    const frame = await storage.loadFrame(100);
    expect(frame?.step).toBe(100);
    expect(Array.from(frame!.temperatures)).toEqual([300]);
    expect(await storage.loadFrame(5)).toBeNull();
  });

  it('replaces a frame saved again for the same step', async () => {
    const storage = new CalculationStorage();
    await storage.saveFrame({ step: 7, temperatures: new Float32Array([1]) });
    await storage.saveFrame({ step: 7, temperatures: new Float32Array([2]) });

    expect(await storage.frameSteps()).toEqual([7]);
    expect(Array.from((await storage.loadFrame(7))!.temperatures)).toEqual([2]);
  });

  it('returns null before anything was saved', async () => {
    expect(await new CalculationStorage().load()).toBeNull();
  });

  it('keeps only the latest snapshot, including the typed array', async () => {
    const storage = new CalculationStorage();
    await storage.save(snapshot);
    await storage.save({ ...snapshot, currentStep: 13 });

    const loaded = await storage.load();
    expect(loaded?.currentStep).toBe(13);
    expect(loaded?.temperatures?.constructor.name).toBe('Float32Array');
    expect(Array.from(loaded!.temperatures!)).toEqual([20, 512.5, Number.NaN]);
  });

  it('clear removes the snapshot and the history', async () => {
    const storage = new CalculationStorage();
    await storage.save(snapshot);
    await storage.saveFrame({ step: 1, temperatures: new Float32Array([20]) });
    await storage.clear();

    expect(await storage.load()).toBeNull();
    expect(await storage.frameSteps()).toEqual([]);
  });
});
