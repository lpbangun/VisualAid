import { reading, plate, inspectionStyles } from './inspection.mjs';
export { mount } from './inspection.mjs';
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
  return plate('Inspect solution steps', `<ol class="solution-ledger" role="list" aria-label="Worked solution">${rows.map(({label,description,reason,equality},i)=>
    `<li><span class="solution-expression" ${reading(`step-${i}`,`Step ${i+1}`, [['Equation',label],['Reason',reason ?? description]],'blue',undefined,{readoutOnly:true})}>
      ${equality ? `${typesetStep(equality[0].replace(/(\d)(?=[A-Za-z])/g,'$1*'))}<span class="solution-inline-equals"> = </span>${typesetStep(equality[1])}` : typesetStep(label)}</span>
      <details open><summary>${i ? 'Why' : 'Start'}</summary><p>${reason ? `${escape(reason)} ` : ''}${escape(description)}</p></details></li>`).join('')}</ol>`);
}

const scope = '[data-va-kind="worked-solution"]';
export const styles = inspectionStyles(scope) + `
${scope} .solution-ledger { margin:0; padding:0; list-style:none; }
${scope} .solution-ledger li { display:grid; align-items:start; justify-items:start; grid-template-columns:minmax(0,1fr); gap:4px; border-bottom:1px solid var(--va-grid); padding:8px 0; }
${scope} .solution-expression { padding:4px 8px; font:22px/1.55 var(--va-serif); min-block-size:32px; }
${scope} details { width:100%; }
${scope} summary { width:fit-content; padding:2px 8px; cursor:pointer; color:var(--va-blue-ink); font-weight:650; }
${scope} details > p { margin:4px 8px 6px; }
${scope} math { font-size:inherit; }
${scope} mfrac { math-style:normal; }
${scope} .solution-inline-equals { white-space:pre; }
`;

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
