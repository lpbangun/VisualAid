import { identifier, items, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';

export const id = 'sampler';
export const schema = object({ dataset: identifier, cutoff: { type: 'number', minimum: 0, maximum: 100,
  description: 'Reference cutoff in percentage points; it does not exclude outcomes from draws.' },
seed: { type: 'integer', minimum: 0, maximum: 2 ** 32 - 1 },
cutoffSource: object({ dataset: identifier, row: { type: 'integer', minimum: 0, maximum: 15 } }),
}, ['dataset', 'cutoff', 'seed']);

function next(state, rows) {
  const seed = (Math.imul(state, 1664525) + 1013904223) >>> 0;
  const index = rows.findIndex(row => seed / 2 ** 32 < row.until);
  return [seed, index];
}

export function compile({ dataset, cutoff, seed, cutoffSource }, ctx) {
  const d = ctx.dataset(dataset, '/fields/dataset');
  requireAt(d.kind === 'category' && d.y.unit === '%', '/fields/dataset', 'Select labelled outcome probabilities in percent.');
  const units = d.rows.map(r => Math.round(r.y * 1e6));
  requireAt(units.every(n => n >= 0) && units.reduce((sum, n) => sum + n, 0) === 1e8, '/fields/dataset', 'Outcome probabilities must be nonnegative and sum to exactly 100%.');
  let cutoffBacked = false;
  if (cutoffSource) {
    const source = ctx.dataset(cutoffSource.dataset, '/fields/cutoffSource/dataset');
    requireAt(source.y.unit === d.y.unit && source.y.label === d.y.label, '/fields/cutoffSource/dataset', 'Use a checked cutoff for the same measure and unit.');
    requireAt(source.rows[cutoffSource.row], '/fields/cutoffSource/row', 'Choose an existing cutoff row.');
    cutoffBacked = source.rows[cutoffSource.row].y === cutoff;
  }
  let cumulative = 0;
  const rows = d.rows.map((row, i) => ({ label: row.object.label, value: row.y, until: (cumulative += units[i]) / 1e8 }));
  let state = seed;
  const example = Array.from({ length: 8 }, () => {
    let index; [state, index] = next(state, rows); return index;
  });
  const alt = [paragraph(`${d.title}. Reference cutoff: ${cutoff}%. Draws are with replacement; the cutoff does not change the distribution.`),
    table([d.x.label, `${d.y.label} (%)`, 'Relative to cutoff'], rows.map(({ label, value }) => [label, `${value}%`, value < cutoff ? 'Below' : value > cutoff ? 'Above' : 'At'])),
    paragraph(`First ${example.length} draws with seed ${seed}:`), items(example.map(i => rows[i].label))];
  return { spec: { title: d.title, rows, cutoff, cutoffBacked, seed, example }, alt, diagnostics: [] };
}
export const fallback = ({ dataset, cutoffSource }, spec) => spec.cutoffBacked ? { dataset, cutoff: cutoffSource } : null;

export function render({ rows, cutoff, seed, example, title }) {
  const left = 3, span = 226, x = left + cutoff * span / 100;
  return `<div class="va-sampler" role="group" aria-label="${escape(title)}">
    <div class="va-sample-chart">${rows.map(({ label, value }) => {
      const side = value < cutoff ? 'Below' : value > cutoff ? 'Above' : 'At';
      return `<div class="va-sample-row" tabindex="0" title="${escape(`${label}: ${value}% · ${side} cutoff`)}">
      <span class="va-outcome"><bdi>${escape(label)}</bdi> <bdi>${value}%</bdi></span>
      <svg aria-hidden="true" viewBox="0 0 232 22" preserveAspectRatio="none" width="232" height="22">
        <path d="M${left} 11h${span}" fill="none" stroke="var(--va-grid)"/>
        ${value === 0 ? `<path class="va-prob-zero" d="M${left} 7v8" stroke="var(--va-hue-mark)" stroke-width="2"/>` :
          `<rect x="${left}" y="7" width="${span * value / 100}" height="8" fill="var(--va-hue-mark)"/>`}
        <path class="va-cut-halo" d="M${x} 1v20" stroke="var(--va-paper)" stroke-width="3.5" stroke-dasharray="2 2" vector-effect="non-scaling-stroke"/>
        <path class="va-prob-cut" d="M${x} 1v20" stroke="var(--va-ink)" stroke-width="1.5" stroke-dasharray="2 2" vector-effect="non-scaling-stroke"/>
      </svg><span class="va-cut-relation" aria-label="${side} cutoff">${side}</span></div>`;
    }).join('')}
    <div class="va-sample-axis" aria-hidden="true"><span>0%</span><span>25%</span><span>50%</span><span>75%</span><span>100%</span></div></div>
    <p class="va-sample-legend"><span aria-hidden="true"></span> ${cutoff}% cutoff · Draws with replacement</p>
    <section class="va-draw-bench"><div data-va-sample-controls hidden>
      <button type="button" data-va-draw>Draw</button><button type="button" data-va-replay>Restart seed</button></div>
      <p data-va-draw-status role="status" aria-atomic="true">Seed ${seed} · First ${example.length} draws</p>
      <ol data-va-trail>${example.map(i => `<li><bdi>${escape(rows[i].label)}</bdi></li>`).join('')}</ol></section></div>`;
}

export function mount(root, { rows, seed }) {
  const controls = root.querySelector('[data-va-sample-controls]');
  const [draw, replay] = controls.querySelectorAll('button');
  const status = root.querySelector('[data-va-draw-status]');
  const trail = root.querySelector('[data-va-trail]');
  const initial = [...trail.childNodes], label = status.textContent;
  let state = seed, count = 0;
  function restart() {
    state = seed; count = 0;
    trail.replaceChildren(); trail.start = 1;
    status.textContent = `Seed ${seed} · Ready to draw`;
  }
  function sample() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const row = rows.find(row => state / 2 ** 32 < row.until);
    count++;
    const entry = root.ownerDocument.createElement('li');
    const text = root.ownerDocument.createElement('bdi');
    text.textContent = row.label;
    entry.append(text); trail.append(entry);
    if (trail.children.length > 8) trail.firstElementChild.remove();
    trail.start = Math.max(1, count - 7);
    status.textContent = `Draw ${count}: ${row.label} (${row.value}%)`;
  }
  controls.hidden = false;
  restart();
  draw.addEventListener('click', sample);
  replay.addEventListener('click', restart);
  return () => {
    draw.removeEventListener('click', sample);
    replay.removeEventListener('click', restart);
    controls.hidden = true; trail.removeAttribute('start');
    trail.replaceChildren(...initial); status.textContent = label;
  };
}

