import { directLabels, escape } from '../../drawing.mjs';
import { daylight, dot, fit, mix, normal, sub } from './geometry.mjs';

const cssPaint = key => key.startsWith('family-') ? `var(--va-hue-${key.slice(7)})` : `var(--va-${key})`;
const fmt = n => Number(n.toFixed(2));
const WIDTH = 420, HEIGHT = 300;
const pointSize = 16;

function linePaint(type, active) {
  if (type === 'grid') return ['grid', 1];
  if (type === 'stem') return ['rule', 1];
  if (type === 'contour') return ['family-ink', 1.15];
  if (type === 'isoline') return ['family-tint', .7];
  if (type === 'route') return active ? ['family-ink', 2.6] : ['ink-3', 1.45];
  return ['ink-3', 1.1];
}

function basis({ yaw, pitch }) {
  const s = Math.sin(yaw), c = Math.cos(yaw), p = Math.sin(pitch), q = Math.cos(pitch);
  return { right: [-s,c,0], up: [-c*p,-s*p,q], eye: [c*q,s*q,p] };
}

export function dash([a,b], length) {
  const n = Math.max(2, Math.min(100, Math.ceil(Math.hypot(...sub(b,a)) / length)));
  return Array.from({length: Math.ceil(n/2)}, (_,i) => [mix(a,b,2*i/n), mix(a,b,Math.min(1,(2*i+1)/n))]);
}

