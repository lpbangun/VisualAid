import { identifier, items, list, object, requireAt } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { specimen } from '../../reference/examples.mjs';
import { keyRadius } from '../presentation.mjs';

export const LIMIT = 12;
export const integer = (minimum, maximum) => ({ type: 'integer', minimum, maximum });
export const choice = (...values) => ({ type: 'string', enum: values });
export const point = (xMax, yMax) => object({ x: integer(0, xMax), y: integer(0, yMax) });
export const box = (xMax, yMax) => object({ ...point(xMax, yMax).properties, width: integer(1, xMax), height: integer(1, yMax) });
export const relationsField = list(identifier, 0, 36);
export const notesField = list(identifier, 1, 8);
export const geometry = (test, at, message, repair) => requireAt(test, at, message, { code: 'geometry-conflict', repair });

export function unique(seen, value, path) {
  requireAt(!seen.has(value), path, 'This reference already has a mark in the figure.', { code: 'duplicate-mark', repair: 'Use each entity or relationship only once. Use separate brief entities for distinct instances.' });
  seen.add(value);
}

export function bindParts(parts, ctx, field = 'parts', seen = new Set()) {
  return parts.map((part, i) => {
    const at = `/fields/${field}/${i}/entity`;
    unique(seen, part.entity, at);
    return { ...part, ...ctx.entity(part.entity, at) };
  });
}

export function bindLink(id, byId, ctx, at) {
  const r = ctx.relation(id, at);
  requireAt(byId.has(r.from) && byId.has(r.to), at, 'Both ends of a relationship must be drawn.', { code: 'relationship-mismatch', repair: 'Draw both bound entities or choose a relationship between drawn parts.' });
  return { ...r, a: byId.get(r.from), b: byId.get(r.to) };
}

export function bindRelations(ids, parts, ctx) {
  const byId = new Map(parts.map(p => [p.id, p]));
  return ids.map((id, i) => bindLink(id, byId, ctx, `/fields/relations/${i}`));
}

export const relationAlt = relations => relations.length ? [items(relations.map(r => `${r.fromEntity.label} ${r.kind === 'flow' ? '→' : '—'} ${r.toEntity.label}: ${r.text}`), false)] : [];
export const bindNotes = (ctx, ids = []) => ids.map((id, i) => ctx.claim(id, `/fields/notes/${i}`));
export function relationsFallback({ parts, marks, relations = [], wires }, spec) {
  const entities = (parts ?? marks).map(part => part.entity);
  const relationships = wires ? wires.map(wire => wire.relation) : relations;
  const drawn = spec?.parts ?? spec?.placed;
  if (relationships.length > 36 || (drawn && new Set(drawn.map(p => p.label)).size !== drawn.length)) return null;
  return { relationships, entities };
}

export function sceneExample(kind, level, { caption, prompt, parts, links, fields, notes = {}, datasets = [], need = 'spatial' }) {
  const claims = { ...notes }, entities = [], relationships = [];
  for (const [id, label, description] of parts) {
    const labelId = `${id}-label`, descriptionId = `${id}-description`;
    claims[labelId] = label; claims[descriptionId] = description;
    entities.push({ id, label: labelId, description: descriptionId });
  }
  for (const [id, kind, from, to, text] of links) {
    claims[id] = text;
    relationships.push({ id, kind, from, to, claim: id });
  }
  const passage = [...parts.map(([, label, desc]) => `${label}: ${desc}`), ...links.map(link => link[4]), ...Object.values(notes)].join(' ');
  return specimen(kind, level, { caption, prompt, passage, need, claims, entities, relationships, datasets, fields,
    keep: { entities: entities.map(e => e.id), relationships: relationships.map(r => r.id), claims: Object.keys(notes) } });
}

export const n = value => Number(value.toFixed(3));
export const svg = (width, height, body) => `<svg class="scene-svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" aria-hidden="true" focusable="false">${body}</svg>`;
export const line = (x, y, toX, toY, cls = 'scene-leader') => `<path class="${cls}" d="M ${n(x)} ${n(y)} L ${n(toX)} ${n(toY)}"/>`;
export const path = (d, cls = 'scene-edge') => `<path class="${cls}" d="${d}"/>`;
export const title = (x, y, value, anchor = 'start') => `<text class="scene-svg-label" x="${x}" y="${y}" text-anchor="${anchor}">${escape(value)}</text>`;
export const shapeGroup = (i, part, body) => `<g data-scene-part="${i + 1}"><title>${escape(`${part.label}: ${part.description}`)}</title>${body}</g>`;
export function badge(i, x, y) {
  return `<g class="scene-badge" data-scene-part="${i + 1}" transform="translate(${n(x)} ${n(y)})"><path class="scene-badge-edge" d="M -10 -6 L 0 -12 10 -6 V 6 L 0 12 -10 6 Z"/><text y=".5">${i + 1}</text></g>`;
}

