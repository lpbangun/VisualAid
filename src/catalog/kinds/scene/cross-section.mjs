import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { escape, formatValue } from '../../drawing.mjs';
import { labelFace, readingFace, titleFace } from '../../lib/process/figure-type.mjs';
import { bindNotes, bindParts, bindRelations, choice, composition, line, n, notesField, path, relationAlt, relationsField, sceneExample, sceneStyles, shapeGroup, svg } from '../../lib/scene/core.mjs';
import { checkStack, stackFallback } from '../../lib/scene/stack.mjs';

import { materials, sceneDescriptions, symbolStyles } from '../../lib/scene/symbols2d.mjs';

export const id = 'cross-section';
const layer = object({ entity: identifier, texture: choice('hatch', 'reverse', 'dots', 'strata', 'plain', ...materials) }, ['entity']);
export const schema = object({ parts: list(layer, 2, 8), relations: relationsField, thickness: identifier, notes: notesField }, ['parts', 'relations']);

export function compile({ parts, relations, thickness, notes }, ctx) {
  const layers = bindParts(parts, ctx).map((p, i) => ({ ...p, texture: p.texture ?? ['hatch', 'dots', 'reverse', 'strata'][i % 4], share: 1 / parts.length, value: null }));
  const links = bindRelations(relations, layers, ctx);
  checkStack(links, layers);
  let measure = null;
  if (thickness) {
    const data = ctx.dataset(thickness, '/fields/thickness');
    const heights = new Map(data.rows.map(row => [row.entity, row.y]));
    const sum = data.rows.reduce((total, row) => total + row.y, 0);
    requireAt(data.kind === 'category' && data.rows.length === layers.length && layers.every(p => heights.get(p.id) > 0), '/fields/thickness',
      'Thickness needs exactly one positive measurement for every drawn layer.', { code: 'dataset-mismatch', repair: 'Choose a categorical thickness dataset whose entity IDs match the layers.' });
    for (const p of layers) {
      p.share = heights.get(p.id) / sum;
      // Below two SVG units the boundaries and texture are indistinguishable.
      requireAt(p.share >= .015, '/fields/thickness', 'One layer is too thin to distinguish at this scale.', { code: 'geometry-conflict', repair: 'Use a not-to-scale section or section a smaller subset with its own checked dataset.' });
      p.value = formatValue(heights.get(p.id), data.y.unit);
    }
    measure = data.title;
  }
  const boundNotes = bindNotes(ctx, notes);
  const scaleText = measure ? 'Cut face proportional to measured thickness.' : 'Cut face not to scale.';
  const rows = layers.map((p, i) => [String(i + 1), p.label, ...(measure ? [p.value] : []), p.description]);
  return { spec: { layers, links, notes: boundNotes, scaleText, measure }, alt: [paragraph(scaleText), ...(measure ? [paragraph(measure)] : []),
    table(['From the top', 'Layer', ...(measure ? ['Thickness'] : []), 'Detail'], rows), ...relationAlt(links), ...boundNotes.map(paragraph)], diagnostics: [] };
}

function texture(type, x, y, w, h) {
  const marks = [];
  if (type === 'water') {
    for(let v=6;v<h-3;v+=12) for(let u=4;u<w-23;u+=25) marks.push(path(`M${x+u} ${y+v}q5 -4 10 0t10 0`,'scene-hatch'));
    return marks.join('');
  }
  if (type === 'air') {
    for(let v=6;v<h-3;v+=13) for(let u=6;u<w-9;u+=22) marks.push(line(x+u,y+v,x+u+7,y+v,'scene-guide'));
    return marks.join('');
  }
  if (type === 'rock') {
    for(let v=5;v<h-10;v+=14) for(let u=5+(v%3)*6;u<w-13;u+=20) marks.push(path(`M${x+u} ${y+v+7}l4 -7 7 3 -1 5z`,'scene-hatch'));
    return marks.join('');
  }
  if (type === 'soil') type = 'dots';
  if (type === 'metal') type = 'reverse';
  if (type === 'hatch' || type === 'reverse') {
    // Clip the line segments to the cut face without shared SVG IDs.
    for (let k = -h + 3; k < w; k += 11) {
      const over = Math.max(0, -k), under = Math.min(h, w - k);
      const flip = u => type === 'hatch' ? x + u : x + w - u;
      marks.push(line(flip(k + over), y + h - over, flip(k + under), y + h - under, 'scene-hatch'));
    }
  }
  if (type === 'dots') for (let v = 5; v < h - 2; v += 9) for (let u = (v % 2 ? 7 : 12); u < w - 2; u += 13)
    marks.push(`<circle class="scene-grain" cx="${x + u}" cy="${n(y + v)}" r="1.4"/>`);
  if (type === 'strata') for (let v = 5; v < h - 2; v += 8)
    marks.push(line(x + 6, y + v, x + w - 6, y + v, 'scene-guide'));
  return marks.join('');
}

