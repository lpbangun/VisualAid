import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { formatValue } from '../../drawing.mjs';
import { bindNotes, bindParts, bindRelations, choice, line, n, notesField, path, relationAlt, relationsField, sceneExample } from '../../lib/scene/core.mjs';
import { colors, d, info, mark, noteLine, plate, sceneKeys, scenePartStyles, text, tint } from '../../lib/scene/inspection.mjs';
export { mount } from '../../lib/scene/inspection.mjs';
import { checkStack, stackFallback } from '../../lib/scene/stack.mjs';

import { materials } from '../../lib/scene/symbols2d.mjs';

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
  const W=326, height=Math.max(192,layers.length*35), x=16, cut=207, depth=24, top=25;
  return plate(W,height+top+4,'Cut face and layer key',({w,xy,group})=>{
    let y=top, lastLabel=-Infinity;
    const bands=[], detail=[], labels=[];
    const cap=path(`M${x} ${top}l${depth} -16h${cut}l-${depth} 16Z`,'pa-scene-face');
    for (const [i,p] of layers.entries()) {
      const h=height*p.share, hue=colors[i], center=y+h/2, key=i;
      const side=`<path class="pa-mark" d="M${x+cut} ${y}l${depth} -16v${h}l-${depth} 16Z" fill="${tint(hue)}" stroke="${mark(hue)}"/>`;
      const face=`<rect class="pa-mark" x="${x}" y="${n(y)}" width="${cut}" height="${n(h)}" fill="${tint(hue)}" stroke="${mark(hue)}" stroke-width="1.5"/>`;
      bands.push(d(`<g>${side}${face}</g>`,key,xy([x+cut/2,center]),p.label,[...(p.value?[['Thickness',p.value]]:[]),...info(p.description)],{hue,geometry:'fill',series:i}));
      detail.push(`<g pointer-events="none" color="${mark(hue)}">${texture(p.texture==='plain'&&i>0?'strata':p.texture,x,y,cut,h)}</g>`);
      const a=xy([x+cut+depth,center-16]), v=xy([x+cut+depth+16,center-16]);
      v[1]=lastLabel=Math.max(v[1],lastLabel+25);
      const labelled=w>=540;
      labels.push(`<path class="pa-scene-leader" d="M${a.join(' ')}L${v[0]-2} ${v[1]}"/><circle class="pa-scene-terminal" cx="${a[0]}" cy="${a[1]}" r="2.1"/>`+
        (labelled ? text(v[0]+3,v[1]+5,p.label,'start',key,'pa-label') : `<g data-va-inspect-key="${key}"><circle class="pa-scene-badge" cx="${v[0]+7}" cy="${v[1]}" r="10"/>${text(v[0]+7,v[1]+5,String(i+1),'middle',undefined,'pa-ordinal')}</g>`));
      y+=h;
    }
    return {body:group(cap+bands.join('')+detail.join(''))+labels.join(''),keys:sceneKeys(layers.map((p,i)=>({key:i,name:p.label,value:p.value})))+noteLine(scaleText)+notes.map(noteLine).join('')};
  });
}

export const fallback = stackFallback;
export const styles = scenePartStyles(id)+`
[data-va-kind="${id}"] :is(.scene-hatch,.scene-guide) {stroke:currentColor;fill:none;stroke-width:1;vector-effect:non-scaling-stroke;}
[data-va-kind="${id}"] .scene-grain {fill:currentColor;}
@media(forced-colors:active) {[data-va-kind="${id}"] :is(.scene-hatch,.scene-guide) {stroke:currentColor;} [data-va-kind="${id}"] .scene-grain {fill:currentColor;}}
`;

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
