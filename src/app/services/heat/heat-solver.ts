/*
 * HEAT SOLVER — overview
 * ======================
 * Calculates how temperature spreads through a concrete cross-section during a fire.
 *
 * The cross-section is cut into a grid of square cells (size Δx = mesh size). Each cell holds
 * one temperature, valid at its centre. Time advances in small steps Δt. In every step:
 *
 *   1. Heat flows between neighbouring cells, from hot to cold (conduction, Fourier's law).
 *   2. Cells on a fire-exposed edge also receive heat from the hot gas
 *      (convection + radiation, EN 1991-1-2 §3.1).
 *   3. The net heat entering a cell raises its temperature; how much depends on the
 *      heat capacity ρ·c of concrete (EN 1992-1-2 §3.3.2).
 *
 * This is the "explicit finite difference" method: the new temperature of a cell is computed
 * directly from the old temperatures of the cell and its neighbours. It is simple and exact
 * enough, but only stable if Δt is small enough; maximumStableTimeStep() in
 * heat-solver-utils.ts computes that limit.
 */

// Thermal properties of concrete as functions of temperature (EN 1992-1-2 §3.3).
import {
  CONCRETE_EMISSIVITY, // εm = 0.7, surface emissivity of concrete (EN 1992-1-2 §2.2(2))
  concreteHeatCapacity, // ρ(θ)·cp(θ) in J/m³K — energy needed to heat 1 m³ by 1 K
  concreteThermalConductivity, // λ(θ) in W/mK — how easily heat flows through concrete
} from '../../domain/concrete-thermal-properties';
// Gas temperature curves (standard / external / hydrocarbon) from EN 1991-1-2 §3.2.
import { FIRE_CURVES, type FireCurve } from '../../domain/fire-curves';
// getSectionBounds: smallest rectangle of whole cells around the outline.
// createMaterialMask: marks which cells of that rectangle lie inside the outline.
// closestSegmentIndex: finds the outline edge nearest to a point (which cell faces see the fire).
import { closestSegmentIndex } from '../../shared/closest-segment-index';
import { createMaterialMask } from '../../shared/create-material-mask';
import { getSectionBounds } from '../../shared/get-section-bounds';
// Everything the solver needs to know: geometry, mesh, time step, fire curve, material.
import type { HeatSolverConfiguration } from '../calculator.messages';
// { minX, minY, columns, rows } — position and size of the grid, in cell units.
import type { SectionBounds } from '../../models/section-bounds';
// σ, °C→K offset and the initial temperature; see heat-constants.ts for explanations.
import { AMBIENT_TEMPERATURE, KELVIN, STEFAN_BOLTZMANN } from './heat-constants';

// 'progress' = still running, 'stopped' = paused by the user, 'completed' = reached the end.
export type SolverState = 'progress' | 'stopped' | 'completed';

// What the solver sends back to the UI (through IndexedDB) while it runs.
export interface SolverProgress {
  readonly state: SolverState;
  // Number of time steps done so far; elapsed time = currentStep · Δt.
  readonly currentStep: number;
  /** Cell temperatures in °C, row-major from the bottom row; NaN outside the section. */
  readonly temperatures: Float32Array;
}

// Callback that receives each progress report; may be async (e.g. an IndexedDB write).
export type ProgressReporter = (progress: SolverProgress) => void | Promise<void>;

// Timing options for run(); the defaults are fine, tests can override them.
export interface SolverRunOptions {
  /** Milliseconds between progress reports. */
  readonly reportInterval?: number;
  /** Milliseconds between yields to the event loop, so stop messages can be received. */
  readonly yieldInterval?: number;
}

/**
 * Explicit finite-difference (finite-volume) solver of ρc·∂θ/∂t = ∇·(λ∇θ) on a square grid.
 * Fire-exposed faces receive the net heat flux of EN 1991-1-2 §3.1:
 * h = αc(θg − θm) + Φ·εm·εf·σ[(θg + 273)⁴ − (θm + 273)⁴], with Φ = εf = 1.
 * All other faces are adiabatic.
 *
 * Symbols: θ temperature, θg gas temperature, θm surface (member) temperature, ρ density,
 * c specific heat, λ conductivity, αc convection coefficient, εm/εf emissivity of member/fire,
 * Φ configuration factor, σ Stefan–Boltzmann constant. "Adiabatic" = no heat passes through.
 */