export function render({ layers, notes, scaleText }) {
  const x = 19, top = 38, w = 134, depth = 19, height = Math.max(160, layers.length * 42);
  let y = top;
  const bands = [], callouts = [];
  const cap = path(`M ${x} ${top} l ${depth} -16 h ${w} l -${depth} 16 Z`, 'scene-shade');
  layers.forEach((p, i) => {
    const h = height * p.share, cy = y + h / 2, label = top + (i + .5) * height / layers.length;
    const side = path(`M ${x + w} ${n(y)} l ${depth} -16 v ${n(h)} l -${depth} 16 Z`, 'scene-shade');
    const face = `<rect class="scene-face" x="${x}" y="${n(y)}" width="${w}" height="${n(h)}"/>`;
    bands.push(shapeGroup(i, p, side + face + texture(p.texture, x, y, w, h)));
    const start = n(y), end = n(y + h), mid=n(cy);
    const bracket = path(`M179 ${start}H185V${end}H179`,'cut-bracket');
    callouts.push(bracket + path(`M185 ${mid}C200 ${mid},196 ${n(label)},211 ${n(label)}`,'scene-leader') + `<foreignObject x="215" y="${n(label-20)}" width="172" height="40"><div class="cut-label"><bdi>${escape(p.label)}</bdi>${p.value ? `<span>${escape(p.value)}</span>` : ''}</div></foreignObject>`);
    y += h;
  });
  // A bracket, not an invented numeric scale, identifies the complete cut face.
  const bracket = `<text class="s2-meta" x="19" y="13">Cut face</text><text class="s2-meta" x="215" y="13">${layers[0].value ? 'Layer · thickness' : 'Layer'}</text>`;
  const legend = sceneDescriptions(layers,{heading:'Layer notes'});
  return composition(svg(398, top + height + 11, cap + bands.join('') + bracket + callouts.join('')), legend, [scaleText, ...notes]);
}

export const fallback = stackFallback;
export const styles = symbolStyles(id) + sceneStyles(id, `
[data-va-kind="${id}"] .cut-bracket { fill:none; stroke:var(--va-ink-2); vector-effect:non-scaling-stroke; stroke-width:1.25; }
@media (forced-colors:active) { [data-va-kind="${id}"] .cut-bracket { stroke:currentColor; } }[data-va-kind="${id}"] .scene-svg { max-inline-size: 690px; padding: 6px; border: 1px solid var(--va-grid); border-radius: 8px; background: var(--va-paper-2); }
[data-va-kind="${id}"] .cut-label { display: flex; flex-direction: column; justify-content: center; min-block-size: 100%; font: ${titleFace(15)}; }
[data-va-kind="${id}"] .cut-label span { color: var(--va-hue-ink); font: ${labelFace(13)}; }
[data-va-kind="${id}"] .scene-key summary { font: ${titleFace(16)}; }
[data-va-kind="${id}"] .scene-key p { font: ${readingFace(14)}; }
[data-va-kind="${id}"] .scene-grain { fill: var(--va-hue-ink); }
@media (forced-colors: active) { [data-va-kind="${id}"] .scene-grain { fill: currentColor; } }`);

const leaf = [['upper', 'Upper epidermis', 'A protective surface layer lies on the light-facing side.'], ['palisade', 'Palisade mesophyll', 'Closely packed cells capture light.'], ['spongy', 'Spongy mesophyll', 'Open air spaces let gases move between cells.'], ['lower', 'Lower epidermis', 'Stomata in this surface allow gas exchange.']];
const pavement = [['wearing', 'Wearing course', 'Dense asphalt takes direct tyre contact.'], ['binder', 'Binder course', 'Coarser asphalt distributes load into the base.'], ['base', 'Crushed-stone base', 'Compacted aggregate carries load across a wider area.'], ['subbase', 'Granular subbase', 'A lower aggregate layer supports the base.'], ['soil', 'Prepared subgrade', 'The compacted soil below supports the pavement. The diagram shows only the top of this soil.']];
function sectionExample(level, caption, prompt, parts, textures, thickness) {
  const links = parts.slice(1).map(([to, lower], i) => {
    const [from, upper] = parts[i];
    return [`interface-${i}`, 'above', from, to, `${upper} lies directly above ${lower.toLowerCase()}.`];
  });
  const notes = thickness ? { measurement: `Thicknesses in this training core, from the surface: ${thickness.join(', ')} mm. The subgrade continues below the sample.` } : {};
  const datasets = thickness ? [{ id: 'core', kind: 'category', claim: 'measurement', x: { label: 'Layer' }, y: { label: 'Thickness', unit: 'mm' }, rows: parts.map(([entity], i) => ({ entity, y: thickness[i] })) }] : [];
  return sceneExample(id, level, { caption, prompt, parts, links, notes, datasets, fields: { parts: parts.map(([entity], i) => ({ entity, texture: textures[i] })), relations: links.map(r => r[0]), ...(thickness ? { thickness: 'core' } : {}) } });
}

export const examples = [
  sectionExample('introductory', 'Through a broad leaf', 'For a school biology notebook, locate the packed photosynthetic cells and the air spaces between the two epidermal surfaces.', leaf, ['plain', 'hatch', 'dots', 'plain']),
  sectionExample('advanced', 'A pavement core from surface to soil', 'For a civil engineering lab, show the order and measured thickness of the pavement courses in the training core.', pavement, ['hatch', 'reverse', 'rock', 'strata', 'soil'], [40, 60, 150, 180, 60]),
];
