import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { CalculationService } from '../../../services/calculation.service';
import { CalculationServiceMock } from '../../../services/calculation.service.mock';
import { CalculationHistory } from '../../../services/history/calculation-history';
import { SimulationStore } from '../../../services/store/simulation-store';
import { HistoryPlayer } from '../history-player';

describe('HistoryPlayer', () => {
  let fixture: ComponentFixture<HistoryPlayer>;
  let element: HTMLElement;
  let calculation: CalculationServiceMock;
  let history: CalculationHistory;
  let deltaT: number;

  const button = (label: string): HTMLButtonElement =>
    Array.from<HTMLButtonElement>(element.querySelectorAll('button')).find((candidate) => candidate.textContent?.includes(label))!;
  const label = (): string => element.querySelector('[aria-live]')?.textContent?.trim() ?? '';

  async function click(text: string): Promise<void> {
    button(text).click();
    await fixture.whenStable();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [HistoryPlayer],
      providers: [{ provide: CalculationService, useClass: CalculationServiceMock }],
    });
    fixture = TestBed.createComponent(HistoryPlayer);
    element = fixture.nativeElement;
    calculation = TestBed.inject(CalculationService) as unknown as CalculationServiceMock;
    history = TestBed.inject(CalculationHistory);
    deltaT = TestBed.inject(SimulationStore).timeStepping().deltaT;
    await fixture.whenStable();
  });

  async function record(): Promise<void> {
    for (const step of [100, 200, 300]) {
      calculation.frames.set(step, { step, temperatures: new Float32Array([step]) });
    }
    calculation.historySteps.set([100, 200, 300]);
    calculation.currentStep.set(300);
    await fixture.whenStable();
  }

  it('explains that the history fills once the calculation runs', () => {
    expect(element.textContent).toContain('Start the calculation to record it.');
    expect(element.querySelector('p-slider')).toBeNull();
  });

  it('starts on the latest result with a labelled slider', async () => {
    await record();

    expect(element.querySelector('p-slider')).toBeTruthy();
    expect(element.querySelector('[aria-label="History frame"]')).toBeTruthy();
    expect(button('Latest').getAttribute('aria-pressed')).toBe('true');
    expect(button('Next').disabled).toBe(true);
    expect(label()).toMatch(/^Latest · t = /);
  });

  it('steps back through the frames and returns to the latest', async () => {
    await record();

    await click('Previous');
    expect(history.selectedIndex()).toBe(1);
    expect(label()).toMatch(/^Frame 2 of 3 · t = /);
    expect(button('Latest').getAttribute('aria-pressed')).toBe('false');

    await click('First');
    expect(history.selectedIndex()).toBe(0);
    expect(button('First').disabled).toBe(true);
    expect(button('Previous').disabled).toBe(true);

    await click('Next');
    expect(history.selectedIndex()).toBe(1);

    await click('Latest');
    expect(history.isLive()).toBe(true);
  });

  it('shows the fire time of the frame on display', async () => {
    await record();
    await click('First');
    await fixture.whenStable();

    const seconds = Math.floor(100 * deltaT);
    const time = [Math.floor(seconds / 3600), Math.floor((seconds % 3600) / 60), seconds % 60].map((part) => String(part).padStart(2, '0')).join(':');
    expect(label()).toBe(`Frame 1 of 3 · t = ${time}`);
  });

  it('disables the slider while there is only one frame', async () => {
    calculation.historySteps.set([100]);
    await fixture.whenStable();

    const component = fixture.componentInstance as unknown as { positionControl: { disabled: boolean } };
    expect(component.positionControl.disabled).toBe(true);
  });
});
