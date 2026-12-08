import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CalculationService } from '../../../services/calculation.service';
import { CalculationServiceMock } from '../../../services/calculation.service.mock';
import { SimulationStore } from '../../../services/store/simulation-store';
import { SimulationControls } from '../simulation-controls';

describe('SimulationControls', () => {
  let fixture: ComponentFixture<SimulationControls>;
  let store: SimulationStore;
  let calculation: CalculationServiceMock;
  let element: HTMLElement;

  const button = (label: string): HTMLButtonElement =>
    Array.from<HTMLButtonElement>(element.querySelectorAll('button')).find((candidate) => candidate.textContent?.trim() === label)!;
  const status = (): string => element.querySelector('[role=status]')!.textContent!.replace(/\s+/g, ' ').trim();

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [SimulationControls],
      providers: [{ provide: CalculationService, useClass: CalculationServiceMock }],
    });
    fixture = TestBed.createComponent(SimulationControls);
    element = fixture.nativeElement;
    store = TestBed.inject(SimulationStore);
    calculation = TestBed.inject(CalculationService) as unknown as CalculationServiceMock;
    await fixture.whenStable();
  });

  it('starts ready, with Start enabled and Reset disabled', () => {
    expect(status()).toBe('Ready · 00:00:00 · 0%');
    expect(button('Start').disabled).toBe(false);
    expect(button('Reset').disabled).toBe(true);
  });

  it('disables start and the inputs in edit mode', async () => {
    store.beginEdit();
    await fixture.whenStable();

    expect(button('Start').disabled).toBe(true);
    expect(element.textContent).toContain('Inputs are locked in edit mode');
  });

  it('toggles the run through the store and relabels the button', async () => {
    const toggle = vi.spyOn(store, 'toggleRun');
    button('Start').click();
    await fixture.whenStable();

    expect(toggle).toHaveBeenCalledOnce();
    expect(button('Pause')).toBeTruthy();
    expect(element.textContent).toContain('Inputs are locked while the calculation runs');

    button('Pause').click();
    await fixture.whenStable();

    expect(button('Resume')).toBeTruthy();
    expect(status()).toContain('Calculation paused');
  });

  it('shows elapsed time and progress', async () => {
    calculation.status.set('running');
    calculation.currentStep.set(Math.round(store.timeStepping().totalSteps / 2));
    await fixture.whenStable();

    expect(status()).toMatch(/^Calculation running · 00:30:\d\d · 50%$/);
  });

  it('resets through the store', async () => {
    calculation.status.set('completed');
    await fixture.whenStable();
    const reset = vi.spyOn(store, 'reset');

    button('Reset').click();

    expect(reset).toHaveBeenCalledOnce();
    expect(status()).toContain('Calculation complete');
  });

  it('shows the error message', async () => {
    calculation.status.set('error');
    calculation.errorMessage.set('Worker crashed');
    await fixture.whenStable();

    expect(element.querySelector('[role=alert]')?.textContent).toContain('Worker crashed');
    expect(status()).toContain('Calculation failed');
  });

  it('writes form changes to the store', async () => {
    const component = fixture.componentInstance as unknown as { settingsForm: { patchValue(value: object): void } };
    component.settingsForm.patchValue({ meshSizeMm: 10 });
    await fixture.whenStable();

    expect(store.settings().meshSizeMm).toBe(10);
  });

  it('shows the time step, step count and grid size', () => {
    const { deltaT, totalSteps } = store.timeStepping();
    const { columns, rows } = store.gridBounds();

    expect(element.textContent).toContain(`${deltaT.toFixed(2)} s`);
    expect(element.textContent).toContain(totalSteps.toLocaleString('en-US'));
    expect(element.textContent).toContain(`${columns} × ${rows} cells`);
  });
});
