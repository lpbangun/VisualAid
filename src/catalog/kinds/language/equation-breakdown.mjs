import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { specimen } from '../../reference/examples.mjs';
import { checkedIndex, checkedTextRows, exampleIndex, indexFallback, orderedIndex } from '../../lib/language/evidence.mjs';
import { withTextTable } from '../../lib/table-evidence.mjs';
import { drawFormula, notation, parseFormula, termLimit, typesetStep } from '../../lib/language/math-layout.mjs';

export const id = 'equation-breakdown';
export const schema = object({
  formula: { ...identifier, description: `Claim containing the exact equation. ${notation}` },
  annotations: list({ ...identifier, description: 'Entity with the exact term spelling and its explanation. Annotate each distinct symbol (including any subscript) and standalone constant once. Exponents and subscripts are not separate annotations.' }, 1, termLimit),
  textTable: identifier,
  indexDataset: { ...identifier, description: 'Optional categorical index giving each annotated term its dimensionless 1-based order of first appearance.' },
}, ['formula', 'annotations']);

export function compile({ formula, annotations, indexDataset, textTable }, ctx) {
  const source = ctx.claim(formula, '/fields/formula');
  const { nodes, sides, labels } = parseFormula(source);
  const found = new Map();
  annotations.forEach((entity, i) => {
    const at = `/fields/annotations/${i}`;
    const term = ctx.entity(entity, at);
    requireAt(labels.includes(term.label) && !found.has(term.label), at, 'Each annotation must name a distinct term exactly as it appears in the equation.', { code: 'term-mismatch' });
    found.set(term.label, term);
  });
  const missing = labels.filter(label => !found.has(label));
  requireAt(!missing.length, '/fields/annotations', `Supply annotations for: ${missing.join(', ')}.`, { code: 'term-mismatch' });
  checkedIndex(ctx, indexDataset, orderedIndex(labels));
  const terms = labels.map(label => found.get(label));
  const rows = table(['Term', 'Meaning'], terms.map(({ label, description }) => [label, description]));
  checkedTextRows(ctx, textTable, rows);
  return { spec: { source, nodes, sides, terms }, alt: [paragraph(source), rows], diagnostics: [] };
}
export const fallback = indexFallback;

export function render(spec) {
  return `<div class="eq-formula" dir="ltr" role="group" aria-label="Equation: ${escape(spec.source)}">${drawFormula(spec)}</div>
    <ul class="eq-key" role="list" aria-label="Term annotations">${spec.terms.map(({ label, description }, i) =>
    `<li data-eq-term="${i}"><details><summary aria-label="${escape(label)}"><span>${typesetStep(label)}</span></summary><p>${escape(description)}</p></details></li>`).join('')}</ul>
    <div class="eq-inspect" aria-hidden="true">${spec.terms.map(({ label, description }, i) =>
    `<p data-eq-term="${i}"><bdi>${escape(label)}</bdi> — ${escape(description)}</p>`).join('')}</div>`;
}

