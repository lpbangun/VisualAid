import { tokensStage, attentionStage, probabilitiesStage, samplingStage, replayStage } from './language.mjs';
import { embeddingStage } from './embedding.mjs';
import { tangentStage, secantStage, surfaceStage, contourStage, descentStage, twinStage } from './calculus.mjs';
import { energyStage, curveStage, compareStage } from './chemistry.mjs';
import { particlesStage, collisionStage, trialStage } from './particles.mjs';

export const stages = Object.freeze({
  tokens: tokensStage, embedding: embeddingStage, attention: attentionStage, probabilities: probabilitiesStage, sampling: samplingStage, replay: replayStage,
  tangent: tangentStage, secant: secantStage, surface: surfaceStage, contours: contourStage, descent: descentStage, 'twin-descent': twinStage,
  particles: particlesStage, collisions: collisionStage, barrier: energyStage, 'rate-curve': curveStage, 'rate-compare': compareStage, trial: trialStage,
});

export function initial(steps, models) {
  return Object.assign({}, ...steps.filter(step => step.stage).map(({ stage }) => {
    const names = stages[stage].model;
    if (names.includes('decoder')) {
      const d = models.decoder;
      return { sentence: d.samples[0], neighbor: '', probe: null, query: -1, head: 0, temperature: d.temperature, topK: d.topK, trail: [], replay: -1 };
    }
    if (names.includes('calculus')) {
      const { x, y, offset, rate } = models.calculus;
      return { x, y, offset, rate, orbit: 34, walk: [] };
    }
    const { temperature, concentration, catalyst } = models.kinetics;
    return { temperature, concentration, catalyst: Number(catalyst), time: 8 };
  }));
}
export const parameterId = name => name === 'topK' ? 'top-k' : name;
