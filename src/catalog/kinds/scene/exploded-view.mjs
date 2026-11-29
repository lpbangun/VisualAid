import { identifier, items, list, object, paragraph } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { bindNotes, bindParts, bindRelations, choice, line, LIMIT, notesField, notesHtml, path, relationAlt, relationsField, sceneExample, sceneStyles, shapeGroup, svg } from '../../lib/scene/core.mjs';
import { checkStack, stackFallback } from '../../lib/scene/stack.mjs';
import { axialModel } from '../../lib/scene/models.mjs';
import { objectStyles, renderObject } from '../../lib/scene/object-figure.mjs';
export { mount } from '../../lib/scene/object-mount.mjs';

export const id = 'exploded-view';
// An axial assembly, drawn in oblique projection. Profiles are selections, not free geometry.
const part = object({ entity: identifier, profile: choice('disc', 'ring', 'shaft', 'block', 'plate', 'cup', 'lens', 'drain-pot', 'screen', 'saucer'), span: choice('small', 'medium', 'wide') }, ['entity']);
export const schema = object({ parts: list(part, 2, LIMIT), relations: relationsField, notes: notesField }, ['parts']);

export function compile({ parts, relations = [], notes }, ctx) {
  const pieces = bindParts(parts, ctx).map(p => ({ ...p, profile: p.profile ?? 'block', span: p.span ?? 'medium' }));
  const links = bindRelations(relations, pieces, ctx);
  checkStack(links, pieces);
  const boundNotes = bindNotes(ctx, notes);
  return { spec: { pieces, ...axialModel(pieces), assemblyLinks: links, notes: boundNotes }, alt: [paragraph(orientation), items(pieces.map(p => `${p.label} (${p.span} ${p.profile} silhouette): ${p.description}`)), ...relationAlt(links), ...boundNotes.map(paragraph)], diagnostics: [] };
}

const orientation = 'Assembly axis, top to bottom. Gaps are exaggerated; parts are not to scale.';
const ellipse = (x, y, rx, ry, cls) => `<ellipse class="${cls}" cx="${x}" cy="${y}" rx="${rx}" ry="${ry}"/>`;
function silhouette(profile, rx) {
  profile = ({'drain-pot':'cup', screen:'disc', saucer:'ring'})[profile] ?? profile;
  if (profile === 'shaft') rx = Math.round(rx * .29);
  const ry = Math.max(5, Math.round(rx * .24));
  const h = { disc: 8, ring: 5, shaft: 31, block: 17, plate: 5, cup: 24, lens: 9 }[profile];
  if (profile === 'block' || profile === 'plate') {
    const left = -rx, mid = rx - 21, skew = 12;
    return path(`M ${left} 0 H ${mid} V ${h} H ${left} Z`, 'scene-face') + path(`M ${mid} 0 l 21 -${skew} v ${h} l -21 ${skew} Z`, 'scene-shade') + path(`M ${left} 0 l 21 -${skew} H ${rx} L ${mid} 0 Z`, 'scene-paper');
  }
  const wall = path(`M ${-rx} 0 v ${h} a ${rx} ${ry} 0 0 0 ${rx * 2} 0 V 0 Z`, 'scene-face');
  const upper = ellipse(0, 0, rx, ry, profile === 'lens' ? 'scene-face' : 'scene-paper');
  if (profile === 'ring' || profile === 'cup') {
    const hole = rx - (profile === 'ring' ? 9 : 6), innerY = ry - 2;
    return wall + upper + ellipse(0, 0, hole, innerY, profile === 'ring' ? 'scene-paper' : 'scene-shade') + path(`M ${-hole + 3} ${Math.floor(innerY / 2)} Q 0 ${-innerY - 1} ${hole - 3} ${Math.floor(innerY / 2)}`, 'scene-leader');
  }
  if (profile === 'lens') return wall + upper + path(`M ${-Math.round(rx * .7)} 0 Q 0 ${-ry - 4} ${Math.round(rx * .7)} 0`, 'scene-leader');
  return wall + upper;
}

export function render(spec, ctx) {
  const {pieces,notes}=spec;
  const x = 120, y = 49;
  const rows = pieces.map((p, i) => {
    const rx = { small: 39, medium: 57, wide: 75 }[p.span];
    const edge = x + (p.profile === 'shaft' ? Math.round(rx * .29) : rx);
    const drawing = shapeGroup(i, p, `<g transform="translate(${x} ${y - 3})">${silhouette(p.profile, rx)}</g>`) +
      line(edge, y, 234, y) + `<circle class="ev-terminal" cx="234" cy="${y}" r="2.5"/>`;
    return `<li><div class="ev-drawing">${svg(480, 196, `<g transform="scale(2)">${drawing}</g>`)}</div><div class="ev-copy"><bdi>${escape(p.label)}</bdi><span><bdi>${escape(p.description)}</bdi></span></div></li>`;
  }).join('');
  return `${renderObject(spec,ctx)}<div class="ev-sheet"><div class="ev-head"><span>Axial projection</span><span>Assembly order</span></div><ol class="ev-grid" aria-label="Assembly order">${rows}</ol></div>${notesHtml([orientation, ...notes])}`;
}

