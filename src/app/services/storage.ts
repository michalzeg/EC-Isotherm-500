import localforage from 'localforage';

export type CalculationState = 'progress' | 'stopped' | 'completed' | 'error';

export interface CalculationSnapshot {
  readonly token: string;
  readonly state: CalculationState;
  readonly currentStep: number;
  readonly temperatures: Float32Array | null;
  readonly errorMessage?: string;
}

export interface HistoryFrame {
  readonly step: number;
  readonly temperatures: Float32Array;
}

export function frameKey(step: number): string {
  return step.toString().padStart(10, '0');
}

export class CalculationStorage {
  private readonly store = localforage.createInstance({
    name: 'heat-equation',
    storeName: 'calculation',
  });
  private readonly history = localforage.createInstance({
    name: 'heat-equation-history',
    storeName: 'frames',
  });
  private readonly snapshotKey = 'latest-snapshot';

  async clear(): Promise<void> {
    await Promise.all([this.store.clear(), this.history.clear()]);
  }

  async save(snapshot: CalculationSnapshot): Promise<void> {
    await this.store.setItem(this.snapshotKey, snapshot);
  }

  async load(): Promise<CalculationSnapshot | null> {
    return this.store.getItem<CalculationSnapshot>(this.snapshotKey);
  }

  async saveFrame(frame: HistoryFrame): Promise<void> {
    await this.history.setItem(frameKey(frame.step), frame);
  }

  async loadFrame(step: number): Promise<HistoryFrame | null> {
    return this.history.getItem<HistoryFrame>(frameKey(step));
  }

  async frameSteps(): Promise<readonly number[]> {
    const keys = await this.history.keys();
    return keys.map(Number).sort((a, b) => a - b);
  }
}
