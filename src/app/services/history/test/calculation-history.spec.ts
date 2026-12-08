import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { CalculationService } from '../../calculation.service';
import { CalculationServiceMock } from '../../calculation.service.mock';
import { CalculationHistory } from '../calculation-history';

describe('CalculationHistory', () => {
  let history: CalculationHistory;
  let calculation: CalculationServiceMock;

  const frame = (step: number) => ({ step, temperatures: new Float32Array([step]) });

  async function settle(): Promise<void> {
    TestBed.tick();
    await Promise.resolve();
    await Promise.resolve();
    TestBed.tick();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [{ provide: CalculationService, useClass: CalculationServiceMock }],
    });
    history = TestBed.inject(CalculationHistory);
    calculation = TestBed.inject(CalculationService) as unknown as CalculationServiceMock;
    for (const step of [10, 20, 30]) {
      calculation.frames.set(step, frame(step));
    }
    calculation.historySteps.set([10, 20, 30]);
  });

  it('starts live, positioned on the newest frame', () => {
    expect(history.isLive()).toBe(true);
    expect(history.count()).toBe(3);
    expect(history.position()).toBe(2);
    expect(history.frame()).toBeNull();
  });

  it('loads the selected frame', async () => {
    history.select(1);
    await settle();

    expect(history.isLive()).toBe(false);
    expect(history.selectedStep()).toBe(20);
    expect(history.frame()).toEqual(frame(20));
  });

  it('clamps selections to the saved frames', async () => {
    history.select(99);
    expect(history.selectedIndex()).toBe(2);

    history.select(-3);
    expect(history.selectedIndex()).toBe(0);
  });

  it('steps with first, previous, next and back to live', async () => {
    history.previous();
    expect(history.selectedIndex()).toBe(1);

    history.first();
    history.previous();
    expect(history.selectedIndex()).toBe(0);

    history.next();
    history.next();
    history.next();
    expect(history.selectedIndex()).toBe(2);

    history.live();
    await settle();
    expect(history.isLive()).toBe(true);
    expect(history.frame()).toBeNull();
  });

  it('keeps the selection while new frames arrive', () => {
    history.select(1);
    calculation.historySteps.set([10, 20, 30, 40]);

    expect(history.selectedStep()).toBe(20);
  });

  it('returns to live when the history is cleared', async () => {
    history.select(1);
    await settle();

    calculation.reset();
    await settle();
    calculation.historySteps.set([10, 20]);

    expect(history.isLive()).toBe(true);
    expect(history.frame()).toBeNull();
  });

  it('ignores a frame that arrives after the selection moved on', async () => {
    history.select(0);
    history.select(2);
    await settle();

    expect(history.frame()?.step).toBe(30);
  });

  it('does nothing without saved frames', () => {
    calculation.historySteps.set([]);
    history.select(0);
    history.previous();

    expect(history.isLive()).toBe(true);
  });
});