const scope = '[data-va-kind="equation-breakdown"]';
export const styles = `
${scope} .eq-formula { display: flex; flex-wrap: wrap; justify-content: center; align-items: baseline; gap: .3em; padding: .8em .25em; border: 1px solid var(--va-rule); border-radius: 8px; background: var(--va-paper-2); font: clamp(1.4rem, 4vw, 2.35rem)/1.35 'Source Serif 4', Georgia, serif; }
${scope} .eq-formula span { min-inline-size: 0; max-inline-size: 100%; }
${scope} :is(.eq-formula, .eq-key) [data-eq-term] { border-radius: .15rem; }
${scope} .eq-term { display: inline-block; min-block-size: 24px; min-inline-size: 24px !important; text-align: center; border-block-end: 1px dashed var(--va-hue-mark); }
${scope} .eq-symbol { font-style: italic; }
${scope} .eq-operator { margin-inline: .26em; }
${scope} :is(.eq-sum, .eq-rhs, .eq-product) { display: inline-flex; flex-wrap: wrap; align-items: baseline; }
${scope} .eq-unary { display: inline-block; }
${scope} :is(.eq-high, .eq-low, .eq-group) { display: inline-block; }
${scope} :is(sup, sub) { font-size: .69em; line-height: 1; }
${scope} .eq-fraction { display: inline-grid; grid-template-columns: minmax(0, 1fr); text-align: center; padding-inline: .11em; }
/* The first row supplies a baseline at the fraction bar, not at its numerator. */
${scope} .eq-axis { grid-area: 1 / 1; align-self: end; justify-self: start; visibility: hidden; inline-size: 0; line-height: 0; }
${scope} .eq-numerator { grid-area: 1 / 1; padding: 0 .25em .12em; border-block-end: 2px solid var(--va-ink); }
${scope} .eq-denominator { grid-area: 2 / 1; padding: .19em .25em 0; }
${scope} .eq-root { display: inline-grid; grid-template-columns: .66em minmax(0, 1fr); align-items: stretch; vertical-align: middle; }
${scope} .eq-root svg { inline-size: 100%; block-size: 100%; min-block-size: 1em; color: var(--va-ink); }
${scope} .eq-radicand { border-block-start: 2px solid var(--va-ink); padding-inline: .11em .2em; }
${scope} .eq-key { display: flex; flex-wrap: wrap; gap: .35rem .55rem; padding: 0; list-style: none; margin-block: .65rem 0; }
${scope} .eq-key summary { cursor: pointer; min-block-size: 32px; padding: .23rem .55rem; border: 1px solid var(--va-rule); border-radius: 4px; line-height: 1.45; }
${scope} .eq-key summary span { font: 500 16px/1.4 'Source Serif 4', Georgia, serif; }
${scope} .eq-key math { font-size: inherit; }
${scope} .eq-key details[open] summary { background: var(--va-hue-tint); border-color: var(--va-hue-ink); }
${scope} .eq-key p { margin: .3rem .2rem; font: 15px/1.45 'Source Serif 4', Georgia, serif; max-inline-size: 24em; }
${scope} .eq-inspect p { display: none; margin: .45rem 0 0; font-size: .86rem; }
${Array.from({ length: termLimit }, (_, i) => `${scope}:has(.eq-term[data-eq-term="${i}"]:is(:hover, :focus-visible)) .eq-key [data-eq-term="${i}"] summary,
${scope}:has(.eq-key [data-eq-term="${i}"] :is(summary:hover, summary:focus-visible, details[open])) .eq-term[data-eq-term="${i}"] { background: var(--va-hue-tint); text-decoration: underline; text-underline-offset: .16em; }
${scope}:has(.eq-term[data-eq-term="${i}"]:is(:hover, :focus-visible)) .eq-inspect [data-eq-term="${i}"] { display: block; }`).join('\n')}
@media (forced-colors: active) {
  ${scope} :is(.eq-term, .eq-formula, .eq-numerator, .eq-radicand, .eq-key summary) { border-color: currentColor; }
}`;

function example(level, caption, prompt, formula, meanings) {
  const claims = { formula }, entities = meanings.map(([label, description], i) => {
    const id = `term-${i}`;
    claims[`${id}-label`] = label;
    claims[`${id}-note`] = description;
    return { id, label: `${id}-label`, description: `${id}-note` };
  });
  const dataset = exampleIndex({ claims, entities }, { title: 'Equation term lookup', category: 'Term', measure: 'Order of first appearance', rows: orderedIndex(meanings.map(([label]) => label)) });
  return withTextTable(specimen(id, level, { caption, prompt, passage: `${formula}\n${meanings.map(([label, meaning]) => `${label}: ${meaning}`).join(' ')}`,
    claims, entities, datasets: [dataset], fields: { formula: 'formula', annotations: meanings.map((_, i) => `term-${i}`), indexDataset: dataset.id },
    keep: { claims: ['formula'], entities: meanings.map((_, i) => `term-${i}`) } }), 'Equation term meanings', ['Term', 'Meaning'],
    entities.slice(0, meanings.length).map(({ label, description }) => [{ claim: label }, { claim: description }]));
}
export const examples = [
  example('introductory', 'Half a rectangle makes the triangle', 'Geometry: help a learner see why the triangle’s area is half the product of base and height.', 'A = b*h/2',
    [['A', 'Area of the triangle.'], ['b', 'Length of the chosen base.'], ['h', 'Height measured perpendicular to that base.'], ['2', 'Divide by two: the matching rectangle has twice the area.']]),
  example('advanced', 'Reading the time-dilation equation', 'Special relativity: distinguish the two time intervals, then locate the whole expression that scales the proper time.', 'Δt = Δt_0 / sqrt(1 - v^2/c^2)',
    [['Δt', 'Elapsed time in the frame where the clock is moving.'], ['Δt_0', 'Proper time between the events, measured by the moving clock.'],
      ['1', 'The speed-dependent term is subtracted from one.'], ['v', 'Speed of the moving clock in that frame.'], ['c', 'Speed of light in vacuum.']]),
];
