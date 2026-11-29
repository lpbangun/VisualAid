import { tokensStage, embeddingStage, attentionStage, probabilitiesStage, samplingStage } from './language.mjs';
import { tangentStage, secantStage, surfaceStage, contourStage, descentStage } from './calculus.mjs';
import { particlesStage, collisionStage, energyStage, curveStage, compareStage } from './chemistry.mjs';

export const stages = Object.freeze({
  tokens: tokensStage, embedding: embeddingStage, attention: attentionStage, probabilities: probabilitiesStage, sampling: samplingStage,
  tangent: tangentStage, secant: secantStage, surface: surfaceStage, contours: contourStage, descent: descentStage,
  particles: particlesStage, collisions: collisionStage, barrier: energyStage, 'rate-curve': curveStage, 'rate-compare': compareStage,
});

export function initial(steps, models) {
  return Object.assign({}, ...steps.filter(step => step.stage).map(({ stage }) => {
    const names = stages[stage].model;
    if (names.includes('decoder')) {
      const d = models.decoder;
      return { sentence: d.samples[0], neighbor: '', query: -1, head: 0, temperature: d.temperature, topK: d.topK, trail: [] };
    }
    if (names.includes('calculus')) {
      const { x, y, offset, rate } = models.calculus;
      return { x, y, offset, rate, orbit: 34, walk: [] };
    }
    const { temperature, concentration, catalyst } = models.kinetics;
    return { temperature, concentration, catalyst };
  }));
}
export const parameterId = name => name === 'topK' ? 'top-k' : name;
