import { reading, plate, inspectionStyles } from './inspection.mjs';
export { mount } from './inspection.mjs';
import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { specimen } from '../../reference/examples.mjs';
import { checkedIndex, checkedTextRows, exampleIndex, indexFallback, orderedIndex } from '../../lib/language/evidence.mjs';
import { withTextTable } from '../../lib/table-evidence.mjs';
import { notation, parseFormula, termLimit, typesetStep } from '../../lib/language/math-layout.mjs';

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

// Render the checked AST as one MathML expression. The browser stretches
// roots and lays out nested fraction rules using the same math metrics.
function draw(nodes, index, terms, marked = true) {
  const n = nodes[index];
  const get = k => draw(nodes,n[k],terms,marked);
  const wrap = (tag, body) => `<${tag}${tag==='mi'?' mathvariant="normal"':''}>${body}</${tag}>`;
  const op = text => wrap('mo',escape(text));
  const termMark=(i,body)=>{
    const {label,description}=terms[i];
    return `<mpadded width="+8px" height="+4px" depth="+4px" lspace="4px" ${reading(`term-${i}`,label.replace(/_([0-9])/g,(_,digit)=>'₀₁₂₃₄₅₆₇₈₉'[digit]),description,'blue',`meaning-${i}`)}>${body}</mpadded>`;
  };
  switch (n.type) {
    case 'literal': return wrap(/^\d/.test(n.text) ? 'mn' : 'mi', escape(n.text));
    case 'term': return marked ? termMark(n.index,get('body')) : get('body');
    case 'sum': return wrap('mrow',get('first') + n.rest.map(({op:s,body})=>op(s)+draw(nodes,body,terms,marked)).join(''));
    case 'unary': return wrap('mrow',op(n.op)+get('body'));
    case 'product': return wrap('mrow',get('left')+op(n.op)+get('right'));
    case 'group': return wrap('mrow',op('(')+get('body')+op(')'));
    case 'sub': case 'sup': {
      const tag=n.type==='sub'?'msub':'msup', base=nodes[n.base];
      if(marked && base.type==='term') return termMark(base.index,wrap(tag,draw(nodes,base.body,terms,false)+get('script')));
      return wrap(tag,get('base')+get('script'));
    }
    case 'frac': return wrap('mfrac',get('numerator')+get('denominator'));
    case 'root': return wrap('msqrt',get('body'));
    default: throw new TypeError('Unknown math node');
  }
}

export function render({ nodes, sides, terms }) {
  const expression = `<math display="block" class="eq-formula">${draw(nodes,sides[0],terms)}<mo>=</mo>${draw(nodes,sides[1],terms)}</math>`;
  const key = `<dl class="eq-key" aria-label="Term meanings">${terms.map(({label,description},i)=>`<div data-va-link="meaning-${i}"><dt>${typesetStep(label)}</dt><dd>${escape(description)}</dd></div>`).join('')}</dl>`;
  return plate('Inspect equation terms',expression+key);
}

const scope = '[data-va-kind="equation-breakdown"]';
export const styles = inspectionStyles(scope) + `
${scope} .eq-formula { font-size: clamp(28px, 5vw, 44px); padding:16px 4px; margin:0 0 12px; background:var(--va-paper); border:1px solid var(--va-grid); border-radius:8px; overflow:auto; }
${scope} .eq-formula [data-va-part-datum] { cursor:default; }
.va-frame ${scope} .eq-formula [data-va-focused] { outline:2px solid var(--va-blue-mark); outline-offset:-2px; background:var(--va-blue-tint); }
${scope} .eq-key { margin:0; display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:8px 16px; }
${scope} .eq-key > :last-child:nth-child(odd) { grid-column:1/-1; }
@media(max-width:540px) { ${scope} .eq-key { grid-template-columns:minmax(0,1fr); } }
${scope} .eq-key > div { display:grid; grid-template-columns:minmax(52px,auto) minmax(0,1fr); align-items:start; gap:10px; padding:8px; border-top:1px solid var(--va-grid); }
${scope} .eq-key dt { font-size:19px; color:var(--va-blue-ink); }
${scope} .eq-key dd { margin:0; }
`;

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
