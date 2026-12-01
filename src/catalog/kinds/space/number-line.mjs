import { identifier, list, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { axis, axisName, escape, formatValue, linearScale } from '../../drawing.mjs';
import { padded, ticks } from '../../lib/space/figure.mjs';
import { horizontalRelations, relationPath, selectedOperands } from '../../lib/relation-drawing.mjs';
import { colors, d, info, keyList, num, partsFigure, partsStyles, placeLabels, point, stroke, text, vector } from '../../lib/spatial/parts.mjs';
export { mount } from '../../lib/spatial/parts.mjs';
import { spaceExample } from '../../lib/space/examples.mjs';

export const id = 'number-line';
export const schema = object({ dataset: identifier, intervals: { ...list(identifier, 1, 5), description: 'Claims containing interval notation, e.g. [-2, 3) or (0, ∞).' } }, ['dataset']);
export const fallback = ({ dataset }) => ({ datasets: [dataset] });
export const styles = partsStyles(id);

function intervalFrom(text, at) {
  const match = /^(?:(.{1,48}):\s+)?([[(])\s*(-∞|-?\d+(?:\.\d+)?)\s*,\s*(∞|-?\d+(?:\.\d+)?)\s*([\])])$/u.exec(text.replaceAll('−', '-'));
  const repair = 'Select a checked claim in interval notation, e.g. [-2, 3) or (0, ∞).';
  requireAt(match, at, 'Expected one interval in the checked claim.', { repair });
  const [,name,open,start,end,close]=match;
  const lo = start === '-∞' ? null : Number(start), hi = end === '∞' ? null : Number(end);
  const left = open === '[', right = close === ']';
  requireAt((lo !== null ? Math.abs(lo) <= 1e6 : !left) && (hi !== null ? Math.abs(hi) <= 1e6 : !right) &&
    (lo === null || hi === null || hi > lo), at, 'Intervals need increasing, bounded finite endpoints or open infinities.', { repair });
  return { text: `${open}${start.replace('-', '−')}, ${end.replace('-', '−')}${close}`, ...(name && {name}), lo, hi, left, right };
}

export function compile({ dataset, intervals = [] }, ctx) {
  const d = ctx.dataset(dataset, '/fields/dataset');
  requireAt(d.kind === 'category', '/fields/dataset', 'Use a categorical dataset of named positions.');
  const bands = intervals.map((claim, i) => {
    const at = `/fields/intervals/${i}`;
    return intervalFrom(ctx.claim(claim, at), at);
  });
  const points = d.rows.map(({ y, object }) => ({ value: y, label: object.label, note: object.description }));
  const alt = [paragraph(d.title), table([d.x.label, axisName(d.y), 'Description'], points.map(p => [p.label, formatValue(p.value, d.y.unit), p.note]))];
  if (bands.length) alt.push(table(['Interval', 'Left endpoint', 'Right endpoint'], bands.map(({ text, name, lo, hi, left, right }) => [name ? `${name}: ${text}` : text,
    lo === null ? 'Unbounded below' : `${formatValue(lo, d.y.unit)} · ${left ? 'included' : 'excluded'}`,
    hi === null ? 'Unbounded above' : `${formatValue(hi, d.y.unit)} · ${right ? 'included' : 'excluded'}`,
  ])));
  return { spec: { axis: d.y, title: d.title, points, bands }, alt, diagnostics: [] };
}

export function render({ axis: scaleAxis, title, points, bands, relationMarks }) {
  const refs=relationMarks?.filter(r=>r.type==='reference').flatMap(r=>[r.threshold,r.high??r.threshold]) ?? [];
  const bounds = padded([...points.map(p => p.value), ...bands.flatMap(({ lo, hi }) => [lo, hi].filter(x => x !== null)), ...refs], .18);
  const unit = scaleAxis.unit;
  return partsFigure(w => {
    const l=18,r=w-18,x=linearScale(bounds,[l,r]), y=57+bands.length*42;
    let body=text(l,19,axisName(scaleAxis),'start',undefined,'pa-axis-title');
    for (const [i,b] of bands.entries()) {
      const yy=58+i*42, a=b.lo===null?l:x(b.lo), z=b.hi===null?r:x(b.hi), mx=(a+z)/2;
      const hue=colors[i], dash=['none','9 5','2 6','12 4 2 4','5 3'][i], k=i*3;
      const label=b.name ? `${b.name} · ${b.text}` : b.text;
      const words=b.lo===null && b.hi!==null && !b.right ? `Below ${formatValue(num(b.hi),unit)}` : b.text;
      body+=d(stroke([[a,yy],[z,yy]],hue,dash,4),k,[mx,yy],b.name??b.text,[['Interval',words]],{hue,geometry:'stroke',series:i});
      body+=text(Math.max(76,Math.min(w-76,mx)),yy-11,label,'middle',k,'pa-label');
      for (const [j,at,value,closed,dir] of [[1,a,b.lo,b.left,1],[2,z,b.hi,b.right,-1]]) {
        const name=j===1?'Left endpoint':'Right endpoint';
        body+=d(value===null?vector([at+13*dir,yy],[at,yy],hue):point(at,yy,hue,4.5,!closed),k+j,[at,yy],`${b.text} · ${name.toLowerCase()}`,[['Value',value??(dir===1?'−∞':'∞'),value===null?undefined:unit],['Boundary',closed?'Included':'Excluded']],{hue,series:i});
      }
    }
    body+=`<g transform="translate(${l} ${y})">${axis(v=>x(v)-l,ticks(bounds,w<400?5:8),{length:r-l,format:num})}</g>`;
    const readings=points.map((p,i)=>{
      const key=bands.length*3+i, xy=[x(p.value),y];
      const contains=bands.filter(({lo,hi,left,right})=>(lo===null||p.value>lo||(left&&p.value===lo))&&(hi===null||p.value<hi||(right&&p.value===hi))).map(b=>b.name??b.text);
      body+=d(point(...xy,'blue',5,Boolean(bands.length&&!contains.length)),key,xy,p.label,[[scaleAxis.label,p.value,unit],...info(p.note),...(bands.length?[['Inside',contains.join(', ')||'None']]:[])],{hue:'blue'});
      return {key,xy,name:p.label,value:formatValue(p.value,unit)};
    });
    const focal=new Set((relationMarks??[]).filter(r=>r.type!=='reference').flatMap(r=>selectedOperands(r).map(p=>p.row-1)));
    const preferred=readings.filter((_,i)=>focal.has(i)).concat(readings.filter((_,i)=>!focal.has(i)));
    const bracket=r=>selectedOperands(r).map(p=>x(p.value));
    const compare=relationMarks?.some(r=>r.type!=='reference');
    const labels=placeLabels(w,y+33,preferred,{limits:[3,25,w-3,y-(compare?13:6)],maxDistance:48});
    const rail=horizontalRelations(relationMarks,{width:w,top:y+34,reference:x,attached:true,anchor:p=>[x(p.value)],labelAnchor:r=>{
      const ps=bracket(r); return ps.length ? [(ps[0]+ps.at(-1))/2,y-10] : null;
    }});
    const guides=rail.guides.map(({a,b,band})=>band ? `<rect class="va-rel-fill" x="${Math.min(a,b)}" y="${y-9}" width="${Math.abs(a-b)}" height="18"/>` :
      `<path class="va-rel-stroke va-rel-guide" d="M${a} ${y-9}v18"/>`).join('');
    const ends=(relationMarks??[]).filter(r=>r.type!=='reference').map(r=>{
      const ps=bracket(r), a=ps[0], b=ps.at(-1);
      return relationPath(r,a===b?[[a,y],[a,y-10],[a+14,y-10]]:[[a,y],[a,y-10],[b,y-10],[b,y]]);
    }).join('');
    return {h:y+(rail.offset?34+rail.offset:33),body:guides+body+labels.body+ends+rail.body,keys:keyList(readings)+(bands.length?'<p class="pa-key">● Inside at least one shown interval · ○ Outside every shown interval</p>':'')};
  },{title});
}

export const examples = [
  spaceExample(id, 'introductory', { caption: 'How cold is cold enough?', prompt: 'For a first unit on weather, distinguish the freezing threshold from temperatures strictly below it.',
    passage: 'A thermometer reads −6 °C at dawn, 0 °C at freezing and 4 °C at noon. The alert covers (−∞, 0) °C.',
    names: [['Dawn', 'An early reading'], ['Freezing', 'The threshold reading'], ['Noon', 'The later reading']], claims: { alert: '(-∞, 0)' },
    components: [['readings', 'Weather readings', [-6, 0, 4]]], unit: '°C', measure: 'Temperature', fields: { dataset: 'readings', intervals: ['alert'] } }),
  spaceExample(id, 'advanced', { caption: 'Pitches accepted by three section tests', prompt: 'For students in a university music acoustics lab, compare the boundary conventions before classifying the recorded tunings.',
    passage: 'Signed offsets in cents: Alto −12, Tenor −5, Reference 0, Bass 5 and Soprano 13. The low, middle and high section tests use [-12, -3), [-5, 5], and (3, 15], respectively.',
    names: [['Alto', 'Measured alto offset'], ['Tenor', 'Measured tenor offset'], ['Reference', 'Unshifted pitch'], ['Bass', 'Measured bass offset'], ['Soprano', 'Measured soprano offset']],
    claims: { a: 'Low: [-12, -3)', b: 'Middle: [-5, 5]', c: 'High: (3, 15]' }, components: [['readings', 'Section recordings', [-12, -5, 0, 5, 13]]],
    unit: 'cents', measure: 'Pitch offset', fields: { dataset: 'readings', intervals: ['a', 'b', 'c'] } }),
];
