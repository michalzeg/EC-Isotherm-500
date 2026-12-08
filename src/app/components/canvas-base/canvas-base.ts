import { DOCUMENT } from '@angular/common';
import { afterNextRender, DestroyRef, Directive, effect, ElementRef, inject, signal, viewChild } from '@angular/core';
import type { SectionPoint } from '../../models/section-point';
import { FIT_MARGIN, MAX_SCALE, MIN_SCALE } from '../canvas/defaults';
import { screenToWorld, worldToScreen, type CanvasSize, type ViewState } from './view-transform';

export type { CanvasSize, ViewState } from './view-transform';

export interface PointerState {
  readonly screen: SectionPoint;
  readonly world: SectionPoint;
}

export interface StrokeStyle {
  readonly color: string;
  readonly width: number;
  readonly dash?: readonly number[];
}

export interface LabelStyle {
  readonly color: string;
  readonly background: string;
  readonly border: string;
  readonly fontSize: number;
}

const LABEL_PADDING = { x: 5, y: 3 } as const;

export interface CircleStyle {
  readonly fill?: string;
  readonly stroke?: StrokeStyle;
}

@Directive()
export abstract class CanvasBase {
  protected readonly document = inject(DOCUMENT);
  protected readonly destroyRef = inject(DestroyRef);
  protected readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');
  protected readonly container = viewChild<ElementRef<HTMLElement>>('canvasContainer');

  protected readonly size = signal<CanvasSize>({ width: 0, height: 0 });
  protected readonly view = signal<ViewState>({ center: { x: 0, y: 0 }, scale: 1 });

  constructor() {
    effect(() => this.render());
    afterNextRender(() => this.observeSize());
  }

  protected abstract draw(context: CanvasRenderingContext2D, size: CanvasSize): void;

  protected onFirstResize?(): void;

  protected toWorld(screen: SectionPoint): SectionPoint {
    return screenToWorld(screen, this.size(), this.view());
  }

  protected toScreen(point: SectionPoint): SectionPoint {
    return worldToScreen(point, this.size(), this.view());
  }

  protected pointerState(event: MouseEvent): PointerState {
    const box = this.canvas()?.nativeElement.getBoundingClientRect();
    const screen = { x: event.clientX - (box?.left ?? 0), y: event.clientY - (box?.top ?? 0) };
    return { screen, world: this.toWorld(screen) };
  }

