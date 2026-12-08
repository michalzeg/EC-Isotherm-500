import { ComponentFixture, TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { DrawingMenu, type DrawingCommand, type DrawingTool } from '../drawing-menu';

describe('DrawingMenu', () => {
  let fixture: ComponentFixture<DrawingMenu>;
  let commands: DrawingCommand[];

  const button = (label: string): HTMLButtonElement =>
    Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button')).find(
      (candidate) => candidate.textContent?.includes(label) || candidate.getAttribute('aria-label') === label,
    )!;

  async function render(inputs: {
    isEditing?: boolean;
    canEdit?: boolean;
    hasSection?: boolean;
    hasDrawing?: boolean;
    activeTool?: DrawingTool;
  }): Promise<void> {
    fixture.componentRef.setInput('isEditing', inputs.isEditing ?? true);
    fixture.componentRef.setInput('canEdit', inputs.canEdit ?? true);
    fixture.componentRef.setInput('hasSection', inputs.hasSection ?? true);
    fixture.componentRef.setInput('hasDrawing', inputs.hasDrawing ?? true);
    fixture.componentRef.setInput('activeTool', inputs.activeTool ?? 'none');
    await fixture.whenStable();
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [DrawingMenu] });
    fixture = TestBed.createComponent(DrawingMenu);
    commands = [];
    fixture.componentInstance.menuCommand.subscribe((command) => commands.push(command));
  });

  it('selects a tool and deselects it on a second click', async () => {
    await render({});
    button('Fire-exposed edges').click();
    await render({ activeTool: 'edges' });
    button('Fire-exposed edges').click();

    expect(commands).toEqual([
      { type: 'select-tool', tool: 'edges' },
      { type: 'select-tool', tool: 'none' },
    ]);
    expect(button('Fire-exposed edges').getAttribute('aria-pressed')).toBe('true');
  });

  it('disables every tool in view mode, and edit mode while running', async () => {
    await render({ isEditing: false, canEdit: false });

    for (const label of ['Draw section', 'Fire-exposed edges', 'Reinforcement', 'Clear', 'Edit']) {
      expect(button(label).disabled).toBe(true);
    }
  });

  it('allows drawing a section only when there is none', async () => {
    await render({ hasSection: false, hasDrawing: false });

    expect(button('Draw section').disabled).toBe(false);
    expect(button('Fire-exposed edges').disabled).toBe(true);
    expect(button('Reinforcement').disabled).toBe(true);
    expect(button('Clear').disabled).toBe(true);
  });

  it('shows Edit in view mode and Save with Cancel while editing', async () => {
    await render({ isEditing: false });
    expect(button('Edit')).toBeTruthy();
    expect(button('Save')).toBeUndefined();
    expect(button('Cancel')).toBeUndefined();

    await render({ isEditing: true });
    expect(button('Edit')).toBeUndefined();
    expect(button('Save').disabled).toBe(false);
    expect(button('Cancel').disabled).toBe(false);
  });

  it('emits edit, save and cancel commands', async () => {
    await render({ isEditing: false });
    button('Edit').click();
    await render({ isEditing: true });
    button('Save').click();
    button('Cancel').click();

    expect(commands).toEqual([{ type: 'edit' }, { type: 'save' }, { type: 'cancel' }]);
  });

  it('moves focus to the button that replaces the clicked Edit, Save or Cancel', async () => {
    fixture.nativeElement.ownerDocument.body.appendChild(fixture.nativeElement);
    await render({ isEditing: false });
    button('Edit').click();
    await render({ isEditing: true });
    expect(document.activeElement).toBe(button('Save'));

    button('Cancel').click();
    await render({ isEditing: false });
    expect(document.activeElement).toBe(button('Edit'));
  });

  it('does not steal focus when the mode changes without a toolbar click', async () => {
    await render({ isEditing: false });
    await render({ isEditing: true });

    expect(document.activeElement).not.toBe(button('Save'));
  });

  it('emits clear, zoom and centre commands', async () => {
    await render({});
    for (const label of ['Clear', 'Zoom in', 'Zoom out', 'Center drawing']) {
      button(label).click();
    }

    expect(commands).toEqual([{ type: 'clear' }, { type: 'zoom', factor: 1.25 }, { type: 'zoom', factor: 0.8 }, { type: 'center' }]);
  });

  it('shows the bar diameter only for the reinforcement tool, synced with the model', async () => {
    await render({});
    expect(fixture.nativeElement.querySelector('#bar-diameter')).toBeNull();

    fixture.componentRef.setInput('barDiameter', 25);
    await render({ activeTool: 'bars' });

    expect(fixture.nativeElement.querySelector('#bar-diameter')).toBeTruthy();
    expect(fixture.nativeElement.textContent).toContain('25 mm');
  });

  it('writes the selected diameter back to the model', async () => {
    await render({ activeTool: 'bars' });
    const component = fixture.componentInstance as unknown as { diameterControl: { setValue(value: number): void } };

    component.diameterControl.setValue(32);

    expect(fixture.componentInstance.barDiameter()).toBe(32);
  });
});
