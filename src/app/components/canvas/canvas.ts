import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { MessageService } from '@openng/optimus-ui/api';
import { SimulationStore } from '../../services/store/simulation-store';
import type { SectionPoint } from '../../models/section-point';
import { closestSegmentIndex } from '../../shared/closest-segment-index';
import { createsSelfIntersection } from '../../shared/creates-self-intersection';
import { CanvasBase, type CanvasSize, type PointerState, type StrokeStyle } from '../canvas-base/canvas-base';
import * as derive from './computed';
import { COLORS, EDGE_PICK_DISTANCE_PX, PAN_THRESHOLD_PX, TOOL_HINTS } from './defaults';
import { DrawingMenu, type DrawingCommand, type DrawingTool } from './drawing-menu/drawing-menu';

interface PanStart {
  readonly x: number;
  readonly y: number;
  readonly center: SectionPoint;
}

@Component({
  host: { class: 'block h-full min-h-0 min-w-0' },
  imports: [DecimalPipe, DrawingMenu],
  selector: 'app-canvas',
  templateUrl: './canvas.html',
})
export class Canvas extends CanvasBase {
  protected readonly store = inject(SimulationStore);
  private readonly messages = inject(MessageService);

  protected readonly tool = signal<DrawingTool>('none');
  protected readonly barDiameter = signal(20);
  protected readonly draft = signal<readonly SectionPoint[]>([]);
  protected readonly cursor = signal<SectionPoint | null>(null);
  protected readonly activeEdge = signal<number | null>(null);
  protected readonly announcement = signal('');
  private readonly pointer = signal<PointerState | null>(null);
  private panStart: PanStart | null = null;
  private hasPanned = false;

  protected readonly hint = computed(() => TOOL_HINTS[this.tool()]);
  protected readonly modeLabel = computed(() => derive.modeLabel(this.store.isEditing(), this.store.hasUnsavedChanges()));
  protected readonly hasDrawing = computed(() => this.store.hasSection() || this.draft().length > 0);
  protected readonly gridSpacing = computed(() => derive.gridSpacing(this.store.settings().meshSizeMm, this.view().scale));

  protected readonly tooltip = computed(() =>
    derive.tooltip({
      tool: this.tool(),
      cursor: this.cursor(),
      pointer: this.pointer(),
      activeEdge: this.activeEdge(),
      fireExposedEdges: this.store.fireExposedEdges(),
      field: this.store.temperatureField(),
      size: this.size(),
      view: this.view(),
    }),
  );

  private readonly fireEdgeLabels = computed(() => derive.fireEdgeLabels(this.store.section(), this.store.fireExposedEdges(), this.store.gasTemperature()));
  private readonly heatmap = computed(() => derive.heatmapImage(this.store.temperatureField(), this.document));

  constructor() {
    super();
    this.view.set({ center: { x: 150, y: 300 }, scale: 0.8 });
  }

  protected handleCommand(command: DrawingCommand): void {
    switch (command.type) {
      case 'edit':
        this.beginEdit();
        break;
      case 'save':
        this.saveEdit();
        break;
      case 'cancel':
        this.cancelEdit();
        break;
      case 'select-tool':
        this.selectTool(command.tool);
        break;
      case 'clear':
        this.draft.set([]);
        this.store.clearDrawing();
        this.selectTool('none');
        this.announce('Drawing cleared.');
        break;
      case 'zoom':
        this.zoomAt(this.view().center, command.factor);
        break;
      case 'center':
        this.fitDrawing();
        break;
    }
  }

  protected handlePointerDown(event: PointerEvent): void {
    if (event.button !== 0) {
      return;
    }
    this.canvas()?.nativeElement.setPointerCapture?.(event.pointerId);
    this.panStart = { x: event.clientX, y: event.clientY, center: this.view().center };
    this.hasPanned = false;
  }

  protected handlePointerMove(event: PointerEvent): void {
    if (this.panStart) {
      const dx = event.clientX - this.panStart.x;
      const dy = event.clientY - this.panStart.y;
      if (this.hasPanned || Math.hypot(dx, dy) > PAN_THRESHOLD_PX) {
        this.hasPanned = true;
        const scale = this.view().scale;
        this.view.update((view) => ({
          ...view,
          center: {
            x: this.panStart!.center.x - dx / scale,
            y: this.panStart!.center.y + dy / scale,
          },
        }));
      }
    }
    const state = this.pointerState(event);
    this.pointer.set(state);
    this.trackCursor(state.world);
  }

