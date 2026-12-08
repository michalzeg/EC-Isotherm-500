import { DecimalPipe } from '@angular/common';
import { afterNextRender, Component, DestroyRef, effect, ElementRef, inject, Injector, input, viewChild } from '@angular/core';
import { Chart, Legend, LinearScale, LineController, LineElement, PointElement, Tooltip } from 'chart.js';
import {
  concreteDensity,
  concreteSpecificHeat,
  concreteThermalConductivity,
  concreteThermalDiffusivity,
  type ConcreteSettings,
} from '../../domain/concrete-thermal-properties';
import { FIRE_CURVES, type FireCurveId } from '../../domain/fire-curves';

Chart.register(LineController, LineElement, LinearScale, PointElement, Tooltip, Legend);

interface PropertyDefinition {
  readonly key: string;
  readonly title: string;
  readonly color: string;
  readonly value: (temperature: number, settings: ConcreteSettings) => number;
}

const SAMPLES = 120;

const PROPERTIES: readonly PropertyDefinition[] = [
  {
    key: 'conductivity',
    title: 'Thermal conductivity λ (W/mK)',
    color: '#6d28d9',
    value: (t, s) => concreteThermalConductivity(t, s.conductivityLimit),
  },
  {
    key: 'specific-heat',
    title: 'Specific heat cp (J/kgK)',
    color: '#c2410c',
    value: (t, s) => concreteSpecificHeat(t, s.moistureContent),
  },
  {
    key: 'density',
    title: 'Density ρ (kg/m³)',
    color: '#15803d',
    value: (t) => concreteDensity(t),
  },
  {
    key: 'diffusivity',
    title: 'Thermal diffusivity (10⁻⁷ m²/s)',
    color: '#0369a1',
    value: (t, s) => concreteThermalDiffusivity(t, s) * 1e7,
  },
];

const CURRENT_POINT_COLOR = '#1e293b';

function clampToPropertyRange(temperature: number): number {
  return Math.max(20, Math.min(1200, temperature));
}

@Component({
  host: { class: 'block' },
  imports: [DecimalPipe],
  selector: 'app-charts',
  templateUrl: './charts.html',
})
export class Charts {
  readonly fireCurve = input.required<FireCurveId>();
  readonly durationMinutes = input.required<number>();
  readonly elapsedMinutes = input.required<number>();
  readonly gasTemperature = input.required<number>();
  readonly concrete = input.required<ConcreteSettings>();

  protected readonly properties = PROPERTIES;
  private readonly injector = inject(Injector);
  private readonly fireCanvas = viewChild.required<ElementRef<HTMLCanvasElement>>('fireCanvas');
  private readonly propertiesContainer = viewChild.required<ElementRef<HTMLElement>>('propertiesContainer');
  private readonly charts: Chart<'line'>[] = [];

  protected fireChartLabel(): string {
    return `${FIRE_CURVES[this.fireCurve()].label} fire curve. Gas temperature ${Math.round(
      this.gasTemperature(),
    )} °C at ${this.elapsedMinutes().toFixed(1)} min.`;
  }

  protected propertyChartLabel(property: PropertyDefinition): string {
    const temperature = clampToPropertyRange(this.gasTemperature());
    const value = property.value(temperature, this.concrete());
    return `${property.title} as a function of temperature. At the current gas temperature of ${Math.round(temperature)} °C: ${value.toPrecision(3)}.`;
  }

  constructor() {
    afterNextRender(() => this.createCharts());
    inject(DestroyRef).onDestroy(() => this.charts.forEach((chart) => chart.destroy()));
  }

  private createCharts(): void {
    const fireChart = this.createChart(this.fireCanvas().nativeElement, 'Time (min)', 'Temperature (°C)');
    const canvases = Array.from(this.propertiesContainer().nativeElement.querySelectorAll('canvas'));
    const propertyCharts = canvases.map((canvas, index) => this.createChart(canvas, 'Temperature (°C)', PROPERTIES[index]!.title, false));
    if (!fireChart) {
      return;
    }

    effect(
      () => {
        const curve = FIRE_CURVES[this.fireCurve()];
        const duration = this.durationMinutes();
        fireChart.options.scales!['x']!.max = duration;
        fireChart.data.datasets = [
          {
            label: curve.label,
            data: Array.from({ length: SAMPLES + 1 }, (_, index) => {
              const minutes = (index / SAMPLES) * duration;
              return { x: minutes, y: curve.temperature(minutes * 60) };
            }),
            borderColor: '#b91c1c',
            borderWidth: 2,
            pointRadius: 0,
          },
          {
            label: 'Current time',
            data: [{ x: this.elapsedMinutes(), y: this.gasTemperature() }],
            borderColor: CURRENT_POINT_COLOR,
            backgroundColor: CURRENT_POINT_COLOR,
            pointRadius: 5,
            showLine: false,
          },
        ];
        fireChart.update('none');
      },
      { injector: this.injector },
    );

    propertyCharts.forEach((chart, index) => {
      const property = PROPERTIES[index]!;
      if (!chart) {
        return;
      }
      chart.data.datasets = [
        {
          label: property.title,
          data: [],
          borderColor: property.color,
          borderWidth: 2,
          pointRadius: 0,
        },
        {
          label: 'Current gas temperature',
          data: [],
          borderColor: CURRENT_POINT_COLOR,
          backgroundColor: CURRENT_POINT_COLOR,
          pointRadius: 5,
          pointHoverRadius: 6,
          showLine: false,
        },
      ];
    });

    effect(
      () => {
        const settings = this.concrete();
        propertyCharts.forEach((chart, index) => {
          const property = PROPERTIES[index]!;
          if (!chart) {
            return;
          }
          chart.data.datasets[0]!.data = Array.from({ length: SAMPLES + 1 }, (_, sample) => {
            const temperature = 20 + (sample / SAMPLES) * 1180;
            return { x: temperature, y: property.value(temperature, settings) };
          });
          chart.update('none');
        });
      },
      { injector: this.injector },
    );

    effect(
      () => {
        const settings = this.concrete();
        const temperature = clampToPropertyRange(this.gasTemperature());
        propertyCharts.forEach((chart, index) => {
          const property = PROPERTIES[index]!;
          if (!chart) {
            return;
          }
          chart.data.datasets[1]!.data = [{ x: temperature, y: property.value(temperature, settings) }];
          chart.update('none');
        });
      },
      { injector: this.injector },
    );
  }

  private createChart(canvas: HTMLCanvasElement, xTitle: string, yTitle: string, showLegend = true): Chart<'line'> | null {
    const context = canvas.getContext('2d');
    if (!context) {
      return null;
    }
    const chart = new Chart(context, {
      type: 'line',
      data: { datasets: [] },
      options: {
        animation: false,
        maintainAspectRatio: false,
        parsing: false,
        responsive: true,
        plugins: { legend: { display: showLegend } },
        scales: {
          x: { type: 'linear', min: 0, title: { display: true, text: xTitle } },
          y: { type: 'linear', title: { display: true, text: yTitle } },
        },
      },
    });
    this.charts.push(chart);
    return chart;
  }
}
