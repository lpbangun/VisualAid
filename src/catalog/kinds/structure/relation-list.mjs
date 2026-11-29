import { object, requireAt } from '../../contracts.mjs';
import { renderBlock } from '../../frame.mjs';
import { scoped } from '../../lib/structure/presentation.mjs';
import { bindRelations, entities, relationAlt, relationExample, relationships } from '../../lib/structure/relations.mjs';

export const id = 'relation-list';
export const schema = object({ relationships: { ...relationships, minItems: 0, maxItems: 36 }, entities }, ['relationships']);
export function compile(fields, ctx) {
  requireAt(fields.relationships.length || fields.entities?.length, '/fields', 'Select at least one part or relationship.');
  const alt = relationAlt(bindRelations(fields, ctx));
  return { spec: { alt }, alt, diagnostics: [] };
}
export const render = ({ alt }) => `<div class="st-relations">${alt.map((block, i) => {
  const heading = i ? 'Relationships' : 'Parts';
  return `<section aria-label="${heading}"><strong>${heading}</strong>${renderBlock(block)}</section>`;
}).join('')}</div>`;
export const styles = scoped(id, `
$ .st-relations { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 17rem), 1fr)); gap: .8rem 1.1rem; }
$ .st-relations > section { border-block-start: 1px solid var(--va-rule); padding-block-start: .4rem; }
$ .st-relations ul { margin-block: .35rem 0; padding-inline-start: 1.15rem; }
$ .st-relations li + li { margin-block-start: .3rem; }
`);

export const examples = [
  relationExample(id, 'introductory', { caption: 'Who knows whose identity?', prompt: 'Literature, early secondary: make the relationships in the scene easy to read aloud.',
    parts: [['viola', 'Viola', 'Viola is disguised as Cesario.'], ['olivia', 'Olivia', 'Olivia takes Cesario to be a young man.'], ['orse', 'Orsino', 'Orsino sends Cesario to speak for him.']],
    links: [['orse', 'viola', 'linked', 'Orsino trusts Viola in her role as Cesario.'], ['olivia', 'viola', 'linked', 'Olivia falls for Cesario without knowing that Cesario is Viola.']] }),
  relationExample(id, 'advanced', { caption: 'Dues and rights in a model manor', prompt: 'Medieval history seminar: distinguish transfers of dues from land-use rights. Treat this as one model manor, not a universal rule.',
    parts: [['tenant', 'Tenant household', 'The household holds a customary strip.'], ['lord', 'Manor lord', 'The lord holds the demesne.'], ['mill', 'Manor mill', 'The mill grinds grain.'], ['common', 'Common pasture', 'The pasture is shared under local custom.'], ['reeve', 'Reeve', 'The reeve records services.']],
    links: [['tenant', 'lord', 'flow', 'The household pays rent to the lord.'], ['tenant', 'mill', 'flow', 'The household pays a toll for milling grain.'], ['tenant', 'common', 'linked', 'Custom permits the household to graze animals on the common pasture.'], ['reeve', 'lord', 'flow', 'The reeve reports the recorded services to the lord.']] }),
];
