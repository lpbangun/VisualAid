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
& .q-part-key li { display:grid; grid-template-columns:auto minmax(0,1fr); gap:.15rem .45rem; grid-template-rows:auto 1fr; align-items:start; padding-block:.3rem; border-block-end:1px solid var(--va-grid); font-size:14px; }
& .q-part-key .q-part-metrics { grid-column:2; display:grid; gap:.1rem; }
& .q-part-metrics > span { color:var(--va-ink-3); }
& .q-part-key:has(> :last-child:nth-child(4)) { grid-template-columns:repeat(2,minmax(0,1fr)); }
& .q-cell-glyph .va-marker { fill:var(--va-paper); stroke:var(--va-paper); }
& .q-cell-light .va-marker { fill:var(--va-ink); stroke:var(--va-ink); }
& .q-part-key .q-part-swatch { inline-size:16px; block-size:16px; }
`);
import { horizontalRelations, relationPath, selectedOperands } from '../../lib/relation-drawing.mjs';

export function render({ mode, name, total, unit, parts, relationMarks }, { hue }) {
  const groups=relationMarks?.filter(r=>r.type==='group' && r.size) ?? [];
  const hues = seriesHues(hue.id, parts.length);
  const label = `${name} · Total ${formatValue(total, unit)}`;
  const rows = p => [['Part',p.value,unit],['Share',percent(p.share)],['Total',total,unit]];
  const labelFor = p => groups.length && mode==='bar' ? formatValue(p.value,unit) : `${percent(p.share)} · ${formatValue(p.value,unit)}`;
  const motifClass = h => ['green','amber'].includes(h.id)?'q-cell-light':'q-cell-glyph';
  const legend = `<ul class="q-part-key">${parts.map((p,i)=>`<li><svg class="q-chart q-part-swatch" viewBox="0 0 16 16" data-va-hue="${hues[i].id}" aria-hidden="true">${rect(0,0,16,16,'q-bar')}<g class="${motifClass(hues[i])}">${atMarker(hues[i],8,8,9)}</g></svg><bdi>${e(p.label)}</bdi><span class="q-part-metrics"><strong>${e(labelFor(p))}</strong>${mode==='grid'?`<span>${p.cells} squares</span>`:''}</span></li>`).join('')}</ul>`;
  return responsive((w,narrow)=>{
    if (mode==='grid') {
      const cell=narrow?26:35, left=(w-10*cell)/2;
      const offset=row=>parts.slice(0,row-1).reduce((sum,part)=>sum+part.cells,0);
      const above=r=>offset(selectedOperands(r)[0].row)<20;
      const chipSlot=horizontalRelations(relationMarks?.filter(above),{width:w,top:2,attached:true,anchor:()=>[w/2]});
      const gridTop=8+chipSlot.offset;
      let i=0;
      const cells=parts.map((p,s)=>hueGroup(hues[s],Array.from({length:p.cells},(_,j)=>{
        const x=left+cell*(i%10),y=gridTop+cell*Math.floor(i++/10), cx=x+cell/2,cy=y+cell/2;
        const h=hues[s], ink=motifClass(h);
        return record(rect(x+1,y+1,cell-2,cell-2,'q-bar'),cx,cy,s,p.label,h,[...rows(p),['Square',`${j+1} of ${p.cells}`]],{glyph:'square',hit:[x,y,x+cell,y+cell]})+
          `<g class="${ink}" pointer-events="none">${atMarker(h,cx,cy,8)}</g>`;
      }).join(''))).join('');
      const anchors=new Map();
      const brackets=(relationMarks??[]).map((r,j)=>{
        const selected=selectedOperands(r), start=offset(selected[0].row), end=offset(selected.at(-1).row+1)-1;
        if (end<start) return '';
        const top=gridTop+Math.floor(start/10)*cell, base=gridTop+(Math.floor(end/10)+1)*cell;
        const a=left+(start%10+.5)*cell, b=left+(end%10+.5)*cell;
        const edge=left-9-j*4;
        // Leave each terminal through the outside edge of its own cell;
        // the long side remains outside the grid even for a partial row.
        const ps=top+cell===base ? [[a,top+1],[a,top-5],[b,top-5],[b,top+1]] :
          [[a,top+1],[a,top-5],[edge,top-5],[edge,base+5],[b,base+5],[b,base-1]];
        if (!above(r) && top+cell===base) {
          const y=base+5;
          anchors.set(r,[b,y]);
          return relationPath(r,[[a,base-1],[a,y],[b,y],[b,base-1]]);
        }
        anchors.set(r,above(r)?[a,top-5]:[b,base+5]);
        return relationPath(r,ps);
      }).join('');
      const rail=(before,y)=>horizontalRelations(relationMarks?.filter(r=>above(r)===before),{width:w,top:y,attached:true,
        anchor:p=>[left+cell*(offset(p.row)%10+.5)],labelAnchor:r=>anchors.get(r)});
      const below=rail(false,gridTop+10*cell+12);
      return legend+svg(w,gridTop+10*cell+14+below.offset,label,cells+brackets+rail(true,2).body+below.body)+note('One square ≈ 1 percentage point (largest-remainder rounding).');
    }
    const direct = parts.every(p=>fits(p.label,p.share*w-4) && fits(labelFor(p),p.share*w-4));
    const position=(p,r)=>{
      const start=parts.slice(0,p.row-1).reduce((sum,part)=>sum+part.share,0)*w;
      const size=parts[p.row-1].share*w;
      return start+(r.type==='group'?(p.row===r.a.row?2:size-2):size/2);
    };
    const rail=horizontalRelations(relationMarks,{width:w,top:0,attached:true,anchor:(p,r)=>[position(p,r)]});
    const offset=Math.max(0,rail.offset-21);
    let left=0;
    const segments=parts.map((p,i)=>{
      const width=p.share*w,cx=left+width/2,x=left+1,bw=Math.max(0,width-2);
      left+=width;
      const h=hues[i],mark=rect(x,42+offset,bw,36,'q-bar');
      const ink=motifClass(h);
      const group=groups.find(r=>i>=r.a.row-1&&i<=r.b.row-1);
      const divisions=group ? Array.from({length:Math.max(0,p.value/group.size-1)},(_,j)=>{
        const u=x+(j+1)*bw*group.size/p.value;
        return `<path class="va-rel-unit-edge" d="M${u} ${42+offset}v36"/>`;
      }).join('') : '';
      return hueGroup(h,record(mark,cx,60+offset,i,p.label,h,rows(p),{glyph:'square'})+divisions+(direct ? text(cx,32+offset,p.label,'middle','q-strong q-ink')+
        text(cx,100+offset,labelFor(p),'middle','q-value') : bw >= 14 ? `<g class="${ink}" pointer-events="none">${atMarker(h,cx,60+offset,12)}</g>` : ''));
    }).join('');
    const outer=direct?111:89;
    const brackets=(relationMarks??[]).map((r,i)=>{
      const points=selectedOperands(r), first=position(points[0],r), last=position(points.at(-1),r), base=42+offset;
      const y=base-6-i*4;
      return relationPath(r,first===last?[[first,base],[first,y],[first+5,y]]:[[first,base],[first,y],[last,y],[last,base]]);
    }).join('');
    return (direct?'':legend)+svg(w,outer+offset,label,segments+brackets+rail.body);
  });
}
export const examples = [
  dataExample(id, 'introductory', { caption: 'Which surface covers most of the schoolyard?', prompt: 'Show each surface as part of the same measured area.',
    category: 'Surface', labels: ['Grass', 'Paving', 'Sand'], unit: 'm²', measure: 'Area', series: [['yard', 'Schoolyard area', [60, 25, 15]]], fields: { dataset: 'yard' } }),
  dataExample(id, 'advanced', { caption: 'Where did the irrigation water go?', prompt: 'Use a 100-square grid to compare approximate shares of the water balance while keeping the exact volumes.',
    category: 'Destination', labels: ['Uptake', 'Drainage', 'Evaporation', 'Retained'], unit: 'L', measure: 'Volume',
    series: [['balance', 'Greenhouse water balance', [32.1, 17.7, 8.2, 6]]], fields: { dataset: 'balance', mode: 'grid' } }),
];
