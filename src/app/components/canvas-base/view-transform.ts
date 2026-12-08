import type { SectionPoint } from '../../models/section-point';

export interface ViewState {
  readonly center: SectionPoint;
  readonly scale: number;
}

export interface CanvasSize {
  readonly width: number;
  readonly height: number;
}

export function screenToWorld(screen: SectionPoint, size: CanvasSize, view: ViewState): SectionPoint {
  return {
    x: view.center.x + (screen.x - size.width / 2) / view.scale,
    y: view.center.y - (screen.y - size.height / 2) / view.scale,
  };
}

export function worldToScreen(point: SectionPoint, size: CanvasSize, view: ViewState): SectionPoint {
  return {
    x: size.width / 2 + (point.x - view.center.x) * view.scale,
    y: size.height / 2 - (point.y - view.center.y) * view.scale,
  };
}