export function key(parts, { format = p => ({ description: p.description, tag: '' }), label = 'Figure key' } = {}) {
  return `<ol class="scene-key" aria-label="${escape(label)}" role="list">${parts.map((p, i) => {
    const { description, tag } = format(p);
    return `<li><details data-scene-key="${i + 1}"><summary><span class="scene-index" aria-hidden="true">${i + 1}</span><span><bdi>${escape(p.label)}</bdi>${tag ? `<small><bdi>${escape(tag)}</bdi></small>` : ''}</span><span class="scene-disclosure" aria-hidden="true"></span></summary><p><bdi>${escape(description)}</bdi></p></details></li>`;
  }).join('')}</ol>`;
}

export const notesHtml = notes => notes.map(note => `<p class="scene-note"><bdi>${escape(note)}</bdi></p>`).join('');
export const composition = (drawing, legend, notes = []) => `<div class="scene-composition">${drawing}${legend}</div>${notesHtml(notes)}`;

export function sceneStyles(id, extra = '', { side = false } = {}) {
  const s = `[data-va-kind="${id}"]`;
  return `
${s} .scene-composition { display: grid; align-items: center; gap: .65rem 1.15rem; }
${side ? `${s} .scene-composition { grid-template-columns: repeat(auto-fit, minmax(min(100%, 14rem), 1fr)); }` : ''}
${s} .scene-svg { display: block; inline-size: 100%; min-inline-size: 0; block-size: auto; margin-inline: auto; }
${s} .scene-edge, ${s} .scene-face, ${s} .scene-shade, ${s} .scene-paper, ${s} .scene-leader, ${s} .scene-guide, ${s} .scene-hatch { stroke-linejoin: round; stroke-linecap: round; }
${s} .scene-edge { fill: none; stroke: var(--va-ink-2); stroke-width: 2; }
${s} .scene-face { fill: var(--va-hue-tint); stroke: var(--va-hue-mark); stroke-width: 1.75; }
${s} .scene-paper { fill: var(--va-paper); stroke: var(--va-ink-2); stroke-width: 1.5; }
${s} .scene-shade { fill: var(--va-paper-3); stroke: var(--va-ink-2); stroke-width: 1.5; }
${s} .scene-leader { fill: none; stroke: var(--va-muted); stroke-width: 1.4; }
${s} .scene-guide { fill: none; stroke: var(--va-muted); stroke-width: 1.35; stroke-dasharray: 4 4; }
${s} .scene-hatch { fill: none; stroke: var(--va-hue-ink); stroke-width: 1.1; }
${s} .scene-svg-label { fill: var(--va-ink-2); font: 650 13px system-ui, sans-serif; }
${s} .scene-badge-edge { fill: var(--va-paper); stroke: var(--va-hue-ink); stroke-width: 1.45; }
${s} .scene-badge text { fill: var(--va-ink); font: 700 12px system-ui, sans-serif; text-anchor: middle; dominant-baseline: central; }
${s} .scene-key { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 9.5rem), 1fr)); gap: .2rem .6rem; align-items: start; }
${side ? `${s} .scene-key { grid-template-columns: 1fr; }` : ''}
${s} .scene-key summary { display: grid; grid-template-columns: 1.65rem minmax(0, 1fr) auto; align-items: baseline; gap: .35rem; cursor: pointer; width: 100%; padding: .2rem .35rem; font: 600 .87rem/1.35 system-ui, sans-serif; }
${s} .scene-key summary:hover, ${s} .scene-key summary:focus-visible { background: var(--va-paper-2); }
${s} .scene-key summary small { display: block; color: var(--va-ink-3); font-weight: 500; font-size: .76rem; }
${s} .scene-key summary .scene-index { text-align: center; color: var(--va-hue-ink); border: 1px solid var(--va-hue-ink); border-radius: ${keyRadius}; }
${s} .scene-disclosure::after { content: '+'; color: var(--va-ink-3); }
${s} .scene-key details[open] .scene-disclosure::after { content: '−'; }
${s} .scene-key p { margin: .25rem .3rem .65rem 2.35rem; font-size: .85rem; line-height: 1.4; }
${s} .scene-note { font-size: .85rem; color: var(--va-ink-3); }
${Array.from({ length: LIMIT }, (_, i) => `${s}:has([data-scene-key="${i + 1}"] > summary:is(:hover, :focus-visible)) [data-scene-part="${i + 1}"] :is(.scene-face, .scene-edge, .scene-paper, .scene-badge-edge) { stroke-width: 3; }`).join('\n')}
@media (forced-colors: active) {
  ${s} :is(.scene-edge, .scene-face, .scene-shade, .scene-paper, .scene-leader, .scene-guide, .scene-hatch, .scene-badge-edge) { stroke: currentColor; }
  ${s} :is(.scene-svg-label, .scene-badge text) { fill: currentColor; }
  ${s} .scene-index { border-color: currentColor; }
}
${extra}`;
}
