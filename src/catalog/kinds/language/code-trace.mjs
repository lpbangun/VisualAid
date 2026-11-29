import { identifier, items, list, object, paragraph, table } from '../../contracts.mjs';
import { escape, formatValue } from '../../drawing.mjs';
import { specimen } from '../../reference/examples.mjs';
import { bindQuantity } from '../../reference/quantity.mjs';
import { checkedTextRows } from '../../lib/language/evidence.mjs';
import { withTextTable } from '../../lib/table-evidence.mjs';
import { labelFace, readingFace } from '../../lib/process/figure-type.mjs';

export const id = 'code-trace';
export const schema = object({ datasets: list({ ...identifier, description: 'One categorical dataset per numeric variable. Aligned rows are executed statements in order (entity label = code; description = what it does). Values are the states after each line.' }, 1, 4), textTable: identifier }, ['datasets']);

export function compile({ datasets, textTable }, ctx) {
  const { spec: { x, y, series, rows }, alt } = bindQuantity(datasets, ctx, true);
  const { rows: source } = ctx.dataset(datasets[0], '/fields/datasets/0');
  const lines = rows.map(({ values }, i) => {
    const { label: code, description } = ctx.codeEntity(source[i].entity, `/fields/datasets/0/rows/${i}`);
    return { code, description, cells: values.map((value, j) => ({ text: formatValue(value, y.unit), changed: i > 0 && value !== rows[i - 1].values[j] })) };
  });
  const exact = table([x.label, ...series], lines.map(({ code, cells }) => [code, ...cells.map(cell => cell.text)]));
  checkedTextRows(ctx, textTable, exact);
  return { spec: { series, lines }, alt: [paragraph('State after each line. Δ marks a value that changed since the previous row.'), alt[0], exact,
    items(lines.map(l => `${l.code} — ${l.description}`)), table([x.label, 'Changed since previous line'], lines.slice(1).map(({ code, cells }) =>
      [code, cells.flatMap((cell, i) => cell.changed ? [series[i]] : []).join(', ') || 'None']))], diagnostics: [] };
}
export const fallback = ({ datasets, textTable }) => textTable ? { textTable } : { datasets };

export function render({ series, lines }) {
  const names = series.map(name => `<bdi>${escape(name)}</bdi>`);
  return `<div class="trace-wrap"><div class="trace-grid" style="--trace-columns:${series.length}">
    <div class="trace-head" aria-hidden="true"><span>Executed line · state after execution</span>${names.join('')}</div>
    <ol class="trace-lines" role="list" aria-label="Code execution trace">${lines.map(({ code, description, cells }, i) => `<li>
      <details class="trace-code"><summary aria-label="Line ${i + 1}: ${escape(code)}"><span class="trace-number" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span> <code dir="ltr">${escape(code)}</code></summary><p>${escape(description)}</p></details>
      ${cells.map(({ text, changed }, j) => `<div class="trace-value${changed ? ' trace-change' : ''}" role="group" aria-label="${escape(`${series[j]}: ${text}${changed ? ', changed' : ''}`)}"><span class="trace-mobile-name" aria-hidden="true">${names[j]}</span><span aria-hidden="true">${changed ? '<span class="trace-delta">Δ</span> ' : ''}<bdi>${escape(text)}</bdi></span></div>`).join('')}
    </li>`).join('')}</ol></div><p class="trace-key">Values after each line · Δ changed</p></div>`;
}
const scope = '[data-va-kind="code-trace"]';
export const styles = `
${scope} .trace-wrap { container-type: inline-size; }
${scope} .trace-grid { display: grid; grid-template-columns: minmax(0, 3fr) repeat(var(--trace-columns), minmax(0, 1fr)); border: 1px solid var(--va-rule); border-radius: 6px; background: var(--va-paper-2); }
${scope} :is(.trace-head, .trace-lines > li) { display: grid; grid-column: 1 / -1; grid-template-columns: subgrid; align-items: start; }
${scope} .trace-lines { display: contents; list-style: none; }
${scope} .trace-head { background: var(--va-paper-3); border-block-end: 1px solid var(--va-rule); font: ${labelFace()}; text-align: center; }
${scope} .trace-head > span { text-align: start; }
${scope} .trace-head > * { padding: .35rem .45rem; }
${scope} .trace-lines > li + li { border-block-start: 1px solid var(--va-grid); }
${scope} .trace-lines > li:is(:hover, :focus-within) { background: var(--va-paper-2); }
${scope} .trace-code summary { cursor: pointer; padding: .35rem .45rem; }
${scope} .trace-number { color: var(--va-ink-3); font: ${labelFace()}; }
${scope} .trace-code code { font: ${labelFace(14)}; white-space: pre-wrap; tab-size: 4; }
${scope} .trace-code p { font: ${readingFace(14)}; margin: .05rem .45rem .43rem; }
${scope} .trace-value { min-inline-size: 0; margin: .28rem .18rem; padding: .15rem .18rem; text-align: center; font: ${labelFace(14)}; border: 1px solid transparent; }
${scope} .trace-change { background: var(--va-hue-tint); border-color: var(--va-hue-mark); }
${scope} .trace-delta { font-size: 12px; font-weight: 700; color: var(--va-hue-ink); }
${scope} .trace-mobile-name { display: none; }
${scope} .trace-key { color: var(--va-ink-3); font-size: .8rem; margin-block: .45rem 0; }
@container (max-width: 27rem) {
  ${scope} .trace-grid { grid-template-columns: repeat(var(--trace-columns), minmax(0, 1fr)); }
  ${scope} .trace-grid > .trace-head { display: none; }
  ${scope} .trace-lines > li { padding-block: .12rem; }
  ${scope} .trace-code { grid-column: 1 / -1; }
  ${scope} .trace-mobile-name { display: block; margin-block-end: .14rem; color: var(--va-ink-3); font: ${labelFace()}; }
}
@media (forced-colors: active) {
  ${scope} :is(.trace-grid, .trace-head, .trace-lines > li + li, .trace-change) { border-color: currentColor; }
}`;