  protected handlePointerUp(event: PointerEvent): void {
    const wasClick = this.panStart !== null && !this.hasPanned && event.button === 0;
    this.panStart = null;
    if (wasClick) {
      this.primaryAction(this.pointerState(event).world);
    }
  }

  protected handlePointerLeave(): void {
    if (!this.panStart) {
      this.pointer.set(null);
      if (this.tool() === 'edges') {
        this.activeEdge.set(null);
      }
    }
  }

  protected handleContextMenu(event: MouseEvent): void {
    if (this.tool() === 'none') {
      return;
    }
    event.preventDefault();
    this.secondaryAction(this.pointerState(event).world);
  }

  protected handleWheel(event: WheelEvent): void {
    event.preventDefault();
    this.zoomAt(this.pointerState(event).world, Math.exp(-event.deltaY * 0.0015));
  }

  protected handleKeydown(event: KeyboardEvent): void {
    const tool = this.tool();
    if (tool === 'none') {
      return;
    }
    if (tool === 'edges') {
      this.handleEdgeKey(event);
      return;
    }
    const step = this.gridSpacing();
    const moves: Readonly<Record<string, SectionPoint>> = {
      ArrowLeft: { x: -step, y: 0 },
      ArrowRight: { x: step, y: 0 },
      ArrowUp: { x: 0, y: step },
      ArrowDown: { x: 0, y: -step },
    };
    const move = moves[event.key];
    const cursor = this.cursor() ?? this.snap(this.view().center);
    if (move) {
      event.preventDefault();
      this.cursor.set({ x: cursor.x + move.x, y: cursor.y + move.y });
      return;
    }
    switch (event.key) {
      case 'Enter':
      case ' ':
        event.preventDefault();
        this.cursor.set(cursor);
        this.primaryAction(cursor);
        break;
      case 'Backspace':
      case 'Delete':
        event.preventDefault();
        this.secondaryAction(cursor);
        break;
      case 'Escape':
        event.preventDefault();
        if (tool === 'section') {
          this.draft.set([]);
          this.announce('Section drawing cancelled.');
        }
        this.selectTool('none');
        break;
    }
  }

