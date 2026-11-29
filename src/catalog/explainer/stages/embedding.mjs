import { clamp, fmt, tokenize } from './models.mjs';
import { button, chips, circle, describe, e, f, line, link, panel, part, path, plot, readout, slot, text, update, values, wire } from './ui.mjs';

const groups = { grove: ['Plants', 89, 22], fauna: ['Animals', 331, 22], syntax: ['Context words', 210, 22] };
const group = t => t.x < -1 ? 'grove' : t.x > 1 ? 'fauna' : 'syntax';
const px = x => 210 + 51 * x, py = y => 180 - 51 * y;
const project = ({ x, y }) => [px(x), py(y)];
const shape = (x, y, kind) => {
  if (kind === 'grove') return path([[x-5,y-5],[x+5,y-5],[x+5,y+5],[x-5,y+5]], 'em-marker grove', true);
  if (kind === 'fauna') return path([[x,y-7],[x+6,y],[x,y+7],[x-6,y]], 'em-marker fauna', true);
  return circle(x, y, 5.5, 'em-marker syntax');
};

function hull(points) {
  const sorted = [...points].sort((a,b) => a[0]-b[0] || a[1]-b[1]);
  const cross = (a,b,c) => (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const half = ps => {
    const out = [];
    for (const p of ps) {
      while (out.length >= 2 && cross(out.at(-2), out.at(-1), p) <= 0) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}
function placeLabels(words, preferred, markers, protectedAreas) {
  const used = [...markers, ...protectedAreas], out = [];
  const sorted = [...words].sort((a,b) => (preferred.has(b.w) - preferred.has(a.w)) || a.x - b.x || b.y - a.y);
  for (const w of sorted) {
    const [x,y] = project(w), width = Math.max(12, w.w.length * 7.2), h = 15;
    const candidates = [[x+10,y-7],[x-width-10,y-7],[x-width/2,y-23],[x-width/2,y+9],
      [x+12,y-19],[x-width-12,y-19],[x+12,y+5],[x-width-12,y+5],[x-width/2,y-34],[x-width/2,y+20],
      [x+14,y-33],[x+16,y+18],[x-width-16,y+18],[x-width-16,y-33]];
    for (const [left,top] of candidates) {
      if (left < 7 || top < 4 || left+width > 414 || top+h > 337 ||
        used.some(([a,b,c,d]) => left-1 < c && left+width+1 > a && top-1 < d && top+h+1 > b)) continue;
      used.push([left,top,left+width,top+h]);
      const leader = Math.hypot(left + width / 2 - x, top + h / 2 - y) > width / 2 + 12;
      out.push((leader ? line(x,y,left + width/2,top + h/2,'em-leader') : '') + text(left,top+11,w.w,'em-label'));
      break;
    }
  }
  return out;
}
function mapFigure(m, s) {
  const known = tokenize(s.sentence, m.lexicon).filter(t => t.type === 'word').map(t => m.lexicon[t.id - 1]);
  const picked = m.lexicon.find(t => t.w === s.neighbor) ?? known.find(t => group(t) !== 'syntax') ?? known[0] ?? m.lexicon[0];
  const p = s.probe ?? picked, [x,y] = project(p);
  const distance = t => Math.hypot(t.x - p.x, t.y - p.y);
  const near = m.lexicon.filter(t => t !== p).map(t => ({ ...t, distance: distance(t) })).sort((a,b) => a.distance - b.distance).slice(0,3);
  const areas = Object.entries(groups).flatMap(([id,[name,lx,ly]]) => {
    const pts = m.lexicon.filter(t => group(t) === id).map(project);
    return pts.length ? [[id, name, lx, ly, pts]] : [];
  });
  const hulls = areas.map(([id, , , , pts]) => pts.length > 2 ? path(hull(pts), `em-hull ${id}`, true) : '').join('');
  const groupLabels = areas.map(([id,name,x,y]) => text(x,y,name,`em-group ${id}`,'text-anchor="middle"')).join('');
  const marks = m.lexicon.map(t => shape(...project(t),group(t))).join('');
  const markers = m.lexicon.map(t => {const [x,y] = project(t); return [x-7,y-7,x+7,y+7];});
  const labels = placeLabels(m.lexicon, new Set([picked.w,...near.map(t => t.w)]), markers,
    [...areas.map(([,name,x,y]) => [x-name.length*4.5,y-17,x+name.length*4.5,y+4]), [x-10,y-10,x+10,y+10]]);
  const rays = near.map((t,i) => {
    const [tx,ty] = project(t);
    return `<path class="em-ray" d="M${f(x)} ${f(y)}L${f(tx)} ${f(ty)}" pathLength="1" style="--ray-delay:${i*45}ms"/>`;
  }).join('');
  const chart = `<div class="em-map">${plot(hulls + groupLabels + part('neighbors', rays) + marks + labels.join('') +
    circle(x,y,20,'em-hit','data-drag="probe"') + circle(x,y,10,'em-probe no-hit') + circle(x,y,2.6,'em-center no-hit'),344,'data-drag-plot')}</div>
  <div class="em-near" data-link="neighbors"><span>Nearest to ${e(s.probe ? 'the probe' : picked.w)}</span>${near.map(t => `<span><b>${e(t.w)}</b> <small>${fmt(t.distance,2)}</small></span>`).join('')}</div>`;
  const title = s.probe ? `Free probe (${fmt(p.x)}, ${fmt(p.y)})` : `${picked.w} = (${fmt(p.x)}, ${fmt(p.y)})`;
  const note = `${title} · ${m.lexicon.length} words · distances in map units`;
  return [chart, note, [describe(`${note}. Nearest: ${near.map(t => `${t.w} ${fmt(t.distance,3)}`).join(', ')}. Enclosures show word groups; clusters are hand-built.`),
    values(['Word','Group','x₁','x₂','Distance'],m.lexicon.map(t => [t.w,groups[group(t)][0],t.x,t.y,fmt(distance(t),4)]))],
    chips('Words in the sentence', [...new Set(known.map(t => t.w))].map(w => button(e(w),`pick:${w}`,`aria-pressed="${!s.probe && w === picked.w}"`)).join(''))];
}
export const embeddingStage = {
  hue:'teal', family:'Space and function', glyph:'●', model:['lexicon','decoder','lexiconExtra'], params:['sentence','neighbor','probe'], targets:['neighbors'],
  render(m,s) {
    const [chart,status,alt,picks] = mapFigure(m,s);
    return panel(`<form class="em-search" data-lookup><label class="gx-field">Find a word <input data-input="word" type="search" maxlength="20" placeholder="e.g. fern" autocomplete="off" required></label><button type="submit">Find</button></form>${slot('picks',picks)}`,
      chart,status,alt,`<p class="em-error" role="status" data-text="search"></p><div class="gx-keys">${button('Move probe with arrow keys','probe','aria-label="Move map probe with arrow keys"')}${link('neighbors','Nearest links')}</div>`);
  },
  mount(root,m,ctx) {
    const p = () => ctx.state.probe ?? m.lexicon.find(t => t.w === ctx.state.neighbor) ?? (() => {
      const known = tokenize(ctx.state.sentence,m.lexicon).filter(t => t.type === 'word').map(t => m.lexicon[t.id-1]);
      return known.find(t => group(t) !== 'syntax') ?? known[0] ?? m.lexicon[0];
    })();
    const pick = neighbor => { ctx.set({neighbor,probe:null}); readout(root,'search',''); };
    const probe = (x,y) => ctx.set({probe:{x:f(clamp(x,-3,3)),y:f(clamp(y,-3,3))}});
    const cleanup = wire(root,ctx,() => {
      const [chart,status,alt,picks] = mapFigure(m,ctx.state);
      update(root,'chart',chart); readout(root,'status',status); update(root,'alt',alt); update(root,'picks',picks);
    }, {actions:{pick,probe:() => {if (!ctx.state.probe) probe(p().x,p().y);}},drag:(x,y) => probe((x-210)/51,(180-y)/51),dragFocus:null,keys(ev) {
      if (ev.target.dataset.action !== 'probe') return;
      const delta = {ArrowLeft:[-.15,0],ArrowRight:[.15,0],ArrowUp:[0,.15],ArrowDown:[0,-.15]}[ev.key];
      if (delta) { ev.preventDefault(); const q = p(); probe(q.x+delta[0],q.y+delta[1]); }
    }});
    const form = root.querySelector('[data-lookup]');
    function search(ev) {
      ev.preventDefault();
      const input = form.querySelector('input'), word = input.value.trim().toLowerCase();
      if (m.lexicon.some(t => t.w === word)) pick(word);
      else readout(root,'search','No match in this map. Try cat, fern or slowly.');
    }
    form.addEventListener('submit',search);
    return () => {cleanup();form.removeEventListener('submit',search);};
  },
};