export class HeatSolver {
  // Position and size of the grid in cell units (columns × rows).
  private readonly bounds: SectionBounds;
  // One byte per cell: 1 = concrete (inside the outline), 0 = empty (outside).
  private readonly mask: Uint8Array;
  /** Number of fire-exposed faces of each cell. */
  // 0 for interior cells, 1 for an edge cell, 2 for a corner cell exposed on both sides, ...
  private readonly exposedFaces: Uint8Array;
  // The selected fire curve: gas temperature θg(t) and convection coefficient αc.
  private readonly fireCurve: FireCurve;
  // λ of every cell for the current step; recomputed each step because λ depends on θ.
  private readonly conductivity: Float64Array;
  // Temperatures at the start of the current step (°C), one per cell, row by row.
  private current: Float64Array;
  // Temperatures at the end of the current step; the two arrays swap roles after each step.
  private next: Float64Array;
  // How many steps have been calculated so far.
  private step = 0;

  constructor(private readonly configuration: HeatSolverConfiguration) {
    // A polygon needs at least 3 corners to enclose any area.
    if (configuration.outline.length < 3) {
      throw new Error('A section requires at least three outline points.');
    }
    // Written as !(x > 0) so that NaN is rejected as well.
    if (!(configuration.deltaT > 0) || !(configuration.meshSize > 0)) {
      throw new Error('Mesh size and time step must be positive.');
    }
    // Rectangle of cells around the outline (the outline is already in cell units).
    this.bounds = getSectionBounds(configuration.outline);
    // Which cells of that rectangle are concrete: a cell is concrete if its centre is inside.
    this.mask = createMaterialMask(this.bounds, configuration.outline);
    // For each concrete cell, count its faces that touch the fire (computed once, geometry only).
    this.exposedFaces = this.createExposedFaces();
    // Look up the chosen curve object by its id ('standard', 'external' or 'hydrocarbon').
    this.fireCurve = FIRE_CURVES[configuration.fireCurve];
    // Total number of cells in the rectangle.
    const size = this.bounds.columns * this.bounds.rows;
    // Allocate the arrays. Float64 (double precision) is used because one step changes a
    // temperature only a little; single precision would round many of those changes away.
    this.conductivity = new Float64Array(size);
    // Before the fire everything is at ambient temperature (20 °C).
    this.current = new Float64Array(size).fill(AMBIENT_TEMPERATURE);
    this.next = new Float64Array(size).fill(AMBIENT_TEMPERATURE);
  }

  // Read-only access to the step counter (used by the worker and the tests).
  get currentStep(): number {
    return this.step;
  }

