import { items } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { sequenceExample } from '../../reference/examples.mjs';
import { bindSequence, sequenceSchema } from '../../reference/sequence.mjs';
import { typesetStep } from '../../lib/language/math-layout.mjs';

export const id = 'worked-solution';
export const schema = sequenceSchema;
export function compile(fields, ctx) {
  const { spec: { steps, edges } } = bindSequence(fields, ctx, ['flow', 'above']);
  const rows = steps.map(({ label, description }, i) => {
    const firstEquals = label.indexOf('=');
    const parts = [label.slice(0, firstEquals).trim(), label.slice(firstEquals + 1).trim()];
    const equality = firstEquals > 0 && parts.every(Boolean) ? parts : null;
    return { label, description, reason: edges[i - 1] ?? null, equality };
  });
  return { spec: { rows }, alt: [items(rows.map(({ label, description, reason }) => `${label} — ${reason ? `${reason} ` : ''}${description}`))], diagnostics: [] };
}
export const fallback = fields => fields;

export function render({ rows }) {
  return `<ol class="solution-ledger" role="list" aria-label="Worked solution">${rows.map(({ label, description, reason, equality }, i) =>
    `<li><span class="solution-number" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span>
      ${equality ? `<span class="solution-left">${typesetStep(equality[0])}</span><span class="solution-equals">=</span><span class="solution-right">${typesetStep(equality[1])}</span>` : `<span class="solution-expression">${typesetStep(label)}</span>`}
      <details><summary aria-label="${i ? 'Why step' : 'About step'} ${i + 1}">${i ? 'Why' : 'Start'}</summary><p>${reason ? `${escape(reason)} ` : ''}${escape(description)}</p></details>
    </li>`).join('')}</ol>`;
}

const scope = '[data-va-kind="worked-solution"]';
export const styles = `
${scope} .solution-ledger { display: grid; grid-template-columns: 2rem minmax(0, max-content) 1rem minmax(0, 1fr) auto; max-inline-size: 960px; margin: 0 auto; padding: 0; list-style: none; }
${scope} li { min-inline-size: 0; grid-column: 1 / -1; display: grid; grid-template-columns: subgrid; align-items: baseline; column-gap: .4rem; padding: .6rem .5rem; background: var(--va-paper-2); border-block-end: 1px solid var(--va-grid); }
${scope} li:first-child { border-block-start: 1px solid var(--va-rule); }
${scope} li:last-child { border-block-end: 1px solid var(--va-rule); }
${scope} li:is(:hover, :focus-within) { background: var(--va-paper-2); }
${scope} .solution-number { grid-column: 1; grid-row: 1; font: .75rem/1.4 'JetBrains Mono', monospace; color: var(--va-hue-ink); border-inline-start: 2px solid var(--va-hue-mark); padding-inline-start: .32em; }
${scope} :is(.solution-left, .solution-right, .solution-equals, .solution-expression) { grid-row: 1; font: 1.2rem/1.45 'Source Serif 4', Georgia, serif; font-variant-numeric: lining-nums tabular-nums; }
${scope} .solution-left { grid-column: 2; text-align: end; }
${scope} .solution-equals { grid-column: 3; text-align: center; }
${scope} .solution-right { grid-column: 4; }
${scope} .solution-expression { grid-column: 2 / 5; }
${scope} details { display: contents; }
${scope} summary { grid-column: 5; grid-row: 1; cursor: pointer; padding: .15rem .3rem; font-size: .82rem; color: var(--va-ink-2); }
${scope} details > p { grid-column: 2 / -1; margin: .25rem 0 .4rem; font: 1rem/1.45 'Source Serif 4', Georgia, serif; }
${scope} math { font-size: inherit; }
${scope} .solution-inline-equals { white-space: pre; }
@media (forced-colors: active) { ${scope} .solution-number { border-color: currentColor; } }`;

export const examples = [
  sequenceExample(id, 'introductory', { caption: 'Isolating x one line at a time', prompt: 'Algebra: show which operation preserves the equality at each step, so a learner can explain the move rather than copy it.', kindOfLink: 'flow',
    steps: [['3x + 5 = 20', 'Start with the given equation.'], ['3x = 15', 'The variable term is now alone on the left.'], ['x = 5', 'This is the value that solves the original equation.']],
    links: ['Subtract 5 from both sides.', 'Divide both sides by 3.'] }),
  sequenceExample(id, 'advanced', { caption: 'Midpoint elasticity from two observations', prompt: 'Economics: make the midpoint denominators and the sign of price elasticity traceable from the two observations.', kindOfLink: 'flow',
    steps: [['(P₁, Q₁) = (8, 120)', 'The initial price is $8 and demand is 120 units.'], ['(P₂, Q₂) = (12, 80)', 'The new price is $12 and demand is 80 units.'],
      ['ΔP/P̄ = 4/10 = 0.4', 'Price rises by 40% of its midpoint value.'], ['ΔQ/Q̄ = −40/100 = −0.4', 'Quantity falls by 40% of its midpoint value.'],
      ['E = −0.4 ÷ 0.4', 'Use the signed quantity change over the price change.'], ['E = −1', 'The magnitude is 1: demand is unit elastic over this interval.']],
    links: ['Compare the two observations.', 'Divide the $4 increase by the $10 midpoint price.', 'Now divide the 40-unit drop by the 100-unit midpoint quantity.',
      'The two changes now have comparable denominators.', 'Evaluate the ratio without dropping the sign.'] }),
];
