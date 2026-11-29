import { identifier, object } from '../../contracts.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindQuantity, comparison } from '../../reference/quantity.mjs';

export const id = 'view-toggle';
export const schema = object({ dataset: identifier });
export const compile = ({ dataset }, ctx) => bindQuantity([dataset], ctx, true, '/fields/dataset');
export const render = (spec, ctx) => comparison(spec, ctx, true);
export const fallback = fields => fields;

export function mount(root, spec) {
  const controls = root.querySelector('[data-va-toggle-controls]');
  const button = controls?.querySelector('button');
  const panels = root.querySelector('[data-va-toggle-panels]');
  if (!button || panels?.children.length !== 2 || !spec.rows.length) throw new TypeError('Missing view-toggle markup or data.');
  const [bars, dots] = panels.children;
  let dotView = false;
  function show() {
    button.setAttribute('aria-pressed', String(dotView));
    bars.hidden = dotView;
    dots.hidden = !dotView;
  }
  function toggle() { dotView = !dotView; show(); }
  show(); controls.hidden = false;
  button.addEventListener('click', toggle);
  return () => {
    button.removeEventListener('click', toggle);
    controls.hidden = true; bars.hidden = false; dots.hidden = false;
    button.setAttribute('aria-pressed', 'false');
  };
}

export const examples = [
  dataExample(id, 'introductory', { caption: 'Two ways to show distance to school', prompt: 'Compare a filled bar with a dot marking the same endpoint.',
    category: 'Route', labels: ['Park', 'Canal', 'Market'], unit: 'm', measure: 'Distance', series: [['walk', 'Distance to school', [550, 800, 625]]], fields: { dataset: 'walk' } }),
  dataExample(id, 'advanced', { caption: 'Signed budget changes in bars and dots', prompt: 'Show that a change keeps its sign when the visual form changes.',
    category: 'Department', labels: ['Research', 'Teaching', 'Facilities', 'Library', 'IT', 'Housing', 'Advising', 'Transport'], unit: '%', measure: 'Budget change',
    series: [['budget', 'Annual change', [-2.75, 6.5, 0, -0.8, 4.15, 1.2, 2.75, -1.35]]], fields: { dataset: 'budget' } }),
];
