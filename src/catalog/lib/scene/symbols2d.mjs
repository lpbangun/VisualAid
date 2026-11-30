import { escape } from '../../drawing.mjs';
import { labelFace, titleFace } from '../process/figure-type.mjs';

// Local profiles occupy a 100 × 100 design box. Only a closed enum selects one.
const edge = d => `<path class="s2-edge" d="${d}"/>`;
const face = (d, cls = 's2-face') => `<path class="${cls}" d="${d}"/>`;
const circle = (x,y,r) => `<circle class="s2-face" cx="${x}" cy="${y}" r="${r}"/>`;
const water = edge('M13 60q9-8 18 0t18 0t18 0t18 0 M13 76q9-8 18 0t18 0t18 0t18 0');
const profiles = {
  'convex-lens': () => face('M50 2 C9 18 9 82 50 98 C91 82 91 18 50 2Z','s2-glass') + edge('M47 15Q25 51 46 85'),
  'concave-lens': () => face('M16 2H84Q56 50 84 98H16Q44 50 16 2Z','s2-glass') + edge('M22 11Q43 50 22 89'),
  mirror: () => face('M35 3Q75 50 35 97L47 97Q87 50 47 3Z') + edge('M55 19l20-9 M63 38l20-9 M66 57l20-9 M60 77l20-9'),
  prism: () => face('M9 83L49 11L91 83Z','s2-glass') + edge('M49 11L65 30L93 73L91 83 M65 30L52 74L9 83'),
  tube: () => face('M6 8H77V20H94V35H99V65H94V80H77V92H6L1 84V16Z','s2-paper') + face('M6 8H77V20H94V35H78V24H7Z M6 92H77V80H94V65H78V76H7Z') + edge('M7 9V25M7 75V91 M10 17H74M10 83H74 M87 27H94 M87 73H94'),
  'light-ray': () => edge('M1 50H96M77 32L96 50L77 68'),
  eye: () => face('M2 50Q50 4 98 50Q50 96 2 50Z','s2-paper') + circle(50,50,22) + `<circle cx="50" cy="50" r="10" class="s2-dot"/>`,
  sensor: () => face('M3 36H15V25H27V15H94V85H27V75H15V64H3Z') + face('M27 31H41V69H27Z','s2-glass') + edge('M59 27H84M59 37H84M59 63H84M59 73H84'),
  tank: () => face('M10 18Q50 0 90 18V82Q50 100 10 82Z','s2-paper') + edge('M10 18Q50 37 90 18') + water,
  pipe: () => face('M1 34H71V10H87V34H99V66H1Z','s2-glass') + edge('M9 30V70M91 30V70'),
  valve: () => face('M1 26L98 74V26L1 74Z','s2-glass') + edge('M50 50V12H72'),
  wire: () => edge('M1 50H42Q50 26 58 50H99'),
  cell: () => edge('M1 50H39M39 12V88M61 30V70M61 50H99'),
  lamp: () => edge('M1 50H20M80 50H99M29 29L71 71M29 71L71 29') + '<circle class="s2-edge" cx="50" cy="50" r="30"/>',
  resistor: () => edge('M1 50H10L20 32L32 68L44 32L56 68L68 32L80 68L90 50H99'),
  building: () => face('M4 50L50 10L96 50H85V93H15V50Z') + edge('M30 53V69H43V53Z M58 53V69H71V53Z M46 93V73H57V93'),
  road: () => face('M34 3H66L95 97H5Z','s2-paper') + '<path class="s2-guide" d="M50 3V97"/>',
  river: () => face('M5 18Q27 1 50 14T95 11V81Q72 97 50 83T5 91Z','s2-glass') + water,
  tree: () => face('M41 70H58V96H41Z') + face('M45 8Q64-1 70 18Q95 17 92 42Q106 62 79 74H25Q0 65 10 45Q1 21 29 20Q31 4 45 8Z') + edge('M49 73V47M49 56L67 44'),
  contour: () => edge('M5 57Q30 7 60 18T96 65 M10 74Q34 28 58 36T92 78 M26 86Q45 53 61 58T81 89'),
};
export const profileNames = Object.keys(profiles);
export const labelName = value => value.replaceAll('-', ' ');
export const materials = ['rock','soil','water','air','metal'];
export function symbol2d(kind, x, y, w, h) {
  const body=profiles[kind]();
  // Use the first painted profile as the silhouette; valves also have a
  // control stem, while line-only symbols retain all of their strokes.
  const outer=kind==='valve' || !/<path class="s2-(face|glass|paper)"/.test(body)
    ? body.replace(/<(path|circle)\b/g,'<$1 data-va-part-edge')
    : body.replace(/<path\b/,'<path data-va-part-edge');
  return `<g data-scene-symbol="${kind}" transform="translate(${x} ${y}) scale(${w/100} ${h/100})">${outer}</g>`;
}
export const arrow2d = ([x,y], [u,v], size = 8) => {
  const a = Math.atan2(y-v,x-u) * 180 / Math.PI;
  return `<path class="s2-tip" transform="translate(${x} ${y}) rotate(${a})" d="M0 0L${-size} ${-size*.43}V${size*.43}Z"/>`;
};