const scope = '[data-va-kind="sampler"]';
export const styles = `
${scope} .va-sampler { container-type: inline-size; }
${scope} .va-sample-chart { display: grid; grid-template-columns: minmax(0,1fr) minmax(0,2fr) auto; gap: .12rem .6rem; }
${scope} .va-sample-row { grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; align-items: center; min-block-size: 26px; }
${scope} .va-sample-row:is(:hover,:focus-visible) { background: var(--va-paper-2); }
${scope} .va-outcome { display: flex; justify-content: space-between; gap: .2em; min-inline-size: 0; font-size: .9rem; }
${scope} .va-outcome bdi:last-child, ${scope} [data-va-draw-status] { font-variant-numeric: tabular-nums; font-weight: 650; }
${scope} svg { display: block; inline-size: 100%; }
${scope} .va-sample-axis { grid-column: 2; border-block-start: 1px solid var(--va-rule); display: flex; justify-content: space-between; }
${scope} :is(.va-sample-axis,.va-cut-relation,.va-sample-legend) { color: var(--va-ink-3); font-size: .78rem; }
${scope} .va-sample-legend span { display: inline-block; inline-size: 1em; border-block-start: 2px dashed var(--va-ink); vertical-align: middle; }
${scope} .va-draw-bench { border-block-start: 2px solid var(--va-hue-mark); background: var(--va-paper-2); padding: .65rem .75rem; }
${scope} [data-va-sample-controls] { display: flex; flex-wrap: wrap; gap: .45rem; }
${scope} [data-va-trail] { display: flex; flex-wrap: wrap; gap: .3rem 1.7rem; padding-inline-start: 1.45rem; margin: .45rem 0; font-size: .88rem; }
${scope} [data-va-trail] li::marker { color: var(--va-hue-ink); font-weight: 650; }
@container (max-width: 395px) {
  ${scope} .va-sample-chart { grid-template-columns: minmax(0,1fr) minmax(0,1.2fr) auto; gap: .12rem .45rem; }
  ${scope} .va-sample-axis span:nth-child(even) { display: none; }
  ${scope} .va-outcome { flex-wrap: wrap; }
}
@media (forced-colors: active) {
  ${scope} svg rect { fill: currentColor; }
  ${scope} svg :is(.va-prob-cut,.va-prob-zero) { stroke: currentColor; }
  ${scope} svg .va-cut-halo { stroke-width: 0; }
}
`;

function example(level, caption, prompt, labels, values, seed, cutoff) {
  const e = dataExample(id, level, { caption, prompt, category: 'Outcome', labels, unit: '%', measure: 'Chance',
    series: [['distribution', caption, values]], fields: { dataset: 'distribution', seed, cutoff, cutoffSource: { dataset: 'sample-cutoffs', row: 0 } } });
  e.brief.claims.push({ ...e.brief.claims[0], id: 'sample-cutoffs', text: 'Reference cutoffs for the exercise' });
  e.brief.datasets.push({ id: 'sample-cutoffs', kind: 'numeric', claim: 'sample-cutoffs', x: { label: 'Reference', unit: '1' },
    y: e.brief.datasets[0].y, rows: [{ x: 1, y: cutoff }, { x: 2, y: 50 }] });
  e.writerPrompt += `\n\nThe lesson supplies two reference cutoffs: ${cutoff}% for this exercise and 50% for a comparison. Use seed ${seed} for repeatable draws; the cutoff is a reference, not a filter.`;
  return e;
}
export const examples = [
  example('introductory', 'Draws from a spinner', 'In probability class, draw from a spinner with two big sectors and two small ones. Compare the sizes of the sectors with the short run of draws.',
    ['A', 'B', 'C', 'D'], [40, 30, 20, 10], 42, 25),
  example('advanced', 'Simulated shifts in wind direction', 'In a climatology lab, sample the directions from a simplified station distribution. Use a 10% cutoff to locate uncommon outcomes, then replay the seed to check that a rare outcome is still possible.',
    ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'], [8, 3, 4, 5, 15, 35, 25, 5], 189, 10),
];
