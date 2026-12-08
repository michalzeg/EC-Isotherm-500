import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MessageService } from '@openng/optimus-ui/api';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CalculationService } from '../../../services/calculation.service';
import { CalculationServiceMock } from '../../../services/calculation.service.mock';
import { SimulationStore } from '../../../services/store/simulation-store';
import { Canvas } from '../canvas';

describe('Canvas', () => {
  let fixture: ComponentFixture<Canvas>;
  let store: SimulationStore;
  let messages: MessageService;
  let calculation: CalculationServiceMock;
  let element: HTMLElement;

  const canvas = (): HTMLCanvasElement => element.querySelector('canvas')!;
  const button = (text: string): HTMLButtonElement =>
    Array.from<HTMLButtonElement>(element.querySelectorAll('app-drawing-menu button')).find(
      (candidate) => candidate.textContent?.includes(text) || candidate.getAttribute('aria-label') === text,
    )!;
  const announcement = (): string => element.querySelector('[aria-live]')!.textContent!.trim();
  const footer = (): string => element.querySelector('section > div:last-of-type p')!.textContent!.replace(/\s+/g, ' ');

  async function click(text: string): Promise<void> {
    button(text).click();
    await fixture.whenStable();
  }

  async function press(...keys: string[]): Promise<void> {
    for (const key of keys) {
      canvas().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    }
    await fixture.whenStable();
  }

  async function pointer(type: string, clientX = 0, clientY = 0): Promise<void> {
    canvas().dispatchEvent(new PointerEvent(type, { button: 0, clientX, clientY, pointerId: 1, bubbles: true }));
    await fixture.whenStable();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [Canvas],
      providers: [MessageService, { provide: CalculationService, useClass: CalculationServiceMock }],
    });
    fixture = TestBed.createComponent(Canvas);
    element = fixture.nativeElement;
    store = TestBed.inject(SimulationStore);
    messages = TestBed.inject(MessageService);
    calculation = TestBed.inject(CalculationService) as unknown as CalculationServiceMock;
    await fixture.whenStable();
  });

  describe('mode and toolbar', () => {
    it('enables the drawing tools only in edit mode', async () => {
      expect(button('Fire-exposed edges').disabled).toBe(true);

      await click('Edit');

      expect(store.isEditing()).toBe(true);
      expect(button('Save')).toBeTruthy();
      expect(button('Cancel')).toBeTruthy();
      expect(button('Fire-exposed edges').disabled).toBe(false);
      expect(button('Draw section').disabled).toBe(true);
      expect(announcement()).toContain('Edit mode');
    });

    it('cannot enter edit mode while the calculation runs', async () => {
      calculation.status.set('running');
      await fixture.whenStable();

      expect(button('Edit').disabled).toBe(true);
      expect(element.textContent).toContain('Editing is unavailable while the calculation runs');
    });

    it('leaving edit mode deselects the tool', async () => {
      await click('Edit');
      await click('Reinforcement');
      await click('Cancel');

      expect(store.isEditing()).toBe(false);
      expect(canvas().getAttribute('role')).toBe('img');
      expect(announcement()).toBe('Changes discarded. View mode.');
    });

    it('flags unsaved changes in the mode label', async () => {
      await click('Edit');
      expect(element.textContent).toContain('Edit mode.');

      await click('Clear');
      expect(element.textContent).toContain('Edit mode, unsaved changes.');
    });

    it('cancel discards every change made since Edit', async () => {
      const saved = store.drawing();
      await click('Edit');
      store.setFireExposure(2, true);
      await click('Clear');
      await click('Cancel');

      expect(store.drawing()).toBe(saved);
      expect(store.hasSection()).toBe(true);
    });

    it('save keeps every change made since Edit', async () => {
      const toast = vi.spyOn(messages, 'add');
      await click('Edit');
      store.setFireExposure(2, true);
      store.removeBar(store.bars()[0]!.id);
      await click('Save');

      expect(store.isEditing()).toBe(false);
      expect(store.fireExposedEdges()[2]).toBe(true);
      expect(store.bars()).toHaveLength(2);
      expect(toast).toHaveBeenLastCalledWith(expect.objectContaining({ severity: 'success', detail: 'All changes were saved.' }));
      expect(announcement()).toBe('Changes saved. All changes were saved.');
    });

    it('save without changes says so', async () => {
      await click('Edit');
      await click('Save');

      expect(announcement()).toBe('Changes saved. There were no changes.');
    });

    it('save drops an unclosed section outline and warns about it', async () => {
      const toast = vi.spyOn(messages, 'add');
      await click('Edit');
      await click('Clear');
      await click('Draw section');
      await press('Enter', 'ArrowRight', 'Enter');
      await click('Save');

      expect(store.hasSection()).toBe(false);
      expect(toast).toHaveBeenLastCalledWith(expect.objectContaining({ severity: 'warn', detail: 'The unclosed section outline was not saved.' }));
    });

    it('clear removes the section and returns to no tool', async () => {
      await click('Edit');
      await click('Clear');

      expect(store.hasSection()).toBe(false);
      expect(button('Draw section').disabled).toBe(false);
      expect(announcement()).toBe('Drawing cleared.');
    });

    it('zooms the grid in and out and centres the drawing', async () => {
      expect(footer()).toContain('Grid 10 mm');

      for (let i = 0; i < 4; i += 1) {
        await click('Zoom in');
      }
      expect(footer()).toContain('Grid 5 mm');

      for (let i = 0; i < 8; i += 1) {
        await click('Zoom out');
      }
      expect(footer()).toContain('Grid 50 mm');

      await click('Center drawing');
      expect(footer()).toContain('Grid 50 mm');
    });
  });

  describe('section tool', () => {
    beforeEach(async () => {
      await click('Edit');
      await click('Clear');
      await click('Draw section');
    });

    it('makes the canvas a keyboard-operable drawing area', () => {
      expect(canvas().getAttribute('role')).toBe('application');
      expect(canvas().getAttribute('tabindex')).toBe('0');
    });

    it('draws and closes a polygon with the keyboard', async () => {
      const right = Array(10).fill('ArrowRight');
      const up = Array(10).fill('ArrowUp');
      const left = Array(10).fill('ArrowLeft');
      const down = Array(10).fill('ArrowDown');
      await press('Enter', ...right, 'Enter', ...up, 'Enter', ...left, 'Enter', ...down, 'Enter');

      expect(store.section()).toEqual([
        { x: 150, y: 300 },
        { x: 250, y: 300 },
        { x: 250, y: 400 },
        { x: 150, y: 400 },
      ]);
      expect(store.fireExposedEdges()).toEqual([false, false, false, false]);
      expect(announcement()).toBe('Section closed.');
      expect(canvas().getAttribute('role')).toBe('img');
    });

    it('removes the last vertex with Backspace and cancels with Escape', async () => {
      await press('Enter', 'ArrowRight', 'Enter');
      expect(announcement()).toBe('Vertex 2 at x 160 mm, y 300 mm.');

      await press('Backspace');
      expect(announcement()).toBe('Last vertex removed.');

      await press('Escape');
      expect(announcement()).toBe('Section drawing cancelled.');
      expect(store.hasSection()).toBe(false);
      expect(canvas().getAttribute('role')).toBe('img');
    });

    it('rejects a vertex that would make the outline cross itself', async () => {
      const add = vi.spyOn(messages, 'add');
      await press('Enter', 'ArrowRight', 'ArrowRight', 'Enter', 'ArrowUp', 'ArrowUp', 'Enter', 'ArrowLeft', 'Enter');
      await press('ArrowDown', 'ArrowDown', 'ArrowDown', 'Enter');

      expect(add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'warn' }));
      expect(announcement()).toContain('may not cross');
      expect(store.hasSection()).toBe(false);
    });

    it('adds a vertex with a click and removes it with a right-click', async () => {
      await pointer('pointerdown');
      await pointer('pointerup');
      expect(announcement()).toBe('Vertex 1 at x 150 mm, y 300 mm.');

      canvas().dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
      await fixture.whenStable();
      expect(announcement()).toBe('Last vertex removed.');
    });

    it('shows the snapped cursor coordinates', () => {
      expect(footer()).toContain('x 150 mm, y 300 mm');
    });
  });

  describe('fire-exposed edges tool', () => {
    let toast: ReturnType<typeof vi.spyOn>;

    beforeEach(async () => {
      toast = vi.spyOn(messages, 'add');
      await click('Edit');
      await click('Fire-exposed edges');
    });

    it('explains the tool and confirms every change with a toast', async () => {
      expect(toast).toHaveBeenCalledWith(expect.objectContaining({ severity: 'info', summary: 'Fire-exposed edges' }));

      await press('ArrowRight', 'Enter');

      expect(toast).toHaveBeenLastCalledWith(expect.objectContaining({ summary: 'Fire exposure removed', detail: 'Edge 1 is no longer fire-exposed.' }));
    });

    it('selects edges with arrow keys and toggles them with Enter', async () => {
      await press('ArrowRight');
      expect(announcement()).toBe('Edge 1 of 4, fire-exposed.');

      await press('Enter');
      expect(store.fireExposedEdges()[0]).toBe(false);
      expect(announcement()).toBe('Edge 1 is no longer fire-exposed.');

      await press('ArrowLeft');
      expect(announcement()).toBe('Edge 4 of 4, fire-exposed.');
      await press('ArrowDown');
      expect(announcement()).toBe('Edge 1 of 4, adiabatic.');
      await press('ArrowUp', 'ArrowUp');
      expect(announcement()).toBe('Edge 3 of 4, adiabatic.');
      await press('Enter');
      expect(store.fireExposedEdges()[2]).toBe(true);
    });

    it('starts from the last edge when going backwards, and leaves with Escape', async () => {
      await press('ArrowLeft');
      expect(announcement()).toBe('Edge 4 of 4, fire-exposed.');

      await press('Escape');
      expect(canvas().getAttribute('role')).toBe('img');
    });

    it('ignores other keys', async () => {
      await press('a', 'Enter');

      expect(store.fireExposedEdges()).toEqual([true, true, false, true]);
    });
  });

  describe('reinforcement tool', () => {
    beforeEach(async () => {
      await click('Edit');
      await click('Reinforcement');
    });

    it('shows the bar diameter selector', () => {
      expect(element.querySelector('#bar-diameter')).toBeTruthy();
    });

    it('places a bar at the cursor with Enter and removes it with Delete', async () => {
      await press('Enter');
      expect(store.bars()).toHaveLength(4);
      expect(store.bars().at(-1)).toMatchObject({ x: 150, y: 300, diameter: 20 });
      expect(announcement()).toBe('Bar 20 mm placed at x 150 mm, y 300 mm.');

      await press('Delete');
      expect(store.bars()).toHaveLength(3);
      expect(announcement()).toBe('Bar at x 150 mm, y 300 mm removed.');
    });

    it('warns when a bar would overlap another', async () => {
      const add = vi.spyOn(messages, 'add');
      await press('Enter', 'Enter');

      expect(store.bars()).toHaveLength(4);
      expect(add).toHaveBeenCalledWith(expect.objectContaining({ severity: 'warn' }));
    });

    it('places a bar with a click; dragging pans the view instead', async () => {
      await pointer('pointerdown');
      await pointer('pointerup');
      expect(store.bars().at(-1)).toMatchObject({ x: 150, y: 300 });

      await pointer('pointerdown');
      await pointer('pointermove', 80, 0);
      await pointer('pointerup', 80, 0);
      expect(store.bars()).toHaveLength(4);

      await pointer('pointerdown');
      await pointer('pointerup');
      expect(store.bars().at(-1)).toMatchObject({ x: 50, y: 300 });
    });

    it('zooms with the mouse wheel', async () => {
      canvas().dispatchEvent(new WheelEvent('wheel', { deltaY: -1000, bubbles: true, cancelable: true }));
      await fixture.whenStable();

      expect(footer()).toContain('Grid 5 mm');
    });
  });

  describe('view mode', () => {
    it('ignores keys and context menu', async () => {
      await press('Enter');
      const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      canvas().dispatchEvent(event);

      expect(event.defaultPrevented).toBe(false);
      expect(store.bars()).toHaveLength(3);
    });

    it('shows the temperature of the cell under the pointer', async () => {
      const { columns, rows } = store.gridBounds();
      calculation.temperatures.set(new Float32Array(columns * rows).fill(432));
      await pointer('pointermove');

      expect(footer()).toContain('432');
    });

    it('clears the pointer readout when the pointer leaves', async () => {
      await pointer('pointermove');
      canvas().dispatchEvent(new PointerEvent('pointerleave'));
      await fixture.whenStable();

      expect(footer()).toContain('Pointer: —');
    });
  });
});