export function spatialFigure(scene, { hue, tokens }, { key = [], state = [], accessory = '', legend = '', title, isolate = false, directPoints = false } = {}) {
  const vertices = [...scene.faces.flatMap(f => f.vertices), ...scene.lines.flatMap(l => l.vertices), ...scene.points.map(p => p.p), ...scene.labels.map(l => l.p)];
  const {center,radius} = fit(vertices);
  const palette = { ...tokens.surfaces, ...tokens.ink,
    'family-mark': hue.mark, 'family-ink': hue.ink, 'family-tint': hue.tint,
    ...Object.fromEntries(tokens.hues.map(h => [`${h.id}-mark`,h.mark])) };
  const first = state[0];
  const marks = new Set(first?.highlight ?? []), live = new Set(first?.live ?? []);
  const {right,up,eye} = basis(scene);
  const rotated = p => [dot(sub(p,center),right), -dot(sub(p,center),up)];
  const r = vertices.map(rotated);
  const ext = i => [Math.min(...r.map(p => p[i])),Math.max(...r.map(p => p[i]))];
  const [l,h] = ext(0), [t,b] = ext(1);
  const zoom = Math.min((WIDTH-66)/Math.max(.001,h-l),(HEIGHT-64)/Math.max(.001,b-t));
  const project = p => rotated(p).map((v,i) => fmt((v - (i === 0 ? (l+h)/2 : (t+b)/2))*zoom + (i === 0 ? WIDTH/2 : HEIGHT/2)));
  const path = (v, close = false) => `M${v.map(p => project(p).join(',')).join('L')}${close ? 'Z' : ''}`;
  const depth = v => v.reduce((sum,p) => sum + dot(p,eye),0)/v.length;
  const drawing = [], backing = [], grid = [], axes = [];
  for (const { vertices: v, type, index } of scene.lines) {
    const active = live.has(index);
    const [paint,w] = linePaint(type,active);
    const d = `<path class="sp-${type}" d="${path(v)}" fill="none" stroke="${cssPaint(paint)}" stroke-width="${w}"${type === 'stem' || type === 'route' && !active ? ' stroke-dasharray="5 4"' : ''}/>`;
    if (type === 'route' || type === 'isoline') drawing.push([depth(v),d]);
    else (type === 'axis' ? axes : grid).push(d);
  }
  for (const f of scene.faces) {
    const n = normal(f.vertices);
    if (dot(n,eye) <= 0 && f.group !== -1) continue;
    const h = daylight(f.vertices), d = path(f.vertices,true), surface = f.group === -1;
    const paint = 'family-tint';
    const shade = surface ? .12*(1-h) + Math.max(0,2*f.level-1)*.80 : .22*(1-h) + (marks.has(f.group) ? .33 : .03);
    // Stroke each surface facet with its own base paint to close subpixel
    // rasterization gaps. Only the shading differs between facet fills.
    const edge = surface ? ` stroke="${cssPaint(paint)}" stroke-width=".65"` : '';
    const stroke = !surface && f.seam ? ` stroke="var(--va-hue-ink)" stroke-width="${marks.has(f.group) ? 1.6 : .85}"` : '';
    const ramp = surface ? `<path d="${d}" fill="var(--va-hue-mark)" fill-opacity="${fmt(Math.min(1,.42+f.level*1.18))}"/>` : '';
    (f.backing ? backing : drawing).push([depth(f.vertices), `<path class="sp-face${surface ? ' sp-surface' : ''}" d="${d}" fill="${cssPaint(paint)}"${edge}/>${ramp}<path class="sp-shade" d="${d}" fill="var(--va-hue-ink)" fill-opacity="${fmt(shade)}"${stroke}/>`]);
  }
  for (const pt of scene.points) {
    const [x,y] = project(pt.p);
    drawing.push([dot(pt.p,eye), `<g transform="translate(${x} ${y})"><title>${escape(key[pt.index].detail)}</title>${plotGlyph(pt.glyph, pt.paint)}</g>`]);
  }
  const labels = scene.labels.map(label => {
    const [x,y] = project(label.p);
    return { ...label, x,y, width: label.kind === 'key' ? 18 : Math.max(12,label.text.length*7.5), height: 16 };
  });
  const { placed } = directLabels(labels, {width: WIDTH,height: HEIGHT,gap: 8,diagonal:directPoints, obstacles: directPoints ? scene.points.map(({p}) => {const [x,y]=project(p); return {x:x-4,y:y-4,width:8,height:8};}) : []});
  const callouts = placed.map(({ x,y,anchor,width,height,text,kind,index }) => {
    if (kind === 'point') return `<path class="sp-leader" d="M${anchor.join(',')}L${fmt(x+width/2)},${fmt(y+height/2)}" fill="none" stroke="var(--va-rule)"/><text class="sp-point-text" x="${fmt(x+width/2)}" y="${fmt(y+12)}" text-anchor="middle">${escape(text)}</text>`;
    if (kind !== 'key') return `<text class="sp-axis-text sp-${kind}-label" x="${fmt(x+width/2)}" y="${fmt(y+12)}" text-anchor="middle">${escape(text)}</text>`;
    const cx = x+width/2, cy = y+height/2;
    return `<path class="sp-leader" d="M${anchor.join(',')}L${fmt(cx)},${fmt(cy)}" fill="none" stroke="var(--va-ink-3)" stroke-width="1"/><circle class="sp-badge" cx="${fmt(cx)}" cy="${fmt(cy)}" r="9" fill="var(--va-paper)" stroke="var(--va-ink-3)" stroke-width="${marks.has(index) ? 2.5 : 1}"/><text class="sp-key-text" x="${fmt(cx)}" y="${fmt(cy+4.2)}" text-anchor="middle">${escape(text)}</text>`;
  });
  const sortPaint = entries => entries.sort(([a],[b]) => a-b).map(([,m]) => m).join('');
  const svg = `<svg class="sp-static" aria-hidden="true" focusable="false" viewBox="0 0 ${WIDTH} ${HEIGHT}"><title>${escape(title)}</title>${grid.join('')}${axes.join('')}${sortPaint(backing)}${sortPaint(drawing)}${callouts.join('')}</svg>`;
  // Trusted drawing buffers, not proposals. Kept inert so mounts serialized by
  // the atlas need no imports and don't need a JSON-schema exception for meshes.
  const batches = [];
  const put = (kind, p, props = {}) => {
    const key = JSON.stringify([kind,props]);
    let batch = batches.find(b => b.key === key);
    if (!batch) batches.push(batch = { key, kind, ...props, vertices: [] });
    batch.vertices.push(...p.map(v => Number(v.toPrecision(8))));
  };
  for (const f of scene.faces) {
    const n = normal(f.vertices);
    const props = f.group === -1 ? { surface: true } : { part: f.group };
    const level = f.level ?? 0;
    for (const tri of f.triangles) put('mesh',tri.flatMap((p,i) => [...p,...(f.normals?.[i] ?? n),f.levels?.[i] ?? level]),props);
    if (f.seam) f.vertices.forEach((a,i,v) => put('line',[...a,...v[(i+1)%v.length]], { paint: 'family-ink', part: f.group, edge: true }));
  }
  for (const { vertices: v, type, index } of scene.lines) {
    if (type === 'route') {
      // Cross two thin ribbons so a live route has width even when the
      // driver only supports one-pixel GL lines, and from most orbit angles.
      const [a,b] = v, d = sub(b,a), width = radius/175;
      const flat = Math.hypot(d[0],d[1]);
      const sides = [flat ? [-d[1]*width/flat,d[0]*width/flat,0] : [0,width,0],
        flat ? [0,0,width] : [width,0,0]];
      for (const offset of sides) {
        const pos = (p,sign) => p.map((n,i) => n+sign*offset[i]);
        put('strip',[pos(a,-1),pos(a,1),pos(b,1),pos(a,-1),pos(b,1),pos(b,-1)].flat(), { route:index,active:true,paint:'family-ink' });
      }
      for (const seg of dash(v,radius/44)) put('line',seg.flat(), { route: index, active: false, paint:'ink-3' });
    } else if(type==='stem') for(const seg of dash(v,radius/45)) put('line',seg.flat(),{paint:'rule'});
    else put('line',v.flat(), { paint: linePaint(type)[0] });
  }
  for (const p of scene.points) put('point',p.p, { paint:p.paint, glyph:p.glyph, index:p.index });
  const payload = { width: WIDTH, height: HEIGHT, pointSize, palette, center, radius, zoom, yaw: scene.yaw, pitch: scene.pitch,
    shift: [(l+h)/2,(t+b)/2], batches: batches.map(({key,...b}) => b), labels: scene.labels, probes:scene.probes??scene.points };
  const keyMarkup = key.length ? `<div class="sp-key"><p class="sp-kicker">${isolate ? 'Parts' : 'Point key'}</p><ol class="sp-index">${key.map(({label, paint, glyph, values},i) => {
    const badge = `${!directPoints||key.length>12?`<span class="sp-ordinal${directPoints?' sp-compact-key':''}">${i+1}</span>`:''}${glyph ? `<svg aria-hidden="true" width="16" height="16" viewBox="-8 -8 16 16">${plotGlyph(glyph,paint)}</svg>` : ''}`;
    return `<li data-va-inspect-key="${i}"><span class="sp-passive">${badge}<bdi>${escape(label)}</bdi>${key.length>12&&values ? `<span class="sp-key-reading sp-compact-key" aria-label="x, y, z: ${escape(values.join(', '))}">${escape(values.map(v=>String(v).replace(/^-/,'−')).join(' · '))}</span>`:''}</span></li>`;
  }).join('')}</ol><p class="sp-detail" data-sp-detail hidden aria-live="polite"></p></div>` : '';
  const stateMarkup = state.length ? `<div class="sp-states"><p class="sp-kicker">Operating state</p><p class="sp-passive"><strong>${escape(first.label)}</strong> · ${escape(first.note)}</p><div class="sp-state-buttons" hidden role="group" aria-label="Operating state">${state.map(({label},i) => `<button type="button" data-sp-state="${i}" aria-pressed="${i === 0}">${escape(label)}</button>`).join('')}</div><p data-sp-state-note aria-live="polite" hidden></p><p class="sp-route-key"><span>━ Live</span><span>┄ Inactive</span></p></div>` : '';
  return `<div class="spatial pa-host" data-va-inspection data-va-part-inspection${isolate ? ' data-sp-isolate' : ''}${key.length > 12 || directPoints ? ' data-sp-dense' : ''}${directPoints ? ' data-sp-direct' : ''}>${stateMarkup}<div class="sp-layout"><div class="sp-canvas-column">${accessory}<div class="sp-stage">${svg}</div><div data-va-tip-lane></div><div class="sp-controls" hidden><button type="button" data-sp-reset>Reset view</button><span>Drag or use Shift + arrows to orbit. Use + / − to zoom.</span></div></div>${keyMarkup}</div>${legend}<template data-sp-buffers>${escape(JSON.stringify(payload))}</template></div>`;
}

export const axisKey = labels => `<p class="sp-axes-key">${labels.map((label,i) => `<span><b>${'xyz'[i]}</b> ${escape(label)}</span>`).join('')}</p>`;

// Same shapes in the SVG, swatch and point fragment shader, sized in pixels.
export function plotGlyph(glyph, paint) {
  const shapes = {
    square: 'M-5.5,-5.5H5.5V5.5H-5.5Z', bar: 'M-7,-2.7H7V2.7H-7Z',
    hexagon: 'M-3.5,-6H3.5L7,0L3.5,6H-3.5L-7,0Z', chevron: 'M-5,-7L7,0L-5,7L-2,0Z',
  };
  if(glyph==='capsule') return `<rect class="sp-glyph" x="-6.5" y="-4.5" width="13" height="9" rx="4.5" fill="${cssPaint(paint)}"/>`;
  return glyph === 'circle' ? `<circle class="sp-glyph" r="5.8" fill="${cssPaint(paint)}"/>` : `<path class="sp-glyph" d="${shapes[glyph]}" fill="${cssPaint(paint)}"/>`;
}