function example(level, caption, prompt, variables, steps) {
  const claims = {}, entities = steps.map(([code, note], i) => {
    const id = `line-${i}`;
    claims[`${id}-code`] = code;
    claims[`${id}-note`] = note;
    return { id, label: `${id}-code`, description: `${id}-note` };
  });
  const datasets = variables.map((name, j) => {
    const id = `variable-${j}`;
    claims[id] = name;
    return { id, claim: id, kind: 'category', x: { label: 'Executed line' }, y: { label: 'State after line', unit: '1' }, rows: steps.map(([, , values], i) => ({ entity: entities[i].id, y: values[j] })) };
  });
  return withTextTable(specimen(id, level, { caption, prompt, passage: steps.map(([code, reason, values]) => `${code} — ${reason} After this line: ${values.map((v, i) => `${variables[i]} = ${v}`).join(', ')}.`).join('\n'),
    claims, entities, datasets, fields: { datasets: datasets.map(d => d.id) }, keep: { entities: entities.map(e => e.id) } }),
  'State after each line', ['Executed line', ...variables], steps.map(([, , values], i) => [{ claim: entities[i].label }, ...values.map(String)]));
}
export const examples = [
  example('introductory', 'Follow the running total', 'Computing: trace assignments from top to bottom, keeping the unchanged value visible so students can distinguish reading a variable from updating it.', ['total', 'price'],
    [['total, price = 0, 4', 'Set up the total and the item price.', [0, 4]], ['total = total + price', 'Read the price and add it to the total.', [4, 4]], ['total = total + 2', 'Add the service charge. The item price is unchanged.', [6, 4]]]),
  example('advanced', 'Update the variance without a second pass', 'Statistics: trace Welford’s update when adding 10 to the sample {2, 6}. Distinguish the old mean used for delta from the new mean used for M2.', ['n', 'mean', 'M2', 'delta'],
    [['n, mean, M2, delta = 2, 4, 8, 0', 'Start with the state for {2, 6}. M2 is the sum of squared deviations from the mean; delta is a scratch variable.', [2, 4, 8, 0]],
      ['delta = 10 - mean', 'Subtract the old mean from the new observation, 10.', [2, 4, 8, 6]],
      ['n += 1', 'Count the new observation.', [3, 4, 8, 6]],
      ['mean += delta / n', 'Update the mean by one third of the difference.', [3, 6, 8, 6]],
      ['M2 += delta * (10 - mean)', 'Add the product of the differences from the old and new means: 6 × 4 = 24.', [3, 6, 32, 6]]]),
];