  protected zoomAt(anchor: SectionPoint, factor: number): void {
    this.view.update(({ center, scale }) => {
      const nextScale = Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale * factor));
      const ratio = scale / nextScale;
      return {
        scale: nextScale,
        center: {
          x: anchor.x - (anchor.x - center.x) * ratio,
          y: anchor.y - (anchor.y - center.y) * ratio,
        },
      };
    });
  }

  protected fitToPoints(points: readonly SectionPoint[]): void {
    const { width, height } = this.size();
    if (width === 0 || height === 0) {
      return;
    }
    if (points.length === 0) {
      this.view.set({ center: { x: 0, y: 0 }, scale: this.view().scale });
      return;
    }
    const xs = points.map((point) => point.x);
    const ys = points.map((point) => point.y);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const usable = 1 - 2 * FIT_MARGIN;
    const scale = Math.min((usable * width) / Math.max(maxX - minX, 1), (usable * height) / Math.max(maxY - minY, 1));
    this.view.set({
      center: { x: (minX + maxX) / 2, y: (minY + maxY) / 2 },
      scale: Math.max(MIN_SCALE, Math.min(MAX_SCALE, scale)),
    });
  }

  protected drawLine(context: CanvasRenderingContext2D, from: SectionPoint, to: SectionPoint, style: StrokeStyle): void {
    this.drawPolyline(context, [from, to], style);
  }

  protected drawPolyline(context: CanvasRenderingContext2D, points: readonly SectionPoint[], style: StrokeStyle): void {
    this.strokePath(context, points, style, false);
  }

  protected drawPolygon(context: CanvasRenderingContext2D, points: readonly SectionPoint[], style: StrokeStyle): void {
    this.strokePath(context, points, style, points.length > 2);
  }

  protected drawCircle(context: CanvasRenderingContext2D, center: SectionPoint, radius: number, style: CircleStyle): void {
    const p = this.toScreen(center);
    context.beginPath();
    context.arc(p.x, p.y, radius, 0, Math.PI * 2);
    if (style.fill) {
      context.fillStyle = style.fill;
      context.fill();
    }
    if (style.stroke) {
      this.applyStroke(context, style.stroke);
      context.stroke();
      this.resetDash(context, style.stroke);
    }
  }

  protected drawLabel(context: CanvasRenderingContext2D, anchor: SectionPoint, text: string, style: LabelStyle, direction: SectionPoint, gap: number): void {
    context.font = `600 ${style.fontSize}px system-ui, sans-serif`;
    const halfWidth = context.measureText(text).width / 2 + LABEL_PADDING.x;
    const halfHeight = style.fontSize / 2 + LABEL_PADDING.y;
    const dx = direction.x;
    const dy = -direction.y;
    const distance = dx === 0 && dy === 0 ? 0 : gap + halfWidth * Math.abs(dx) + halfHeight * Math.abs(dy);
    const point = this.toScreen(anchor);
    const x = point.x + dx * distance;
    const y = point.y + dy * distance;
    context.fillStyle = style.background;
    context.fillRect(x - halfWidth, y - halfHeight, halfWidth * 2, halfHeight * 2);
    context.strokeStyle = style.border;
    context.lineWidth = 1;
    context.strokeRect(x - halfWidth, y - halfHeight, halfWidth * 2, halfHeight * 2);
    context.fillStyle = style.color;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(text, x, y);
  }

  protected drawGrid(context: CanvasRenderingContext2D, spacing: number, color: string): void {
    const { width, height } = this.size();
    const topLeft = this.toWorld({ x: 0, y: 0 });
    const bottomRight = this.toWorld({ x: width, y: height });
    context.strokeStyle = color;
    context.lineWidth = 1;
    context.beginPath();
    for (let x = Math.ceil(topLeft.x / spacing) * spacing; x <= bottomRight.x; x += spacing) {
      const px = Math.round(this.toScreen({ x, y: 0 }).x) + 0.5;
      context.moveTo(px, 0);
      context.lineTo(px, height);
    }
    for (let y = Math.ceil(bottomRight.y / spacing) * spacing; y <= topLeft.y; y += spacing) {
      const py = Math.round(this.toScreen({ x: 0, y }).y) + 0.5;
      context.moveTo(0, py);
      context.lineTo(width, py);
    }
    context.stroke();
  }

  protected static drawArrow(context: CanvasRenderingContext2D, from: SectionPoint, to: SectionPoint, color: string): void {
    const angle = Math.atan2(to.y - from.y, to.x - from.x);
    context.strokeStyle = color;
    context.beginPath();
    context.moveTo(from.x, from.y);
    context.lineTo(to.x, to.y);
    context.lineTo(to.x - 10 * Math.cos(angle - 0.5), to.y - 10 * Math.sin(angle - 0.5));
    context.moveTo(to.x, to.y);
    context.lineTo(to.x - 10 * Math.cos(angle + 0.5), to.y - 10 * Math.sin(angle + 0.5));
    context.stroke();
  }

  private strokePath(context: CanvasRenderingContext2D, points: readonly SectionPoint[], style: StrokeStyle, close: boolean): void {
    if (points.length === 0) {
      return;
    }
    this.applyStroke(context, style);
    context.lineJoin = 'round';
    context.beginPath();
    points.forEach((point, index) => {
      const p = this.toScreen(point);
      if (index === 0) {
        context.moveTo(p.x, p.y);
      } else {
        context.lineTo(p.x, p.y);
      }
    });
    if (close) {
      context.closePath();
    }
    context.stroke();
    this.resetDash(context, style);
  }

  private applyStroke(context: CanvasRenderingContext2D, style: StrokeStyle): void {
    context.strokeStyle = style.color;
    context.lineWidth = style.width;
    if (style.dash) {
      context.setLineDash([...style.dash]);
    }
  }

  private resetDash(context: CanvasRenderingContext2D, style: StrokeStyle): void {
    if (style.dash) {
      context.setLineDash([]);
    }
  }

  private render(): void {
    const canvas = this.canvas()?.nativeElement;
    const size = this.size();
    if (!canvas || size.width === 0 || size.height === 0) {
      return;
    }
    const ratio = this.document.defaultView?.devicePixelRatio ?? 1;
    const pixelWidth = Math.round(size.width * ratio);
    const pixelHeight = Math.round(size.height * ratio);
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
    }
    const context = canvas.getContext('2d');
    if (!context) {
      return;
    }
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.draw(context, size);
  }

  private observeSize(): void {
    const container = this.container()?.nativeElement;
    if (!container || typeof ResizeObserver === 'undefined') {
      return;
    }
    let hasResized = false;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) {
        return;
      }
      this.size.set({ width: entry.contentRect.width, height: entry.contentRect.height });
      if (!hasResized) {
        hasResized = true;
        this.onFirstResize?.();
      }
    });
    observer.observe(container);
    this.destroyRef.onDestroy(() => observer.disconnect());
  }
}
