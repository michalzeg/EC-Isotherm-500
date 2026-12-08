/// <reference lib="webworker" />

import type { CalculatorRequest, StartCalculationMessage } from './services/calculator.messages';
import { HeatSolver } from './services/heat/heat-solver';
import { CalculationStorage } from './services/storage';

const storage = new CalculationStorage();
let solver: HeatSolver | undefined;
let generation = 0;
let stoppedThrough = 0;
let queue: Promise<void> = Promise.resolve();

addEventListener('message', ({ data }: MessageEvent<CalculatorRequest>) => {
  switch (data.type) {
    case 'start': {
      stoppedThrough = generation;
      const segment = ++generation;
      queue = queue.then(() => runSegment(data, segment));
      break;
    }
    case 'stop':
      stoppedThrough = generation;
      break;
  }
});

async function runSegment(message: StartCalculationMessage, segment: number): Promise<void> {
  try {
    solver ??= new HeatSolver(message.configuration);
    await solver.run(
      message.totalSteps,
      async (progress) => {
        await storage.saveFrame({ step: progress.currentStep, temperatures: progress.temperatures });
        await storage.save({ token: message.token, ...progress });
      },
      () => segment <= stoppedThrough,
    );
  } catch (error) {
    await storage
      .save({
        token: message.token,
        state: 'error',
        currentStep: solver?.currentStep ?? 0,
        temperatures: solver?.snapshot() ?? null,
        errorMessage: error instanceof Error ? error.message : String(error),
      })
      .catch(() => undefined);
  }
}
