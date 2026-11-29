export { mount } from '../../lib/inspect.mjs';
import { identifier, object, paragraph, requireAt, table } from '../../contracts.mjs';
import { formatValue, seriesHues } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindOne, exactFallback as fallback, requireKind, result, round } from '../../lib/quantity/data.mjs';
import { atMarker, chartStyles, e, fits, hueGroup, note, rect, record, responsive, svg, text } from '../../lib/quantity/chart.mjs';

export const id = 'part-whole';
export const schema = object({ dataset: identifier, mode: { type: 'string', enum: ['bar', 'grid'] } }, ['dataset']);
export { fallback };
const percent = s => formatValue(round(s * 100, 2), '%');
const gridNote = 'Each square is one percentage point. The 100 squares use largest-remainder rounding.';
export function compile({ dataset, mode = 'bar' }, ctx) {
  const d = bindOne(dataset, ctx);
  requireKind(d, 'category', '/fields/dataset');
  const total = round(d.rows.reduce((sum, r) => sum + r.y, 0));
  requireAt(d.rows.length <= 4 && d.rows.every(r => r.y >= 0) && total > 0, '/fields/dataset', 'Choose two to four nonnegative parts with a positive total.', { code: 'encoding-mismatch' });
  const parts = d.rows.map(r => ({ label: r.object.label, value: r.y, share: r.y / total }));
  if (mode === 'grid') {
    const cells = parts.map(p => Math.floor(p.share * 100));
    const priority = parts.map((p, i) => ({ i, remainder: round(p.share * 100 - cells[i], 12) })).sort((a, b) => b.remainder - a.remainder || a.i - b.i);
    priority.slice(0, 100 - cells.reduce((sum, n) => sum + n, 0)).forEach(({ i }) => cells[i]++);
    parts.forEach((p, i) => { p.cells = cells[i]; });
  }
  const alt = [paragraph(`${d.title} · Total: ${formatValue(total, d.y.unit)}. Shares are rounded to two decimal places where needed.`),
    ...(mode === 'grid' ? [paragraph(gridNote)] : []), table([d.x.label, d.y.label, 'Share', ...(mode === 'grid' ? ['Squares'] : [])],
      parts.map(p => [p.label, formatValue(p.value, d.y.unit), percent(p.share), ...(mode === 'grid' ? [String(p.cells)] : [])]))];
  return result({ mode, name: d.title, total, unit: d.y.unit, parts }, alt);
}
export const styles = chartStyles(id, `
& .q-part-key { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,10rem),1fr)); gap:.55rem 1rem; list-style:none; padding:0; margin-block:0 .65rem; }
& .q-part-key li { display:grid; grid-template-columns:auto minmax(0,1fr); gap:.15rem .45rem; align-items:center; padding-block:.3rem; border-block-end:1px solid var(--va-grid); font-size:14px; }
& .q-part-key .q-part-metrics { grid-column:2; display:flex; flex-wrap:wrap; gap:.15rem .55rem; font-variant-numeric:tabular-nums; }
& .q-part-metrics > span { white-space:nowrap; color:var(--va-ink-3); }
`);
export function render({ mode, name, total, unit, parts }, { hue }) {
  const hues = seriesHues(hue.id, parts.length);
  const label = `${name} · Total ${formatValue(total, unit)}`;
  const rows = p => [['Part',p.value,unit],['Share',percent(p.share)],['Total',total,unit],...(mode==='grid'?[['Squares',p.cells]]:[])];
  const legend = `<ul class="q-part-key">${parts.map((p,i)=>`<li>${atMarker(hues[i],8,8,16)}<bdi>${e(p.label)}</bdi><span class="q-part-metrics"><strong>${percent(p.share)}</strong><span>${e(formatValue(p.value,unit))}</span>${mode==='grid'?`<span>${p.cells} squares</span>`:''}</span></li>`).join('')}</ul>`;
  return responsive((w,narrow)=>{
    if (mode==='grid') {
      const cell=narrow?20:25, left=(w-10*cell)/2;
      let i=0;
      const cells=parts.map((p,s)=>hueGroup(hues[s],Array.from({length:p.cells},()=>{
        const x=left+cell*(i%10),y=8+cell*Math.floor(i++/10), cx=x+cell/2,cy=y+cell/2;
        return record(rect(x+1,y+1,cell-2,cell-2,'q-outline'),cx,cy,s,p.label,hues[s],rows(p),{hit:[x,y,x+cell,y+cell]})+atMarker(hues[s],cx,cy,9);
      }).join(''))).join('');
      return legend+svg(w,10*cell+21,label,cells)+note('One square ≈ 1 percentage point (largest-remainder rounding).');
    }
    let left=0;
    const segments=parts.map((p,i)=>{
      const width=p.share*w,cx=left+width/2,x=left+1,bw=Math.max(0,width-2);
      left+=width;
      const h=hues[i],mark=rect(x,42,bw,36,'q-bar');
      return hueGroup(h,record(mark,cx,60,i,p.label,h,rows(p))+(fits(p.label,bw-5)?text(cx,32,p.label,'middle','q-strong q-ink','data-va-axis-label=""'):'')+
        (fits(percent(p.share),bw-5)?text(cx,100,percent(p.share),'middle','q-value') : ''));
    }).join('');
    return legend+svg(w,111,label,segments);
  });
}
export const examples = [
  dataExample(id, 'introductory', { caption: 'Which surface covers most of the schoolyard?', prompt: 'Show each surface as part of the same measured area.',
    category: 'Surface', labels: ['Grass', 'Paving', 'Sand'], unit: 'm²', measure: 'Area', series: [['yard', 'Schoolyard area', [60, 25, 15]]], fields: { dataset: 'yard' } }),
  dataExample(id, 'advanced', { caption: 'Where did the irrigation water go?', prompt: 'Use a 100-square grid to compare approximate shares of the water balance while keeping the exact volumes.',
    category: 'Destination', labels: ['Uptake', 'Drainage', 'Evaporation', 'Retained'], unit: 'L', measure: 'Volume',
    series: [['balance', 'Greenhouse water balance', [32.1, 17.7, 8.2, 6]]], fields: { dataset: 'balance', mode: 'grid' } }),
];
