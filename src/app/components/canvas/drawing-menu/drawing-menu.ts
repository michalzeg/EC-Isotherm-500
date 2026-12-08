import { afterRenderEffect, Component, effect, ElementRef, input, model, output, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ButtonDirective, ButtonLabel } from '@openng/optimus-ui/button';
import { Select } from '@openng/optimus-ui/select';
import { Toolbar } from '@openng/optimus-ui/toolbar';
import { Tooltip } from '@openng/optimus-ui/tooltip';
import { BARS_ICON, CANCEL_ICON, CENTER_ICON, CLEAR_ICON, EDGES_ICON, EDIT_ICON, SAVE_ICON, SECTION_ICON, ZOOM_IN_ICON, ZOOM_OUT_ICON } from './icons/icons';

export type DrawingTool = 'none' | 'section' | 'edges' | 'bars';

export type EditCommand = 'edit' | 'save' | 'cancel';

export type DrawingCommand =
  | { readonly type: EditCommand }
  | { readonly type: 'select-tool'; readonly tool: DrawingTool }
  | { readonly type: 'clear' }
  | { readonly type: 'zoom'; readonly factor: number }
  | { readonly type: 'center' };

interface ToolButton {
  readonly tool: Exclude<DrawingTool, 'none'>;
  readonly label: string;
  readonly icon: string;
}

@Component({
  imports: [ButtonDirective, ButtonLabel, ReactiveFormsModule, Select, Toolbar, Tooltip],
  selector: 'app-drawing-menu',
  templateUrl: './drawing-menu.html',
})
export class DrawingMenu {
  readonly isEditing = input.required<boolean>();
  readonly canEdit = input.required<boolean>();
  readonly hasSection = input.required<boolean>();
  readonly hasDrawing = input.required<boolean>();
  readonly activeTool = input.required<DrawingTool>();
  readonly barDiameter = model(20);
  readonly menuCommand = output<DrawingCommand>();

  protected readonly icons = { edit: EDIT_ICON, save: SAVE_ICON, cancel: CANCEL_ICON, clear: CLEAR_ICON } as const;
  protected readonly diameterOptions = [8, 10, 12, 16, 20, 25, 32].map((value) => ({
    label: `${value} mm`,
    value,
  }));
  protected readonly diameterControl = new FormControl(20, { nonNullable: true });
  protected readonly toolButtons: readonly ToolButton[] = [
    { tool: 'section', label: 'Draw section', icon: SECTION_ICON },
    { tool: 'edges', label: 'Fire-exposed edges', icon: EDGES_ICON },
    { tool: 'bars', label: 'Reinforcement', icon: BARS_ICON },
  ];
  protected readonly viewButtons: readonly {
    readonly label: string;
    readonly icon: string;
    readonly command: DrawingCommand;
  }[] = [
    { label: 'Zoom in', icon: ZOOM_IN_ICON, command: { type: 'zoom', factor: 1.25 } },
    { label: 'Zoom out', icon: ZOOM_OUT_ICON, command: { type: 'zoom', factor: 0.8 } },
    { label: 'Center drawing', icon: CENTER_ICON, command: { type: 'center' } },
  ];

  private readonly editButton = viewChild<ElementRef<HTMLButtonElement>>('editButton');
  private readonly saveButton = viewChild<ElementRef<HTMLButtonElement>>('saveButton');
  private shouldMoveFocus = false;

  constructor() {
    effect(() => this.diameterControl.setValue(this.barDiameter(), { emitEvent: false }));
    afterRenderEffect(() => {
      const target = this.isEditing() ? this.saveButton() : this.editButton();
      if (this.shouldMoveFocus && target) {
        this.shouldMoveFocus = false;
        target.nativeElement.focus();
      }
    });
    this.diameterControl.valueChanges.pipe(takeUntilDestroyed()).subscribe((value) => this.barDiameter.set(value));
  }

  protected emitEditCommand(type: EditCommand): void {
    this.shouldMoveFocus = true;
    this.menuCommand.emit({ type });
  }

  protected isToolEnabled(tool: DrawingTool): boolean {
    if (!this.isEditing()) {
      return false;
    }
    return tool === 'section' ? !this.hasSection() : this.hasSection();
  }

  protected selectTool(tool: DrawingTool): void {
    this.menuCommand.emit({
      type: 'select-tool',
      tool: this.activeTool() === tool ? 'none' : tool,
    });
  }
}