  /** Advances the field by one time step. */
  private advance(): void {
    // Copy frequently used values into local constants: shorter code and faster loops.
    const { columns, rows } = this.bounds;
    const { deltaT, meshSize, concrete } = this.configuration;
    // Cell size in metres (SI units, to match λ in W/mK and ρc in J/m³K).
    const deltaX = meshSize / 1000;
    const mask = this.mask;
    const exposed = this.exposedFaces;
    const conductivity = this.conductivity;
    const current = this.current;
    const next = this.next;
    // Gas temperature θg at the START of this step (explicit method: everything uses old values).
    const gasTemperature = this.fireCurve.temperature(this.step * deltaT);
    // (θg + 273)⁴ — the gas part of the radiation term; same for every cell, so computed once.
    const gasRadiation = (gasTemperature + KELVIN) ** 4;
    // αc in W/m²K: 25 for standard/external fire, 50 for hydrocarbon (EN 1991-1-2 §3.2).
    const convection = this.fireCurve.convectionCoefficient;
    // εm·σ (with Φ = εf = 1): multiplies the T⁴ difference in the radiation term.
    const radiation = CONCRETE_EMISSIVITY * STEFAN_BOLTZMANN;

    // PASS 1: conductivity of every concrete cell at its current temperature.
    // Done before the main loop because each face needs λ of BOTH cells on its sides.
    for (let index = 0; index < current.length; index += 1) {
      if (mask[index]) {
        conductivity[index] = concreteThermalConductivity(current[index]!, concrete.conductivityLimit);
      }
    }

    // PASS 2: new temperature of every concrete cell.
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        // Position of this cell in the flat arrays (rows are stored one after another).
        const index = row * columns + column;
        // Cells outside the section are skipped; they never change.
        if (!mask[index]) {
          continue;
        }
        // Temperature of this cell at the start of the step (°C).
        const temperature = current[index]!;
        // Its conductivity λ (from pass 1).
        const lambda = conductivity[index]!;
        // Heat flow per unit length through a face of length Δx: λ·Δθ/Δx·Δx = λ·Δθ.
        // heatFlow = total heat entering this cell per second, per metre of member length (W/m).
        // Positive = the cell gains heat, negative = it loses heat.
        let heatFlow = 0;
        // Positions of the four neighbours in the flat arrays (rows are stored one after another).
        const left = index - 1;
        const right = index + 1;
        const below = index - columns; // one row down
        const above = index + columns; // one row up
        // For each neighbour that exists and is concrete:
        // λ of the shared face = average of both cells; heat flows from hotter to colder.
        if (column > 0 && mask[left]) {
          heatFlow += 0.5 * (lambda + conductivity[left]!) * (current[left]! - temperature);
        }
        if (column < columns - 1 && mask[right]) {
          heatFlow += 0.5 * (lambda + conductivity[right]!) * (current[right]! - temperature);
        }
        if (row > 0 && mask[below]) {
          heatFlow += 0.5 * (lambda + conductivity[below]!) * (current[below]! - temperature);
        }
        if (row < rows - 1 && mask[above]) {
          heatFlow += 0.5 * (lambda + conductivity[above]!) * (current[above]! - temperature);
        }
        // A missing neighbour adds nothing: that face is adiabatic (insulated), unless it is
        // fire-exposed — handled next.
        const exposedFaces = exposed[index]!;
        if (exposedFaces > 0) {
          // Net heat flux from the fire into the surface, in W/m² (EN 1991-1-2 §3.1):
          //   convection: αc · (θg − θm)
          //   radiation:  εm·σ · [(θg + 273)⁴ − (θm + 273)⁴]
          // The cell-centre temperature is used as the surface temperature θm.
          const surfaceFlux = convection * (gasTemperature - temperature) + radiation * (gasRadiation - (temperature + KELVIN) ** 4);
          // Flux (W/m²) × face length Δx (m) = W/m, once per exposed face of this cell.
          heatFlow += exposedFaces * surfaceFlux * deltaX;
        }
        // Heat needed to warm this cell by 1 K, per metre of length: ρ·c (J/m³K) × area Δx² (m²).
        const capacity = concreteHeatCapacity(temperature, concrete.moistureContent) * deltaX ** 2;
        // Energy balance: temperature rise = heat gained during Δt / heat capacity.
        //   θ_new = θ_old + Δt · heatFlow / capacity
        next[index] = temperature + (deltaT * heatFlow) / capacity;
      }
    }

    // Swap the arrays instead of copying: "next" becomes the current state, and the old
    // "current" array is reused for the next step's results (no new memory each step).
    this.current = next;
    this.next = current;
    this.step += 1;
  }

  /**
   * Runs until `totalSteps` or until stopped, reporting progress periodically and at the end.
   *
   * @param totalSteps stop after this many steps (duration / Δt)
   * @param report receives the results (the worker saves them to IndexedDB)
   * @param isStopped checked every step; true when the user pressed Pause
   */
  async run(totalSteps: number, report: ProgressReporter, isStopped: () => boolean = () => false, options: SolverRunOptions = {}): Promise<void> {
    // Send results to the UI every 500 ms by default.
    const reportInterval = options.reportInterval ?? 500;
    // Briefly pause every 50 ms so the worker can receive a "stop" message.
    const yieldInterval = options.yieldInterval ?? 50;
    // Clock times (ms) of the next report and the next pause.
    let nextReportAt = performance.now() + reportInterval;
    let nextYieldAt = performance.now() + yieldInterval;

    // Calculate step after step until the end is reached or the user pauses.
    // Note: this.step continues where it left off, so a paused run resumes, not restarts.
    while (this.step < totalSteps && !isStopped()) {
      this.advance();
      const now = performance.now();
      if (now >= nextReportAt) {
        // Time for a report: send a copy of the field. Awaiting it also lets messages in.
        await report({ state: 'progress', currentStep: this.step, temperatures: this.snapshot() });
        nextReportAt = performance.now() + reportInterval;
        nextYieldAt = performance.now() + yieldInterval;
      } else if (now >= nextYieldAt) {
        // No report due, but give the event loop a turn so a "stop" message can arrive.
        // (JavaScript only processes messages when the running code pauses.)
        await new Promise((resolve) => setTimeout(resolve, 0));
        nextYieldAt = performance.now() + yieldInterval;
      }
    }

    // Final report: 'completed' if all steps are done, otherwise 'stopped' (paused).
    await report({
      state: this.step >= totalSteps ? 'completed' : 'stopped',
      currentStep: this.step,
      temperatures: this.snapshot(),
    });
  }

  /** Copy of the field; cells outside the section are NaN. */
  // Float32 is enough for display and halves the size of the data stored in IndexedDB.
  // NaN ("not a number") marks empty cells, so the UI does not need the mask.
  snapshot(): Float32Array {
    const values = new Float32Array(this.current.length);
    for (let index = 0; index < values.length; index += 1) {
      values[index] = this.mask[index] ? this.current[index]! : Number.NaN;
    }
    return values;
  }

  /**
   * A boundary face is fire-exposed when the outline edge nearest to its midpoint is
   * fire-exposed. Nearest-edge matching keeps corners correct where an exposed and an
   * adiabatic edge meet, and handles staircase approximations of inclined edges.
   */
  private createExposedFaces(): Uint8Array {
    const { columns, rows, minX, minY } = this.bounds;
    // outline = polygon corners; fireExposedEdges[i] = is the edge from corner i to i+1 exposed.
    const { outline, fireExposedEdges } = this.configuration;
    // Result: one counter per cell, all 0 to start with.
    const exposed = new Uint8Array(columns * rows);
    // Shortcut: if no edge is exposed, no face is either.
    if (!fireExposedEdges.some(Boolean)) {
      return exposed;
    }
    // Is the face whose midpoint is (x, y) fire-exposed?
    // Find the outline edge closest to that point (within 1 cell); exposed if that edge is.
    const isExposed = (x: number, y: number): boolean => {
      const edge = closestSegmentIndex({ x, y }, outline, 1);
      return edge !== null && fireExposedEdges[edge] === true;
    };
    for (let row = 0; row < rows; row += 1) {
      for (let column = 0; column < columns; column += 1) {
        const index = row * columns + column;
        // Only concrete cells can have exposed faces.
        if (!this.mask[index]) {
          continue;
        }
        // Grid coordinates of the cell's lower-left corner; the cell spans (x..x+1, y..y+1).
        const x = minX + column;
        const y = minY + row;
        let count = 0;
        // Each face is a boundary face only if there is no concrete on its other side
        // (edge of the grid, or an empty cell). Then check whether it faces the fire.
        // LEFT face: midpoint (x, y + 0.5).
        if ((column === 0 || !this.mask[index - 1]) && isExposed(x, y + 0.5)) {
          count += 1;
        }
        // RIGHT face: midpoint (x + 1, y + 0.5).
        if ((column === columns - 1 || !this.mask[index + 1]) && isExposed(x + 1, y + 0.5)) {
          count += 1;
        }
        // BOTTOM face: midpoint (x + 0.5, y).
        if ((row === 0 || !this.mask[index - columns]) && isExposed(x + 0.5, y)) {
          count += 1;
        }
        // TOP face: midpoint (x + 0.5, y + 1).
        if ((row === rows - 1 || !this.mask[index + columns]) && isExposed(x + 0.5, y + 1)) {
          count += 1;
        }
        exposed[index] = count;
      }
    }
    return exposed;
  }
}
