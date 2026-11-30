import { identifier, list, object, requireAt } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindPanels, compactPlots, renderView, view, viewSchema } from '../../lib/probe/inner.mjs';

import { probePlotStyles } from '../../lib/probe/plot.mjs';

export const id = 'small-multiples';
export const setting = object({ label: identifier, value: { type: 'number', minimum: -1e6, maximum: 1e6 } });
export const datasetList = list(identifier, 1, 4);
const panelSchema = object({ label: identifier, settings: list(setting, 1, 3), view: viewSchema }, ['view']);
export const schema = object({ panels: list(panelSchema, 3, 4), datasets: datasetList }, ['panels']);

export function compile({ panels, datasets }, ctx) {
  const used = new Set();
  const result = bindPanels(panels, { ...ctx, dataset(id, path) { used.add(id); return ctx.dataset(id, path); } },
    '/fields/panels', ({ label, settings }, bind, at) => {
      requireAt(Boolean(label) !== Boolean(settings), at, 'Use a label or parameter settings, not both.');
      if (label) return bind.claim(label, `${at}/label`);
      requireAt(new Set(settings.map(s => s.label)).size === settings.length, `${at}/settings`, 'Give each setting a distinct label.');
      return settings.map(({ label, value }, i) => `${bind.claim(label, `${at}/settings/${i}/label`)}: ${value}`).join(' · ');
    });
  requireAt(new Set(result.spec.panels.map(panel => panel.label)).size === panels.length, '/fields/panels', 'Use distinct panel headings.');
  datasets?.forEach((id, i) => requireAt(used.has(id), `/fields/datasets/${i}`, 'Choose a dataset actually shown in the panels.'));
  return result;
}

export function render({ panels }, ctx) {
  const y=panels[0].spec.y;
  const shared=panels.every(p=>p.kind==='bar' && p.spec.y.label===y?.label && p.spec.y.unit===y.unit);
  const values=shared ? panels.flatMap(p=>p.spec.rows.flatMap(r=>r.values)) : [];
  const panelMarkup = panel => {
    const html=renderView(shared ? {...panel,spec:{...panel.spec,domainValues:values}} : panel,ctx);
    return shared ? html.replace(/ data-va-inspection(?=[\s>])/g,'') : html;
  };
  return `<div class="va-multiples-wrap"${shared?' data-va-inspection data-va-inspect-all aria-label="Compare panels"':''}><div class="va-multiples" data-va-panel-count="${panels.length}">${panels.map(panel => `<section class="va-multiple">
    <h3><bdi>${escape(panel.label)}</bdi></h3>${panelMarkup(panel)}</section>`).join('')}</div></div>`;
}
export function mount(root, {panels}, runtime) {
  const shared=root.querySelector('[data-va-inspect-all]');
  if(shared) return runtime?.mountKind?.('bar',shared,{});
  const cleanups = [...root.querySelectorAll('.va-multiple > .va-probe-inner')].map((node,i)=>runtime?.mountKind?.(panels[i].kind,node,panels[i].spec));
  return () => cleanups.forEach(fn=>fn?.());
}
export const fallback = ({ datasets }) => datasets ? { datasets } : null;
const scope = '[data-va-kind="small-multiples"]';
export const styles = probePlotStyles(id) + compactPlots(scope) + `
${scope} { container-type: inline-size; }
${scope} .va-multiples { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,20rem),1fr)); gap: .9rem; }
${scope} [data-va-panel-count="4"] { grid-template-columns:repeat(2,minmax(0,1fr)); }
${scope} .va-multiple { min-inline-size:0; padding:12px; }
@container (max-width:640px) { ${scope} [data-va-panel-count="4"] { grid-template-columns:minmax(0,1fr); } }
${scope} h3 { display: flex; align-items: baseline; gap: .4em; font:650 17px/1.35 var(--va-sans); margin: 0 0 .65rem; }
${scope} .va-observation-label { font-size: .8rem; gap: .16em; }
@container (min-width: 62rem) {
  ${scope} [data-va-panel-count="3"] { grid-template-columns: repeat(3,minmax(0,1fr)); }
}
`;

function example(level, caption, prompt, labels, unit, measure, series) {
  const sample = dataExample(id, level, { caption, prompt, category: 'Site', labels, unit, measure, series, fields: {} });
  const datasets = series.map(([key]) => key);
  sample.proposal.fields = { datasets, panels: datasets.map(label => ({ label, view: view('bar', { dataset: label }) })) };
  return sample;
}
export const examples = [
  example('introductory', 'Light across the school grounds', 'In a school fieldwork notebook, compare the same three sites at three times. Look for the site that brightens by noon.',
    ['Gate', 'Garden', 'Pond'], 'lx', 'Illuminance', [['early', '08:00', [100, 400, 800]], ['noon', '12:00', [400, 700, 800]], ['late', '16:00', [200, 300, 800]]]),
  example('advanced', 'Loading time by network condition', 'In a web performance lab, compare the four configurations without changing the order of the test sites.',
    ['Home', 'Search', 'Article', 'Account'], 'ms', 'Median load time', [['wifi', 'Wi-Fi', [100, 150, 400, 200]], ['wired', 'Ethernet', [80, 100, 400, 160]],
      ['lte', 'LTE', [160, 200, 400, 300]], ['busy', 'Busy LTE', [250, 320, 400, 380]]]),
];
