import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { formatValue } from '../../drawing.mjs';
import { badge, bindNotes, bindParts, bindRelations, choice, composition, key, line, n, notesField, path, relationAlt, relationsField, sceneExample, sceneStyles, shapeGroup, svg } from '../../lib/scene/core.mjs';
import { checkStack, stackFallback } from '../../lib/scene/stack.mjs';

export const id = 'cross-section';
const layer = object({ entity: identifier, texture: choice('hatch', 'reverse', 'dots', 'strata', 'plain') }, ['entity']);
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

export function render({ layers, notes, scaleText, measure }) {
  const x = 41, top = 39, w = 168, depth = 24, height = Math.max(116, layers.length * 27);
  let y = top;
  const bands = [], callouts = [];
  const cap = path(`M ${x} ${top} l ${depth} -16 h ${w} l -${depth} 16 Z`, 'scene-shade');
  layers.forEach((p, i) => {
    const h = height * p.share, cy = y + h / 2, label = top + (i + .5) * height / layers.length;
    const side = path(`M ${x + w} ${n(y)} l ${depth} -16 v ${n(h)} l -${depth} 16 Z`, 'scene-shade');
    const face = `<rect class="scene-face" x="${x}" y="${n(y)}" width="${w}" height="${n(h)}"/>`;
    bands.push(shapeGroup(i, p, side + face + texture(p.texture, x, y, w, h)));
    callouts.push(path(`M ${x + w + depth} ${n(cy - 16)} H 247 L 272 ${n(label - 6)} H 279`, 'scene-leader') + badge(i, 291, label - 6));
    y += h;
  });
  // A bracket, not an invented numeric scale, identifies the complete cut face.
  const bracket = path(`M 31 ${top} H 23 V ${top + height} H 31`, 'scene-leader');
  const legend = key(layers, { label: 'Layers from the top', format: p => ({ description: p.description, tag: p.value }) });
  return composition(svg(320, top + height + 12, cap + bands.join('') + bracket + callouts.join('')), legend, [scaleText, ...(measure ? [measure] : []), ...notes]);
}

export const fallback = stackFallback;
export const styles = sceneStyles(id, `[data-va-kind="${id}"] .scene-svg { max-inline-size: 24rem; }
[data-va-kind="${id}"] .scene-grain { fill: var(--va-hue-ink); }
@media (forced-colors: active) { [data-va-kind="${id}"] .scene-grain { fill: currentColor; } }`, { side: true });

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
  sectionExample('advanced', 'A pavement core from surface to soil', 'For a civil engineering lab, show the order and measured thickness of the pavement courses in the training core.', pavement, ['hatch', 'reverse', 'dots', 'strata', 'hatch'], [40, 60, 150, 180, 60]),
];