// Label at the approved anchor when possible. Fit and collision use the same
// coordinate space as the drawing, and every remaining name gets a side slot.
export function callouts(records, width, height, avoid = [], opt = {}) {
  const used = [...avoid], fallback = [], result = [];
  const size = opt.size ?? 14;
  const hit = (a,b) => a.x < b.x+b.w+3 && b.x < a.x+a.w+3 && a.y < b.y+b.h+3 && b.y < a.y+a.h+3;
  for (const {label, at:[ax,ay], anchor = [ax,ay]} of records) {
    const w = Math.min(width - 12, [...label].reduce((n,c)=> n + (/[ilI1 .]/.test(c)?.39:/[MW@%]/.test(c)?.94:.59)*size, 0)+12), h = size+7;
    const slots = [[0,0],[0,-20],[0,20],[25,0],[-25,0],[31,-22],[-31,-22],[31,22],[-31,22],[0,-40],[0,40]];
    const box = slots.map(([dx,dy])=>({x:Math.min(width-w-4,Math.max(4,ax+dx-w/2)),y:Math.min(height-h-4,Math.max(4,ay+dy-h/2)),w,h})).find(b=>!used.some(a=>hit(a,b)));
    if (!box) {fallback.push({label,anchor}); continue;}
    used.push(box);
    result.push({label,anchor,...box});
  }
  const extra = Math.ceil(fallback.length/2)*28;
  for (const [i,{label,anchor}] of fallback.entries()) result.push({label,anchor,x: i%2 ? width/2+5 : 5,y:height+3+Math.floor(i/2)*28,w:width/2-10,h:23});
  const paint = result.map(({label,anchor:[sx,sy],x,y,w,h})=>{
    const tx=Math.max(x,Math.min(x+w,sx)), ty=Math.max(y,Math.min(y+h,sy));
    const lead=Math.hypot(tx-sx,ty-sy)>2 ? `<path class="s2-leader" d="M${sx} ${sy}L${tx} ${ty}"/>` : '';
    return {lead, label:`<rect class="s2-back" x="${x}" y="${y}" width="${w}" height="${h}" rx="3"/><text class="s2-name" x="${x+w/2}" y="${y+h/2}" text-anchor="middle" dominant-baseline="central">${escape(label)}</text>`};
  });
  return { extra, markup: paint.map(p=>p.lead).join('')+paint.map(p=>p.label).join('') };
}
export function sceneDescriptions(parts, opts = {}) {
  const heading = opts.heading ?? 'Part notes';
  return `<div class="s2-notes"><p>${escape(heading)}</p><div>${parts.map(p=>`<details><summary><bdi>${escape(p.label)}</bdi></summary><p><bdi>${escape(p.description)}</bdi></p></details>`).join('')}</div></div>`;
}
export function symbolStyles(id) {
  const s = `[data-va-kind="${id}"]`;
  return `
${s} :is(.s2-edge,.s2-face,.s2-paper,.s2-glass,.s2-leader,.s2-guide,.s2-ray,.s2-flow) { fill:none; stroke:var(--va-ink-2); stroke-width:1.4; stroke-linecap:round; stroke-linejoin:round; vector-effect:non-scaling-stroke; }
${s} .s2-face { fill:var(--va-hue-tint); }
${s} .s2-paper, ${s} .s2-back { fill:var(--va-paper); }
${s} .s2-glass { fill:var(--va-hue-tint,var(--va-teal-tint)); }
${s} [data-va-edge-only] :is(.s2-face,.s2-glass,.s2-paper,.scene-face) {stroke:var(--va-hue-mark);fill:var(--va-hue-tint);vector-effect:non-scaling-stroke;}
${s} .s2-guide { stroke:var(--va-muted); stroke-dasharray:5 4; }
${s} .s2-leader { stroke:var(--va-muted); stroke-width:1; }
${s} .s2-ray { stroke:var(--va-hue-ink); stroke-width:1.6; }
${s} .s2-flow { stroke:var(--va-teal-ink); stroke-width:1.8; }
${s} :is(.s2-tip,.s2-dot) { fill:var(--va-ink-2); }
${s} .s2-name { fill:var(--va-ink); font:${titleFace(14)}; }
${s} .s2-meta { fill:var(--va-ink-3); font:${labelFace(13)}; }
${s} .s2-notes > p { margin:0 0 3px; color:var(--va-hue-ink); font:${labelFace()}; }
${s} .s2-notes > div { display:grid; gap:4px 8px; grid-template-columns:repeat(auto-fit,minmax(min(100%,8.5rem),1fr)); }
${s} .s2-notes details { border-block-start:1px solid var(--va-grid); }
${s} .s2-notes summary { padding:4px; cursor:pointer; line-height:1.35; }
${s} .s2-notes details p { padding:0 4px; font:14px/1.45 'Source Serif 4', Georgia, serif; }
@media (forced-colors:active) {
${s} :is(.s2-edge,.s2-face,.s2-paper,.s2-glass,.s2-leader,.s2-guide,.s2-ray,.s2-flow) { stroke:currentColor; }
${s} :is(.s2-tip,.s2-dot,.s2-name,.s2-meta) { fill:currentColor; }
}`;
}
