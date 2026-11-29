import { identifier, object } from '../../contracts.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { probePlot, probePlotStyles } from '../../lib/probe/plot.mjs';
import { bindQuantity } from '../../reference/quantity.mjs';

export const id = 'view-toggle';
export const schema = object({ dataset: identifier });
export const compile = ({ dataset }, ctx) => bindQuantity([dataset], ctx, true, '/fields/dataset');
export const styles = probePlotStyles(id) + `
[data-va-kind="view-toggle"] [data-va-toggle-controls] { margin-bottom: .95rem; }
[data-va-kind="view-toggle"] [data-va-toggle-panels] h3 { margin: .35rem 0; font: 400 1rem Georgia,serif; }
`;
export const render = (spec, ctx) => `<div class="va-segmented" data-va-toggle-controls role="group" aria-label="Chart representation" hidden><button type="button" aria-pressed="true">Bars</button><button type="button" aria-pressed="false">Dots</button></div>
<div data-va-toggle-panels>${['Bars','Dots'].map((name,i) => `<section aria-label="${name}" data-va-hue="blue">${probePlot(spec,{dots:i===1})}</section>`).join('')}</div>`;
export const fallback = fields => fields;

export function mount(root, spec, runtime) {
  const controls = root.querySelector('[data-va-toggle-controls]');
  const buttons = [...(controls?.querySelectorAll('button') ?? [])];
  const panels = root.querySelector('[data-va-toggle-panels]');
  if (buttons.length !== 2 || panels?.children.length !== 2 || !spec.rows.length) throw new TypeError('Missing view-toggle markup or data.');
  const [bars, dots] = panels.children;
  let dotView = false, dispose;
  function show() {
    dispose?.();
    buttons.forEach((button,i) => button.setAttribute('aria-pressed',String(i === Number(dotView))));
    bars.hidden = dotView;
    dots.hidden = !dotView;
    dispose = runtime?.mountKind?.('bar',dotView ? dots : bars,spec);
  }
  function toggle(event) {
    const next = event.currentTarget === buttons[1];
    if (next === dotView) return;
    [bars,dots].forEach(panel => panel.classList.remove('va-control-enter'));
    dotView = next;
    show();
    (dotView ? dots : bars).classList.add('va-control-enter');
  }
  show(); controls.hidden = false;
  buttons.forEach(b => b.addEventListener('click',toggle));
  return () => {
    buttons.forEach(b => b.removeEventListener('click',toggle));
    dispose?.();
    buttons.forEach((button,i)=>button.setAttribute('aria-pressed',String(i===0)));
    [bars,dots].forEach(panel => { panel.hidden = false; panel.removeAttribute('class'); });
    controls.hidden = true;
  };
}

export const examples = [
  dataExample(id, 'introductory', { caption: 'Two ways to show distance to school', prompt: 'Compare a filled bar with a dot marking the same endpoint.',
    category: 'Route', labels: ['Park', 'Canal', 'Market'], unit: 'm', measure: 'Distance', series: [['walk', 'Distance to school', [550, 800, 625]]], fields: { dataset: 'walk' } }),
  dataExample(id, 'advanced', { caption: 'Signed budget changes in bars and dots', prompt: 'Show that a change keeps its sign when the visual form changes.',
    category: 'Department', labels: ['Research', 'Teaching', 'Facilities', 'Library', 'IT', 'Housing', 'Advising', 'Transport'], unit: '%', measure: 'Budget change',
    series: [['budget', 'Annual change', [-2.75, 6.5, 0, -0.8, 4.15, 1.2, 2.75, -1.35]]], fields: { dataset: 'budget' } }),
];