  private handleEdgeKey(event: KeyboardEvent): void {
    const count = this.store.section().length;
    if (count === 0) {
      return;
    }
    const current = this.activeEdge();
    let next: number;
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      next = current === null ? 0 : (current + 1) % count;
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      next = current === null ? count - 1 : (current - 1 + count) % count;
    } else if ((event.key === 'Enter' || event.key === ' ') && current !== null) {
      event.preventDefault();
      this.setFireExposure(current, !this.store.fireExposedEdges()[current]);
      return;
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.selectTool('none');
      return;
    } else {
      return;
    }
    event.preventDefault();
    this.activeEdge.set(next);
    this.announce(`Edge ${next + 1} of ${count}, ${this.store.fireExposedEdges()[next] ? 'fire-exposed' : 'adiabatic'}.`);
  }

  private beginEdit(): void {
    if (this.store.beginEdit()) {
      this.announce('Edit mode. Save keeps all changes, Cancel discards them. Calculation inputs are locked until then.');
    }
  }

  private saveEdit(): void {
    const droppedOutline = this.draft().length > 0;
    const hadChanges = this.store.hasUnsavedChanges();
    this.leaveEditTool();
    if (!this.store.saveEdit()) {
      return;
    }
    const detail = droppedOutline ? 'The unclosed section outline was not saved.' : hadChanges ? 'All changes were saved.' : 'There were no changes.';
    this.messages.add({ severity: droppedOutline ? 'warn' : 'success', summary: 'Drawing saved', detail });
    this.announce(`Changes saved. ${detail}`);
  }

  private cancelEdit(): void {
    this.leaveEditTool();
    if (this.store.cancelEdit()) {
      this.announce('Changes discarded. View mode.');
    }
  }

  private leaveEditTool(): void {
    this.draft.set([]);
    this.selectTool('none');
  }

  private selectTool(tool: DrawingTool): void {
    this.tool.set(tool);
    this.activeEdge.set(null);
    this.cursor.set(tool === 'section' || tool === 'bars' ? this.snap(this.view().center) : null);
    if (tool !== 'section') {
      this.draft.set([]);
    }
    if (tool === 'edges') {
      this.messages.add({
        severity: 'info',
        summary: 'Fire-exposed edges',
        detail: 'Left-click exposes an edge, right-click removes the exposure.',
      });
    }
    if (tool !== 'none') {
      queueMicrotask(() => this.canvas()?.nativeElement.focus());
    }
  }

  private primaryAction(point: SectionPoint): void {
    switch (this.tool()) {
      case 'section':
        this.addVertex(this.snap(point));
        break;
      case 'edges': {
        const edge = this.edgeAt(point);
        if (edge !== null) {
          this.setFireExposure(edge, true);
        }
        break;
      }
      case 'bars':
        this.addBar(this.snap(point));
        break;
      case 'none':
        break;
    }
  }

  private secondaryAction(point: SectionPoint): void {
    switch (this.tool()) {
      case 'section':
        if (this.draft().length > 0) {
          this.draft.update((points) => points.slice(0, -1));
          this.announce('Last vertex removed.');
        }
        break;
      case 'edges': {
        const edge = this.edgeAt(point);
        if (edge !== null) {
          this.setFireExposure(edge, false);
        }
        break;
      }
      case 'bars': {
        const bar = this.store
          .bars()
          .find(
            (candidate) =>
              Math.hypot(candidate.x - point.x, candidate.y - point.y) <= Math.max(candidate.diameter / 2, EDGE_PICK_DISTANCE_PX / this.view().scale),
          );
        if (bar) {
          this.store.removeBar(bar.id);
          this.announce(`Bar at x ${bar.x} mm, y ${bar.y} mm removed.`);
        }
        break;
      }
      case 'none':
        break;
    }
  }

  private addVertex(point: SectionPoint): void {
    const draft = this.draft();
    const first = draft[0];
    if (draft.length >= 3 && first && first.x === point.x && first.y === point.y) {
      if (createsSelfIntersection(draft, point, true)) {
        this.warn('The closing edge would cross another edge.');
        return;
      }
      this.store.applySection(draft);
      this.draft.set([]);
      this.selectTool('none');
      this.fitDrawing();
      this.messages.add({
        severity: 'success',
        summary: 'Section created',
        detail: `${draft.length} vertices. Select the fire-exposed edges next.`,
      });
      this.announce('Section closed.');
      return;
    }
    const last = draft.at(-1);
    if (last && last.x === point.x && last.y === point.y) {
      return;
    }
    if (createsSelfIntersection(draft, point)) {
      this.warn('A section edge may not cross or overlap another edge.');
      return;
    }
    this.draft.set([...draft, point]);
    this.announce(`Vertex ${draft.length + 1} at x ${point.x} mm, y ${point.y} mm.`);
  }

  private addBar(point: SectionPoint): void {
    const diameter = this.barDiameter();
    const placement = this.store.addBar(point, diameter);
    if (placement.type === 'placed') {
      this.announce(`Bar ${diameter} mm placed at x ${point.x} mm, y ${point.y} mm.`);
    } else {
      this.warn(derive.barPlacementMessage(placement, point, diameter));
    }
  }

  private setFireExposure(edge: number, isFireExposed: boolean): void {
    if (!this.store.setFireExposure(edge, isFireExposed)) {
      return;
    }
    const detail = `Edge ${edge + 1} ${isFireExposed ? 'is now fire-exposed' : 'is no longer fire-exposed'}.`;
    this.messages.add({
      severity: isFireExposed ? 'success' : 'info',
      summary: isFireExposed ? 'Fire exposure applied' : 'Fire exposure removed',
      detail,
    });
    this.announce(detail);
  }

  private warn(detail: string): void {
    this.messages.add({ severity: 'warn', summary: 'Not allowed', detail });
    this.announce(detail);
  }

  private announce(message: string): void {
    this.announcement.set(message);
  }

  private trackCursor(world: SectionPoint): void {
    const tool = this.tool();
    if (tool === 'section' || tool === 'bars') {
      this.cursor.set(this.snap(world));
    } else if (tool === 'edges') {
      this.activeEdge.set(this.edgeAt(world));
    }
  }

  private edgeAt(point: SectionPoint): number | null {
    return closestSegmentIndex(point, this.store.section(), EDGE_PICK_DISTANCE_PX / this.view().scale);
  }

  private snap(point: SectionPoint): SectionPoint {
    const spacing = this.gridSpacing();
    return {
      x: Math.round(point.x / spacing) * spacing,
      y: Math.round(point.y / spacing) * spacing,
    };
  }

  private fitDrawing(): void {
    this.fitToPoints(this.store.hasSection() ? this.store.section() : this.draft());
  }

  protected override onFirstResize(): void {
    this.fitDrawing();
  }

  protected draw(context: CanvasRenderingContext2D, { width, height }: CanvasSize): void {
    context.fillStyle = COLORS.background;
    context.fillRect(0, 0, width, height);
    this.drawGrid(context, this.gridSpacing(), COLORS.grid);
    this.drawAxes(context, width, height);
    this.drawHeatmap(context);
    this.drawPolygon(context, this.store.section(), { color: COLORS.outline, width: 2 });
    this.store.fireExposedEdges().forEach((exposed, index) => {
      if (exposed) {
        this.drawEdge(context, index, { color: COLORS.fireEdge, width: 5 });
      }
    });
    const activeEdge = this.activeEdge();
    if (this.tool() === 'edges' && activeEdge !== null) {
      this.drawEdge(context, activeEdge, { color: COLORS.activeEdge, width: 4, dash: [8, 4] });
    }
    this.drawBars(context);
    this.drawFireEdgeLabels(context);
    this.drawDraft(context);
  }

  private drawFireEdgeLabels(context: CanvasRenderingContext2D): void {
    const style = { color: COLORS.fireLabel, background: COLORS.fireLabelBackground, border: COLORS.fireEdge, fontSize: 12 };
    for (const label of this.fireEdgeLabels()) {
      this.drawLabel(context, label.anchor, label.text, style, label.direction, 8);
    }
  }

  private drawHeatmap(context: CanvasRenderingContext2D): void {
    const image = this.heatmap();
    const field = this.store.temperatureField();
    if (!image || !field) {
      return;
    }
    const { minX, minY, columns, rows } = field.bounds;
    const mesh = field.meshSize;
    const topLeft = this.toScreen({ x: minX * mesh, y: (minY + rows) * mesh });
    const scale = this.view().scale;
    context.imageSmoothingEnabled = false;
    context.drawImage(image, topLeft.x, topLeft.y, columns * mesh * scale, rows * mesh * scale);
  }

  private drawAxes(context: CanvasRenderingContext2D, width: number, height: number): void {
    const origin = this.toScreen({ x: 0, y: 0 });
    const axisLength = Math.min(width, height) * 0.1;
    context.lineWidth = 2;
    Canvas.drawArrow(context, origin, { x: origin.x + axisLength, y: origin.y }, COLORS.xAxis);
    Canvas.drawArrow(context, origin, { x: origin.x, y: origin.y - axisLength }, COLORS.yAxis);
  }

  private drawBars(context: CanvasRenderingContext2D): void {
    const scale = this.view().scale;
    for (const bar of this.store.bars()) {
      this.drawCircle(context, bar, Math.max(3, (bar.diameter / 2) * scale), { fill: COLORS.bar, stroke: { color: COLORS.barStroke, width: 1.5 } });
    }
  }

  private drawDraft(context: CanvasRenderingContext2D): void {
    const tool = this.tool();
    const cursor = this.cursor();
    const draft = this.draft();
    if (tool === 'section') {
      this.drawPolyline(context, draft, { color: COLORS.draft, width: 3 });
      const last = draft.at(-1);
      if (last && cursor) {
        this.drawLine(context, last, cursor, { color: COLORS.draft, width: 2, dash: [6, 4] });
      }
      draft.forEach((point, index) => this.drawCircle(context, point, index === 0 ? 6 : 4, { fill: COLORS.draft }));
    }
    if ((tool === 'section' || tool === 'bars') && cursor) {
      const radius = tool === 'bars' ? Math.max(3, (this.barDiameter() / 2) * this.view().scale) : 6;
      this.drawCircle(context, cursor, radius, { stroke: { color: COLORS.draft, width: 2 } });
    }
  }

  private drawEdge(context: CanvasRenderingContext2D, index: number, style: StrokeStyle): void {
    const points = this.store.section();
    const start = points[index];
    const end = points[(index + 1) % points.length];
    if (start && end) {
      this.drawLine(context, start, end, style);
    }
  }
}