describe('Canvas rendering', () => {
  const WIDTH = 800;
  const HEIGHT = 1200;
  const originalGetContext = HTMLCanvasElement.prototype.getContext;
  let fixture: ComponentFixture<Canvas>;
  let element: HTMLElement;
  let store: SimulationStore;
  let calculation: CalculationServiceMock;
  let messages: MessageService;
  let calls: string[];
  let texts: string[];

  const canvas = (): HTMLCanvasElement => element.querySelector('canvas')!;
  const toScreen = (x: number, y: number): [number, number] => [400 + (x - 150) * 1.6, 600 - (y - 300) * 1.6];
  const footer = (): string => element.querySelector('section > div:last-of-type p')!.textContent!.replace(/\s+/g, ' ');
  const tooltip = (): string | undefined => element.querySelector('[aria-hidden=true].pointer-events-none')?.textContent?.replace(/\s+/g, ' ').trim();
  const count = (method: string): number => calls.filter((call) => call === method).length;

  async function click(text: string): Promise<void> {
    Array.from<HTMLButtonElement>(element.querySelectorAll('app-drawing-menu button'))
      .find((candidate) => candidate.textContent?.includes(text) || candidate.getAttribute('aria-label') === text)!
      .click();
    await fixture.whenStable();
  }

  async function pointer(type: string, [clientX, clientY]: [number, number], button = 0): Promise<void> {
    canvas().dispatchEvent(new PointerEvent(type, { button, clientX, clientY, pointerId: 1, bubbles: true }));
    await fixture.whenStable();
  }

  async function rightClick([clientX, clientY]: [number, number]): Promise<void> {
    canvas().dispatchEvent(new MouseEvent('contextmenu', { clientX, clientY, bubbles: true, cancelable: true }));
    await fixture.whenStable();
  }

  async function press(...keys: string[]): Promise<void> {
    for (const key of keys) {
      canvas().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    }
    await fixture.whenStable();
  }

  beforeEach(async () => {
    calls = [];
    texts = [];
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private readonly callback: ResizeObserverCallback) {}
        observe(): void {
          this.callback([{ contentRect: { width: WIDTH, height: HEIGHT } } as ResizeObserverEntry], this as unknown as ResizeObserver);
        }
        disconnect = vi.fn();
      },
    );
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement) {
      const target: Record<string | symbol, unknown> = {
        canvas: this,
        createImageData: (width: number, height: number) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }),
        measureText: (text: string) => ({ width: text.length * 7 }),
        fillText: (text: string) => {
          texts.push(text);
        },
      };
      return new Proxy(target, {
        get: (object, property) =>
          property in object
            ? object[property]
            : () => {
                calls.push(String(property));
              },
        set: (object, property, value) => {
          object[property] = value;
          return true;
        },
      });
    } as unknown as HTMLCanvasElement['getContext'];

    TestBed.configureTestingModule({
      imports: [Canvas],
      providers: [MessageService, { provide: CalculationService, useClass: CalculationServiceMock }],
    });
    fixture = TestBed.createComponent(Canvas);
    element = fixture.nativeElement;
    store = TestBed.inject(SimulationStore);
    calculation = TestBed.inject(CalculationService) as unknown as CalculationServiceMock;
    messages = TestBed.inject(MessageService);
    await fixture.whenStable();
  });

  afterEach(() => {
    HTMLCanvasElement.prototype.getContext = originalGetContext;
    vi.unstubAllGlobals();
  });

  it('sizes the backing store to the element and fits the section with a 10 % margin', () => {
    expect(canvas().width).toBe(WIDTH * (window.devicePixelRatio || 1));
    expect(canvas().height).toBe(HEIGHT * (window.devicePixelRatio || 1));
    expect(footer()).toContain('Grid 5 mm');
  });

  it('draws the grid, the outline, the fire-exposed edges and the bars', () => {
    expect(count('fillRect')).toBeGreaterThan(0);
    expect(count('lineTo')).toBeGreaterThan(100);
    expect(count('arc')).toBe(3);
  });

  it('labels each fire-exposed edge with the current gas temperature', async () => {
    expect(texts).toEqual(['20 °C', '20 °C', '20 °C']);

    texts = [];
    calculation.currentStep.set(store.timeStepping().totalSteps);
    await fixture.whenStable();

    const expected = `${Math.round(store.gasTemperature())} °C`;
    expect(expected).toBe('945 °C');
    expect(texts).toEqual([expected, expected, expected]);
  });

  it('draws the temperature field as an image once results arrive', async () => {
    expect(count('drawImage')).toBe(0);
    const { columns, rows } = store.gridBounds();
    const values = new Float32Array(columns * rows).fill(300);
    values.fill(800, 0, columns);
    calculation.temperatures.set(values);
    await fixture.whenStable();

    expect(count('putImageData')).toBe(1);
    expect(count('drawImage')).toBeGreaterThan(0);
  });

  it('shows the temperature under the pointer in the tooltip', async () => {
    const { columns, rows } = store.gridBounds();
    calculation.temperatures.set(new Float32Array(columns * rows).fill(456));
    await pointer('pointermove', toScreen(150, 300));

    expect(tooltip()).toContain('456 °C');
    expect(tooltip()).toContain('x 150 mm, y 300 mm');
  });

  it('ignores the right mouse button for panning and clicking', async () => {
    await click('Edit');
    await click('Reinforcement');
    await pointer('pointerdown', toScreen(150, 300), 2);
    await pointer('pointerup', toScreen(150, 300), 2);

    expect(store.bars()).toHaveLength(3);
  });

  describe('fire-exposed edges with the mouse', () => {
    const bottomEdge = toScreen(150, 0);
    const rightEdge = toScreen(300, 300);

    beforeEach(async () => {
      await click('Edit');
      await click('Fire-exposed edges');
      calls = [];
    });

    it('highlights and names the edge under the pointer', async () => {
      await pointer('pointermove', rightEdge);

      expect(tooltip()).toBe('Edge 2: fire-exposed');
      expect(count('setLineDash')).toBeGreaterThan(0);

      canvas().dispatchEvent(new PointerEvent('pointerleave'));
      await fixture.whenStable();
      expect(tooltip()).toBeUndefined();
    });

    it('exposes an edge on left-click and removes the exposure on right-click', async () => {
      const toast = vi.spyOn(messages, 'add');
      await rightClick(bottomEdge);
      expect(store.fireExposedEdges()[0]).toBe(false);
      expect(toast).toHaveBeenLastCalledWith(expect.objectContaining({ summary: 'Fire exposure removed' }));

      await pointer('pointerdown', bottomEdge);
      await pointer('pointerup', bottomEdge);
      expect(store.fireExposedEdges()[0]).toBe(true);
      expect(toast).toHaveBeenLastCalledWith(expect.objectContaining({ summary: 'Fire exposure applied' }));
    });

    it('does nothing for an edge that already has the requested state, or away from edges', async () => {
      const toast = vi.spyOn(messages, 'add');
      await pointer('pointerdown', bottomEdge);
      await pointer('pointerup', bottomEdge);
      await rightClick(toScreen(150, 300));

      expect(toast).not.toHaveBeenCalled();
      expect(store.fireExposedEdges()).toEqual([true, true, false, true]);
    });
  });

  describe('section drawing', () => {
    beforeEach(async () => {
      await click('Edit');
      await click('Clear');
      await click('Draw section');
      calls = [];
    });

    it('draws the draft with a dashed preview line to the cursor', async () => {
      await press('Enter', 'ArrowRight', 'ArrowRight', 'Enter', 'ArrowUp');

      expect(count('setLineDash')).toBeGreaterThan(0);
      expect(count('arc')).toBeGreaterThanOrEqual(3);
      expect(tooltip()).toBe('x 160 mm, y 305 mm');
    });

    it('ignores a vertex placed twice on the same point', async () => {
      await press('Enter', 'Enter', 'Backspace');

      expect(element.querySelector('[aria-live]')!.textContent).toContain('Last vertex removed.');
      await press('Backspace');
      expect(store.hasSection()).toBe(false);
    });

    it('refuses to close the polygon when the closing edge would cross another edge', async () => {
      const warn = vi.spyOn(messages, 'add');
      await press('Enter', ...Array(5).fill('ArrowRight'), 'Enter', ...Array(5).fill('ArrowUp'), 'Enter');
      await press(...Array(5).fill('ArrowRight'), 'Enter', ...Array(4).fill('ArrowDown'), 'Enter');
      await press(...Array(10).fill('ArrowLeft'), 'ArrowDown', 'Enter');

      expect(warn).toHaveBeenLastCalledWith(expect.objectContaining({ detail: 'The closing edge would cross another edge.' }));
      expect(store.hasSection()).toBe(false);
    });
  });
});