export const fallback = (fields, spec) => stackFallback(fields, { links: spec.assemblyLinks });
export const styles = objectStyles(id) + sceneStyles(id, `
[data-va-kind="${id}"] .ev-sheet { max-inline-size: 960px; margin-inline: auto; background: var(--va-paper-2); border: 1px solid var(--va-grid); border-radius: 8px; padding: 12px; }
[data-va-kind="${id}"] :is(.ev-grid > li,.ev-head) { display: grid; grid-template-columns: minmax(0, .88fr) minmax(0, 1.12fr); }
[data-va-kind="${id}"] .ev-head { color: var(--va-hue-ink); font: 500 12px/1.3 'JetBrains Mono', monospace; border-block-end: 1px solid var(--va-grid); padding-block-end: 7px; }
[data-va-kind="${id}"] .ev-grid .scene-leader { vector-effect: non-scaling-stroke; }
[data-va-kind="${id}"] .ev-terminal { fill: var(--va-hue-ink); }
[data-va-kind="${id}"] .ev-grid { margin: 0; padding: 0; list-style: none; }
[data-va-kind="${id}"] .ev-grid li { min-block-size: 86px; }
[data-va-kind="${id}"] .ev-drawing { display: grid; align-items: center; position: relative; }
[data-va-kind="${id}"] .ev-drawing::before { content: ''; position: absolute; inset-block: 0; inset-inline-start: 50%; border-inline-start: 1px dashed var(--va-muted); }
[data-va-kind="${id}"] .ev-drawing svg { position: relative; }
[data-va-kind="${id}"] .ev-copy { display: flex; flex-direction: column; justify-content: center; padding: 8px 0 8px 3px; border-block-end: 1px solid var(--va-grid); font: 500 17px/1.2 'Source Serif 4', Georgia, serif; }
[data-va-kind="${id}"] .ev-copy > span { margin-block-start: 4px; font: 13px/1.35 'Inter Tight', system-ui, sans-serif; color: var(--va-ink-3); }
@media (forced-colors: active) { [data-va-kind="${id}"] .ev-terminal { fill: currentColor; } }
`);

function assembly(level, caption, prompt, records, joining) {
  const links = records.slice(1).map(([to], i) => [`fit-${i}`, 'linked', records[i][0], to, joining[i]]);
  return sceneExample(id, level, { caption, prompt, parts: records.map(r => r.slice(0, 3)), links,
    fields: { parts: records.map(([entity, , , profile, span]) => ({ entity, profile, span })), relations: links.map(r => r[0]) } });
}

export const examples = [
  assembly('introductory', 'A plant pot that can drain', 'For a school horticulture notebook, show which pieces the water passes through and how the pot sits over the saucer.', [
    ['pot', 'Nursery pot', 'The pot holds the plant. The floor has a drainage opening.', 'drain-pot', 'medium'], ['screen', 'Drain screen', 'The round screen catches loose growing medium while letting water pass.', 'screen', 'small'], ['saucer', 'Saucer', 'The saucer catches water below the pot.', 'saucer', 'wide'],
  ], ['In the assembled pot the screen seats under the drainage opening.', 'The saucer sits below the screen.']),
  assembly('advanced', 'How a two-element lens seats in its barrel', 'For a university optical fabrication notebook, trace the parts along the optical axis and locate the spacer that fixes the lens separation.', [
    ['retainer', 'Retaining ring', 'The ring screws into the barrel and retains the stack.', 'ring', 'medium'], ['front', 'Front lens', 'The front lens seats against the spacer.', 'lens', 'medium'], ['spacer', 'Precision spacer', 'The spacer fixes the separation of the lens elements.', 'ring', 'medium'], ['rear', 'Rear lens', 'The rear lens seats on the lower support.', 'lens', 'medium'], ['washer', 'Spring washer', 'The spring washer supports the stack against the barrel shoulder.', 'ring', 'medium'], ['barrel', 'Lens barrel', 'The barrel holds the stack on the optical axis.', 'cup', 'wide'],
  ], ['The retaining ring bears on the front element’s rim.', 'The front lens contacts the upper edge of the spacer.', 'The rear lens seats against the lower edge of the spacer.', 'The rear lens rests on the spring washer.', 'The washer sits on the barrel shoulder.']),
];
