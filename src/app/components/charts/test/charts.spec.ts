import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Chart } from 'chart.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { concreteThermalConductivity, DEFAULT_CONCRETE_SETTINGS } from '../../../domain/concrete-thermal-properties';
import { FIRE_CURVES } from '../../../domain/fire-curves';
import { Charts } from '../charts';

interface Point {
  x: number;
  y: number;
}

function fakeContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const target: Record<string | symbol, unknown> = { canvas, measureText: () => ({ width: 0 }) };
  return new Proxy(target, {
    get: (object, property) => {
      if (property in object) {
        return object[property];
      }
      if (typeof property === 'symbol' || property === 'length' || /^\d+$/.test(property)) {
        return undefined;
      }
      return () => undefined;
    },
    set: (object, property, value) => {
      object[property] = value;
      return true;
    },
  }) as unknown as CanvasRenderingContext2D;
}

describe('Charts', () => {
  const originalGetContext = HTMLCanvasElement.prototype.getContext;
  let fixture: ComponentFixture<Charts>;
  let element: HTMLElement;

  const canvases = (): HTMLCanvasElement[] => Array.from(element.querySelectorAll('canvas'));
  const chart = (index: number): Chart<'line', Point[]> => Chart.getChart(canvases()[index]!) as Chart<'line', Point[]>;

  async function render(gasTemperature = 841.8, elapsedMinutes = 30): Promise<void> {
    fixture.componentRef.setInput('fireCurve', 'standard');
    fixture.componentRef.setInput('durationMinutes', 60);
    fixture.componentRef.setInput('elapsedMinutes', elapsedMinutes);
    fixture.componentRef.setInput('gasTemperature', gasTemperature);
    fixture.componentRef.setInput('concrete', DEFAULT_CONCRETE_SETTINGS);
    await fixture.whenStable();
    await fixture.whenStable();
  }

  beforeEach(() => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe = vi.fn();
        unobserve = vi.fn();
        disconnect = vi.fn();
      },
    );
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement) {
      return fakeContext(this);
    } as unknown as HTMLCanvasElement['getContext'];
    TestBed.configureTestingModule({ imports: [Charts] });
    fixture = TestBed.createComponent(Charts);
    element = fixture.nativeElement;
    document.body.appendChild(element);
  });

  afterEach(() => {
    element.remove();
    HTMLCanvasElement.prototype.getContext = originalGetContext;
    vi.unstubAllGlobals();
  });

  it('describes the current point of the fire curve', async () => {
    await render();

    expect(canvases()[0]!.getAttribute('aria-label')).toBe('Standard (ISO 834) fire curve. Gas temperature 842 °C at 30.0 min.');
  });

  it('plots the selected fire curve over the duration with a dot at the current time', async () => {
    await render();
    const [curve, dot] = chart(0).data.datasets;

    expect(chart(0).options.scales!['x']!.max).toBe(60);
    expect(curve!.data.at(-1)).toEqual({ x: 60, y: FIRE_CURVES.standard.temperature(3600) });
    expect(dot!.data).toEqual([{ x: 30, y: 841.8 }]);
  });

  it('plots each concrete property with a dot at the gas temperature', async () => {
    await render(841.8);
    const [curve, dot] = chart(1).data.datasets;

    expect(curve!.data[0]).toEqual({ x: 20, y: concreteThermalConductivity(20, 'lower') });
    expect(dot!.data).toEqual([{ x: 841.8, y: concreteThermalConductivity(841.8, 'lower') }]);
    expect(canvases()).toHaveLength(5);
  });

  it('moves the property dots as the gas temperature rises, without redrawing the curves', async () => {
    await render(841.8);
    const curveBefore = chart(1).data.datasets[0]!.data;

    fixture.componentRef.setInput('gasTemperature', 945.3);
    await fixture.whenStable();

    expect(chart(1).data.datasets[1]!.data[0]!.x).toBe(945.3);
    expect(chart(1).data.datasets[0]!.data).toBe(curveBefore);
  });

  it('redraws the curves when the concrete settings change', async () => {
    await render();
    fixture.componentRef.setInput('concrete', { ...DEFAULT_CONCRETE_SETTINGS, conductivityLimit: 'upper' });
    await fixture.whenStable();

    expect(chart(1).data.datasets[0]!.data[0]!.y).toBeCloseTo(concreteThermalConductivity(20, 'upper'), 9);
  });

  it('keeps the dot inside the 20–1200 °C property range', async () => {
    await render(1300);

    expect(chart(1).data.datasets[1]!.data[0]!.x).toBe(1200);
  });

  it('states the gas temperature and the property value at it', async () => {
    await render(841.8);

    expect(element.textContent).toContain('Current gas temperature θg = 842 °C');
    expect(canvases()[1]!.getAttribute('aria-label')).toBe(
      `Thermal conductivity λ (W/mK) as a function of temperature. At the current gas temperature of 842 °C: ${concreteThermalConductivity(841.8, 'lower').toPrecision(3)}.`,
    );
  });

  it('destroys its charts with the component', async () => {
    await render();
    const first = canvases()[0]!;

    fixture.destroy();

    expect(Chart.getChart(first)).toBeUndefined();
  });
});
