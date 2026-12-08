import { Component } from '@angular/core';
import { Toast } from '@openng/optimus-ui/toast';
import { Canvas } from './components/canvas/canvas';
import { SimulationControls } from './components/simulation-controls/simulation-controls';

@Component({
  host: { class: 'block min-h-screen bg-surface-50 text-color' },
  imports: [Canvas, SimulationControls, Toast],
  selector: 'app-root',
  templateUrl: './app.html',
})
export class App {}
