# EC-Isotherm-500

<img width="1914" height="921" alt="EC-Isotherm-500 application screenshot" src="https://github.com/user-attachments/assets/87280553-9087-495a-a3de-1ed9e0d38240" />

An interactive browser application for analyzing reinforced-concrete cross-sections using the 500 &deg;C isotherm method from **EN 1992-1-2**.

**Live demo:** https://michalzeg.github.io/EC-Isotherm-500/

The application provides a drawing workspace for arbitrary concrete sections and reinforcement bars, runs transient heat calculations in a Web Worker, and visualizes the resulting temperature field, fire curve, material properties, and section results.

## Features

- Draw arbitrary polygonal concrete sections on an interactive canvas
- Place reinforcement bars with selectable diameters
- Mark individual section edges as fire-exposed or adiabatic
- Pan, zoom, center, and fit the drawing
- Use integer, millimetre-based grid snapping while editing
- Select one of three fire curves:
  - Standard fire (ISO 834)
  - External fire
  - Hydrocarbon fire
- Configure fire duration, concrete thermal conductivity limit, moisture content, and mesh size
- Run calculations asynchronously in a dedicated Web Worker
- Pause and resume calculations
- Browse saved calculation history
- Display:
  - Gas-temperature fire curve
  - Concrete conductivity, specific heat, density, and diffusivity
  - Section area and area below 500 &deg;C
  - Maximum concrete temperature
  - Reinforcement-bar temperatures and strength-reduction factors
- Persist calculation state and history in IndexedDB

## How It Works

The calculation uses an explicit finite-difference heat solver. Each exposed edge receives convective and radiative heat transfer from the selected fire curve, while unexposed edges are treated as adiabatic.

Concrete thermal properties follow the temperature-dependent relationships defined in **EN 1992-1-2, Section 3.3**:

- Lower or upper thermal-conductivity limit
- Moisture-dependent specific heat
- Temperature-dependent density
- Thermal diffusivity derived from conductivity, density, and specific heat

The 500 &deg;C isotherm is extracted from the final temperature field. The application reports the total discretized section area and the portion whose calculated temperature is at or below 500 &deg;C.

## Using the Application

1. Start the development server with `npm start`.
2. Open `http://localhost:4200/` in a browser.
3. In the left-hand drawing panel, choose **Edit**.
4. Draw the concrete section by clicking grid points.
5. Place reinforcement bars and mark fire-exposed edges.
6. Choose **Save** to leave edit mode.
7. Configure the fire curve and calculation inputs in the right-hand panel.
8. Select **Start** to run the heat calculation.

Calculation inputs and the drawing are locked while a calculation is running or edit mode is active. Use **Pause** to stop a running calculation or **Reset** to clear its state.

## Development

### Requirements

- Node.js
- npm
- A current browser with Web Worker and IndexedDB support

### Install

```bash
npm install
```

### Run Locally

```bash
npm start
```

The Angular development server is available at `http://localhost:4200/`.

### Build

```bash
npm run build
```

The production build is written to `dist/HeatEquation/browser/`.

Build for GitHub Pages (sets the base href to `/EC-Isotherm-500/`):

```bash
npm run build:gh
```

### Test

```bash
npm test
```

Run the browser test suite once:

```bash
npm run test:headless
```

Generate coverage:

```bash
npm run test:coverage
```

Run lint checks:

```bash
npm run lint
```

### Deployment

The [`Build and publish GitHub Pages`](.github/workflows/static.yml) workflow runs on every push and pull request to `main`, and can be started manually from the Actions tab. It installs dependencies with `npm ci`, runs `npm run build:gh`, and uploads `dist/HeatEquation/browser` as the Pages artifact. Only pushes to `main` (and manual runs) deploy to GitHub Pages; pull requests just verify that the build succeeds.

To enable deployment, set **Settings → Pages → Build and deployment → Source** to **GitHub Actions** in the repository.

## Project Structure

```text
src/
  app/
    components/       Canvas, charts, history, results, and controls
    domain/           Fire curves and concrete/reinforcement properties
    models/           Drawing and cross-section types
    services/         Calculation, IndexedDB storage, state, and history
    shared/           Geometry and utility functions
    calculator.worker.ts
```

Key implementation areas:

- `src/app/components/canvas/` - section and reinforcement drawing, edge selection, pan, and zoom
- `src/app/services/heat/` - finite-difference solver
- `src/app/services/calculation.service.ts` - Web Worker and calculation-state coordination
- `src/app/services/storage.ts` - snapshot and history persistence
- `src/app/domain/concrete-thermal-properties.ts` - EN 1992-1-2 concrete property curves
- `src/app/domain/temperature-field.ts` - temperature interpolation and 500 &deg;C isotherm calculations

## Technology

- Angular 22
- TypeScript
- Optimus UI
- Tailwind CSS
- Chart.js
- IndexedDB via LocalForage
- Angular test runner with Vitest and Playwright

## Standard and Engineering Note

This application is intended to support calculations related to EN 1992-1-2. The implementation and results should be reviewed by a qualified engineer and checked against the applicable design standard before use in structural design or safety-critical decisions.
