import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { CalculationService } from '../../../services/calculation.service';
import { CalculationServiceMock } from '../../../services/calculation.service.mock';
import { SimulationStore } from '../../../services/store/simulation-store';
import { Results } from '../results';

describe('Results', () => {
  let fixture: ComponentFixture<Results>;
  let store: SimulationStore;
  let calculation: CalculationServiceMock;
  let element: HTMLElement;

  const text = (): string => element.textContent!.replace(/\s+/g, ' ');
  const rows = (): string[] =>
    Array.from(element.querySelectorAll('tbody tr'), (row) => Array.from(row.children, (cell) => cell.textContent!.replace(/\s+/g, ' ').trim()).join(' | '));
  const value = (term: string): string => {
    const dt = Array.from(element.querySelectorAll('dt')).find((candidate) => candidate.textContent!.replace(/\s+/g, ' ').includes(term));
    return dt!.nextElementSibling!.textContent!.replace(/\s+/g, ' ').trim();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [Results],
      providers: [{ provide: CalculationService, useClass: CalculationServiceMock }],
    });
    fixture = TestBed.createComponent(Results);
    element = fixture.nativeElement;
    store = TestBed.inject(SimulationStore);
    calculation = TestBed.inject(CalculationService) as unknown as CalculationServiceMock;
    await fixture.whenStable();
  });

  async function setField(): Promise<void> {
    const { columns, rows: gridRows } = store.gridBounds();
    const values = new Float32Array(columns * gridRows).fill(300);
    values.fill(700, 0, columns * (20 / store.settings().meshSizeMm));
    calculation.currentStep.set(store.timeStepping().totalSteps);
    calculation.temperatures.set(values);
    await fixture.whenStable();
  }

  it('asks to start the calculation while there are no results', () => {
    expect(text()).toContain('Start the calculation to see the reduced section.');
    expect(text()).toContain('Results at 0 min');
  });

  it('lists every bar without a temperature before the calculation', () => {
    expect(rows()).toEqual(['1 | 50, 50 | 20 | — | —', '2 | 150, 50 | 20 | — | —', '3 | 250, 50 | 20 | — | —']);
  });

  it('shows the section and effective area once results arrive', async () => {
    await setField();

    expect(text()).toContain('Results at 60 min');
    expect(value('Section area')).toBe('1,800 cm²');
    expect(value('Area ≤ 500 °C')).toBe('1,740 cm² (97%)');
    expect(value('Maximum concrete temperature')).toBe('700 °C');
  });

  it('shows bar temperatures and k_s(θ)', async () => {
    await setField();

    expect(rows()[0]).toBe('1 | 50, 50 | 20 | 300 | 1.00');
  });

  it('reports no effective area when all concrete is above 500 °C', async () => {
    const { columns, rows: gridRows } = store.gridBounds();
    calculation.temperatures.set(new Float32Array(columns * gridRows).fill(800));
    await fixture.whenStable();

    expect(value('Area ≤ 500 °C')).toBe('0 cm² (0%)');
  });

  it('explains how to add bars when there are none', async () => {
    store.beginEdit();
    store.clearDrawing();
    store.saveEdit();
    await fixture.whenStable();

    expect(rows()).toEqual(['No bars. Use Edit → Reinforcement to place bars, then Save.']);
  });
});
