import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { specimen } from '../../reference/examples.mjs';
import { labelFace, readingFace, titleFace } from '../../lib/process/figure-type.mjs';

export const id = 'definition-card';
export const schema = object({
  term: { ...identifier, description: 'Entity whose label is the term and whose description is its definition.' },
  examples: list({ ...identifier, description: 'Entity naming a case and explaining why it fits the definition.' }, 1, 4),
  nonExamples: list({ ...identifier, description: 'Entity naming a case and explaining why it does not fit the definition.' }, 1, 4),
});
export function compile({ term, examples, nonExamples }, ctx) {
  const definition = ctx.entity(term, '/fields/term');
  const seen = new Set();
  const bind = (ids, field) => ids.map((id, i) => {
    const at = `/fields/${field}/${i}`;
    const example = ctx.entity(id, at);
    requireAt(id !== term && !seen.has(example.label), at, 'Each case needs a distinct label and must not be the term itself.', { code: 'case-mismatch' });
    seen.add(example.label);
    return example;
  });
  const fits = bind(examples, 'examples'), misses = bind(nonExamples, 'nonExamples');
  return { spec: { definition, fits, misses }, alt: [paragraph(`${definition.label} — ${definition.description}`), table(['Case', 'Classification', 'Reason'], [
    ...fits.map(e => [e.label, 'Example', e.description]), ...misses.map(e => [e.label, 'Non-example', e.description]),
  ])], diagnostics: [] };
}

import { reading, plate, inspectionStyles } from './inspection.mjs';
export { mount } from './inspection.mjs';

export function render({ definition, fits, misses }) {
  const lane = (title, cases, fits) => {
    const path = fits ? 'M3 10L8 15L17 5' : 'M5 5L15 15M15 5L5 15';
    const glyph = `<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true" focusable="false"><path d="${path}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
    const hue = fits ? 'blue' : 'magenta';
    return `<section class="definition-lane" data-va-hue="${hue}"><h3>${glyph}${title}</h3><ul role="list">${cases.map(({ label, description },i) =>
      `<li ${reading(`${hue}-${i}`,label,[['Class',title],['Reason',description]],hue)}><strong>${escape(label)}</strong><p>${escape(description)}</p></li>`).join('')}</ul></section>`;
  };
  return plate('Inspect definition and cases', `<dl class="definition-entry" ${reading('definition',definition.label,definition.description)}><dt>${escape(definition.label)}</dt><dd>${escape(definition.description)}</dd></dl>
    <div class="definition-lanes">${lane('Fits', fits, true)}${lane('Does not fit', misses, false)}</div>`);
}

const scope = '[data-va-kind="definition-card"]';
export const styles = inspectionStyles(scope) + `
${scope} .definition-entry { padding: .45rem .7rem .55rem; margin: 0 0 .8rem; background: var(--va-hue-tint); border-inline-start: 3px solid var(--va-hue-mark); }
${scope} dt { font:650 22px var(--va-sans); }
${scope} dd { margin:4px 0 0; font:17px/1.5 var(--va-sans); }
${scope} .definition-lanes { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr)); gap: .65rem 1.1rem; }
${scope} h3 { display: flex; align-items: center; gap: .4rem; margin: 0; padding: .26rem .35rem; border-block-end: 1px solid var(--va-rule); font: ${labelFace()}; }
${scope} h3 svg { flex: none; color: var(--va-hue-ink); }
${scope} ul { padding: 0; list-style: none; margin: 0; }
${scope} li + li { border-block-start: 1px solid var(--va-grid); }
${scope} .definition-lane { border: 1px solid var(--va-grid); background: var(--va-paper-2); border-radius: 6px; padding: 8px; }
${scope} .definition-lane li { padding:8px 6px; }
${scope} .definition-lane h3 { background:var(--va-hue-tint); border-color:var(--va-hue-mark); }
${scope} p { font:15px/1.5 var(--va-sans); margin:4px 0 0; }
@media (forced-colors: active) { ${scope} :is(.definition-entry, h3) { border-color: currentColor; } }`;

function example(level, caption, prompt, term, definition, yes, no) {
  const claims = {}, entities = [];
  const bind = (id, label, description) => {
    claims[id] = label;
    claims[`${id}-note`] = description;
    entities.push({ id, label: id, description: `${id}-note` });
    return id;
  };
  const fields = { term: bind('term', term, definition), examples: yes.map(([label, why], i) => bind(`example-${i}`, label, why)),
    nonExamples: no.map(([label, why], i) => bind(`non-example-${i}`, label, why)) };
  const notes = rows => rows.map(([label, why]) => `${label}: ${why}`).join(' ');
  return specimen(id, level, { caption, prompt, passage: `${term}: ${definition}\nExamples: ${notes(yes)}\nNon-examples: ${notes(no)}`,
    claims, entities, fields, keep: { entities: entities.map(e => e.id) } });
}
export const examples = [
  example('introductory', 'A comparison without “like” or “as”', 'Literature: show why a metaphor is more than a vivid description. Use the near miss to distinguish it from a simile.',
    'Metaphor', 'A figure of speech that describes one thing in terms of another without explicitly saying they are similar.',
    [['“The classroom was a zoo.”', 'It describes the classroom as a zoo to suggest noise and bustle.']],
    [['“The classroom was like a zoo.”', 'The word “like” makes the comparison explicit. This is a simile.']]),
  example('advanced', 'Reading redox by oxidation state', 'Chemistry: decide whether a reaction is redox by checking whether oxidation states change, rather than judging from the visible products.',
    'Redox reaction', 'A reaction in which at least one atom’s oxidation state increases and at least one atom’s oxidation state decreases.',
    [['Zn + Cu²⁺ → Zn²⁺ + Cu', 'Zinc goes from 0 to +2; copper goes from +2 to 0.'], ['2 H₂O₂ → 2 H₂O + O₂', 'Oxygen starts at −1. Some decreases to −2 in water and some increases to 0 in oxygen gas.']],
    [['H⁺ + OH⁻ → H₂O', 'Hydrogen stays at +1 and oxygen stays at −2. This is neutralization without redox.'],
      ['Ag⁺ + Cl⁻ → AgCl', 'Silver stays at +1 and chlorine stays at −1. The solid forms without an oxidation-state change.']]),
];
