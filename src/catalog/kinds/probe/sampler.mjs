import { identifier, items, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { probePlot, probePlotStyles } from '../../lib/probe/plot.mjs';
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
  const chart = probePlot({x:{label:'Outcome'}, y:{label:'Probability',unit:'%'}, series:[title], cutoff, cutoffUnit:'%',
    rows: rows.map(({label,value}) => ({label,values:[value]}))});
  return `<div class="va-sampler" role="group" aria-label="${escape(title)}">
    <div class="va-sample-chart" data-va-hue="blue">${chart}</div>
    <p class="va-sample-legend">Draws are with replacement. The cutoff is a reference, not a filter.</p>
    <section class="va-control-panel"><div data-va-sample-controls hidden>
      <button type="button" data-va-draw class="va-primary">Draw</button><button type="button" data-va-replay>Restart seed</button></div>
      <p data-va-draw-status role="status" aria-atomic="true">Seed ${seed} · First ${example.length} draws</p>
      <dl class="va-tally" aria-label="Running tally" data-va-tally hidden>${rows.map(({label}) => `<div><dt>${escape(label)}</dt><dd>0</dd></div>`).join('')}</dl>
      <h3>Draw history</h3><ol data-va-trail>${example.map(i => `<li><bdi>${escape(rows[i].label)}</bdi></li>`).join('')}</ol></section></div>`;
}

export function mount(root, spec, runtime) {
  const { rows, seed } = spec;
  const dispose = runtime?.mountKind?.('bar',root.querySelector('.va-sample-chart'),spec);
  const controls = root.querySelector('[data-va-sample-controls]');
  const [draw, replay] = controls.querySelectorAll('button');
  const status = root.querySelector('[data-va-draw-status]');
  const trail = root.querySelector('[data-va-trail]');
  const initial = [...trail.childNodes], label = status.textContent;
  let state = seed, count = 0;
  const tally = root.querySelector('[data-va-tally]'), totals = [...tally.querySelectorAll('dd')], numbers = rows.map(() => 0);
  const highlights = [...root.querySelectorAll('[data-va-datum]')];
  function restart() {
    state = seed; count = 0;
    trail.replaceChildren(); trail.start = 1;
    numbers.fill(0); totals.forEach(t => { t.textContent = '0 · 0%'; t.parentElement.style.removeProperty('--sample-share'); });
    highlights.forEach(mark => mark.classList.remove('probe-latest'));
    status.textContent = `Seed ${seed} · Ready to draw`;
  }
  function sample() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const row = rows.find(row => state / 2 ** 32 < row.until);
    count++;
    const at = rows.indexOf(row);
    numbers[at]++;
    totals.forEach((el,i)=>{
      const percent = numbers[i]/count*100;
      el.textContent = `${numbers[i]} · ${Math.round(percent)}%`;
      el.parentElement.style.setProperty('--sample-share',`${percent}%`);
    });
    highlights.forEach(mark => mark.classList.toggle('probe-latest',JSON.parse(mark.dataset.vaDatum).order === at));
    const entry = root.ownerDocument.createElement('li');
    const text = root.ownerDocument.createElement('bdi');
    text.textContent = row.label;
    entry.className = 'va-control-enter'; entry.append(text); trail.append(entry);
    if (trail.children.length > 8) trail.firstElementChild.remove();
    trail.start = Math.max(1, count - 7);
    status.textContent = `Draw ${count}: ${row.label} (${row.value}%)`;
  }
  controls.hidden = tally.hidden = false;
  restart();
  draw.addEventListener('click', sample);
  replay.addEventListener('click', restart);
  return () => {
    dispose?.();
    draw.removeEventListener('click', sample);
    replay.removeEventListener('click', restart);
    restart(); controls.hidden = tally.hidden = true; trail.removeAttribute('start');
    trail.replaceChildren(...initial); status.textContent = label;
  };
}

const scope = '[data-va-kind="sampler"]';
export const styles = probePlotStyles(id) + `
${scope} .va-sample-legend { color: var(--va-ink-3); font-size: .875rem; }
${scope} [data-va-sample-controls] { display: flex; flex-wrap: wrap; gap: .5rem; }
${scope} .va-tally { display: grid; grid-template-columns: repeat(auto-fit,minmax(3rem,1fr)); gap: .35rem; margin-block: .75rem; }
${scope} .va-tally div { display:grid; padding:6px; background:var(--va-paper); border-radius:4px; }
${scope} .va-tally div::after { content:''; display:block; width:var(--sample-share,0%); height:3px; background:var(--va-blue-mark); }
${scope} .va-tally dd { margin:0; font:650 14px var(--va-sans); white-space:nowrap; font-variant-numeric:tabular-nums; }
${scope} .va-tally { grid-template-columns:repeat(auto-fit,minmax(4rem,1fr)); }
${scope} [data-va-draw-status] { margin-block:8px; }
${scope} .va-control-panel:has([data-va-sample-controls]:not([hidden])) [data-va-trail] { grid-template-columns:repeat(4,minmax(0,1fr)); grid-auto-rows:minmax(1.65rem,auto); max-block-size:calc(3.3rem + 6px); overflow:auto; }
${scope} [data-va-trail] li:last-child { border-inline-start:2px dashed var(--va-blue-ink); }
${scope} .va-control-panel:has([data-va-sample-controls]:not([hidden])) h3::after { content:' · dashed edge: latest draw'; color:var(--va-ink-3); font-weight:400; }
${scope} .va-tally dt, ${scope} h3 { font:650 15px var(--va-sans); margin:4px 0; }
${scope} [data-va-trail] { display:grid; grid-template-columns:repeat(auto-fit,minmax(5rem,1fr)); gap:6px; margin:6px 0; padding:0; }
${scope} [data-va-trail] li { list-style-position:inside; padding:4px; background:var(--va-paper); border-radius:4px; }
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
