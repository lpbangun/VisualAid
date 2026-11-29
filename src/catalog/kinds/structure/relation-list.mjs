import { object, requireAt } from '../../contracts.mjs';
import { renderBlock } from '../../frame.mjs';
import { scoped } from '../../lib/structure/presentation.mjs';
import { labelFace, readingFace } from '../../lib/process/figure-type.mjs';
import { layeredDiagram, layeredStyles } from '../../lib/process/layered.mjs';
import { bindRelations, entities, relationAlt, relationExample, relationships } from '../../lib/structure/relations.mjs';

export const id = 'relation-list';
export const schema = object({ relationships: { ...relationships, minItems: 0, maxItems: 36 }, entities }, ['relationships']);
export function compile(fields, ctx) {
  requireAt(fields.relationships.length || fields.entities?.length, '/fields', 'Select at least one part or relationship.');
  const graph = bindRelations(fields, ctx);
  const alt = relationAlt(graph);
  return { spec: { ...graph, alt }, alt, diagnostics: [] };
}
export const render = ({ alt, nodes, edges }) => `<div class="st-relations">${edges.length ? `<div class="st-relation-map" aria-hidden="true"><p>Relationship map</p>${layeredDiagram({nodes:nodes.map(({id,label})=>({id,label})),edges,overview:true})}</div>` : ''}<div class="st-relation-copy">${alt.map((block, i) => {
  const heading = i ? 'Relationships' : 'Parts';
  return `<section aria-label="${heading}"><strong>${heading}</strong>${renderBlock(block)}</section>`;
}).join('')}</div></div>`;
export const styles = layeredStyles(id) + scoped(id, `
$ .st-relations { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr)); gap: .8rem 1.1rem; }
$ .st-relation-copy { display:grid; gap:8px; }
$ .st-relation-map { min-inline-size:0; align-self:start; background:var(--va-paper-2); border:1px solid var(--va-grid); border-radius:8px; padding:6px; }
$ .st-relation-map > p { margin:4px; font:${labelFace()}; color:var(--va-hue-ink); }
$ .st-relation-copy > section { background: var(--va-paper-2); border: 1px solid var(--va-grid); border-radius: 8px; padding: 12px; }
$ .st-relations strong { font: ${labelFace()}; color: var(--va-hue-ink); }
$ .st-relations ul { margin: 6px 0 0; padding: 0; list-style: none; }
$ .st-relations li { padding: 7px 3px; border-block-start: 1px solid var(--va-grid); font: ${readingFace()}; }
`);

export const examples = [
  relationExample(id, 'introductory', { caption: 'Who knows whose identity?', prompt: 'Literature, early secondary: make the relationships in the scene easy to read aloud.',
    parts: [['viola', 'Viola', 'Viola is disguised as Cesario.'], ['olivia', 'Olivia', 'Olivia takes Cesario to be a young man.'], ['orse', 'Orsino', 'Orsino sends Cesario to speak for him.']],
    links: [['orse', 'viola', 'linked', 'Orsino trusts Viola in her role as Cesario.'], ['olivia', 'viola', 'linked', 'Olivia falls for Cesario without knowing that Cesario is Viola.']] }),
  relationExample(id, 'advanced', { caption: 'Dues and rights in a model manor', prompt: 'Medieval history seminar: distinguish transfers of dues from land-use rights. Treat this as one model manor, not a universal rule.',
    parts: [['tenant', 'Tenant household', 'The household holds a customary strip.'], ['lord', 'Manor lord', 'The lord holds the demesne.'], ['mill', 'Manor mill', 'The mill grinds grain.'], ['common', 'Common pasture', 'The pasture is shared under local custom.'], ['reeve', 'Reeve', 'The reeve records services.']],
    links: [['tenant', 'lord', 'flow', 'The household pays rent to the lord.'], ['tenant', 'mill', 'flow', 'The household pays a toll for milling grain.'], ['tenant', 'common', 'linked', 'Custom permits the household to graze animals on the common pasture.'], ['reeve', 'lord', 'flow', 'The reeve reports the recorded services to the lord.']] }),
];
