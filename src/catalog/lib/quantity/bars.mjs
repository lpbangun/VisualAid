import { axisName, formatValue, seriesHues } from '../../drawing.mjs';
import { hueById } from '../../tokens.mjs';
import { round } from './data.mjs';
import { horizontalRelations, relationPath, selectedOperands } from '../relation-drawing.mjs';
import { axisTitle, chartStyles, e, horizontalAxis, hueGroup, line, record, reading, rect, responsive, svg, text, textBox, titleLines, verticalAxis, widthOf } from './chart.mjs';
export { bars } from './legacy-bars.mjs';
import { barStyles as probeStyles } from './legacy-bars.mjs';

export const barStyles = id => ['view-toggle', 'sampler'].includes(id) ? probeStyles(id) : chartStyles(id, `
& .q-chart .q-limit { stroke: var(--va-ink); stroke-width: 1.5; stroke-dasharray: 5 4; vector-effect: non-scaling-stroke; }
& .q-rect-key { inline-size: 10px; block-size: 10px; background: var(--va-hue-mark); flex:none; }
& .q-group-title { font-size:15px; font-weight:650; margin:0 0 7px; }
@media (forced-colors:active) { & .q-rect-key { border:1px solid currentColor; } }
& .q-chart .q-value-paper { fill: var(--va-paper); }
& .q-chart .q-segment-leader { stroke: var(--va-rule); stroke-width: 1; vector-effect: non-scaling-stroke; }
& .q-chart .q-baseline-mark { stroke: var(--va-hue-ink); stroke-width: 2; vector-effect: non-scaling-stroke; }
@media (forced-colors: active) { & .q-chart :is(.q-limit,.q-baseline-mark) { stroke: currentColor; } & .q-chart .q-value-paper { fill: currentColor; } }
`);

export function comparison({ x, y, series, rows, cutoff, cutoffUnit = y.unit, bands, relationMarks }, { hue }, mode = 'single') {
  const stack = mode === 'stack', group = mode === 'group';
  const hues = seriesHues(hue.id, series.length);
  const totals = rows.map(r => round(r.values.reduce((a, b) => a + b, 0)));
  const values = [...(stack ? totals : rows.flatMap(r => r.values)), ...(cutoff === undefined ? [] : [cutoff]),
    ...(relationMarks?.filter(r=>r.type==='reference').flatMap(r=>[r.threshold,r.high??r.threshold]) ?? [])];
  const negative = values.some(v => v < 0), threshold = cutoff !== undefined;
  const bandHues = bands ? seriesHues(hue.id,bands.length).map((h,i)=> /^(Red|Blue)$/.test(bands[i].label) && (x.unit==='nm' || /\(nm\)$/u.test(x.label)) ? hueById[bands[i].label.toLowerCase()] : h) : [];
  const signHue = hueById.magenta;
  const measure = `${axisName(y)} by ${axisName(x)}`;
  const bandIndex = i => bands?.findIndex(b => i >= b.start && i < b.end);
  const paint = (v, i, j) => (threshold ? v < cutoff : v < 0) ? signHue : bands ? bandHues[bandIndex(i)] : hues[j];
  const describe = (i, j, v) => [...(threshold ? [] : [reading(x, rows[i].label)]), reading(stack ? { ...y, label:'Segment' } : y, v),
    ...(stack ? [reading({ label: 'Total', unit: y.unit }, totals[i])] : []),
    ...(threshold ? [['Cutoff', cutoff, cutoffUnit], ['Result', v < cutoff ? 'Below cutoff' : v > cutoff ? 'Above cutoff' : 'At cutoff']] : []),
    ...(bands ? [['Band', bands[bandIndex(i)].label]] : [])];
  return responsive((w, narrow) => {
    if (bands && !negative && w >= 560) {
      const left = 42, right = w - 14, top = 70, bottom = top + 204, step = (right-left)/rows.length;
      const a = verticalAxis(values, left, right, top, bottom, { zero: true, divisions: 4 });
      const headings = bands.map((b, j) => hueGroup(bandHues[j], text((b.start+b.end)*step/2+left,46,b.label,'middle','q-strong q-ink') + line(left+b.start*step+4,56,left+b.end*step-4,56,'q-edge','data-va-inspect-obstacle=""'))).join('');
      const marks = rows.map(({ label, values: [v] }, i) => {
        const start = left + step * i, cx = start + step/2, q = a.scale(v), h = paint(v,i,0), bw = step*.66;
        const mark = v ? rect(cx-bw/2,q,bw,bottom-q,'q-bar') : line(cx-bw/2,q,cx+bw/2,q,'q-baseline-mark');
        return hueGroup(h, record(mark,cx,q,bandIndex(i),bands[bandIndex(i)].label,h,describe(i,0,v),{ glyph:'square',hit:[start,top-7,start+step,bottom+1] }) +
          text(cx,q-12,formatValue(v),'middle','q-value') + text(cx,bottom+22,label,'middle','','data-va-axis-label=""'));
      }).join('');
      return svg(w,bottom+53,measure,axisTitle(left,16,y)+headings+a.markup+marks+axisTitle((left+right)/2,bottom+47,x,'middle')+line(left,bottom,right,bottom,'q-base'),{axis:'x'});
    }
    const gutter = Math.min(narrow ? 94 : 174, Math.max(48, ...rows.map(r => widthOf(r.label)+17)));
    const headroom = Math.max(33, ...values.map(v=>widthOf(formatValue(v))+11));
    const titleOffset = (titleLines(y,w-5).length-1)*18;
    const left = gutter + (negative ? Math.min(66, headroom) : 0), right = w - Math.min(76, headroom);
    const baseTop = group ? 12 : (threshold ? 61 : 38)+titleOffset;
    const axisOpts = {zero:true,divisions:narrow ? 4 : 5};
    const extent = horizontalAxis(values,left,right,0,0,axisOpts).scale;
    const layoutRelations=labelAnchor=>horizontalRelations(relationMarks,{width:w,top:group?3:32+titleOffset,reference:extent,attached:true,labelAnchor,anchor:p=>{
      const values=rows[p.row-1].values, j=p.series;
      const end=stack? values.slice(0,j).reduce((sum,v)=>sum+v,0)+p.value/2 : p.value;
      return [extent(end)];
    }});
    const rel=layoutRelations();
    const top=baseTop+rel.offset;
    const narrowSegments = rows.map(row => {
      let acc=0;
      return row.values.map(value => {
        const start=extent(acc), end=extent(acc=round(acc+value));
        return {cx:(start+end)/2, width:widthOf(formatValue(value))+8, inside:end-start > widthOf(formatValue(value))+10};
      });
    });
    const ledger = i => stack && narrowSegments[i].some(p=>!p.inside);
    const labelWidth = gutter-(group ? 16 : 9);
    const labelSizes = rows.map(({label}) => {
      // Estimate actual word-wrapped lines, including long unbroken words.
      let lines = 1, used = 0;
      for (const word of label.split(/\s+/)) {
        const width = widthOf(word);
        if (used && used + widthOf(' ') + width > labelWidth) { lines++; used = 0; }
        if (width > labelWidth) {
          lines += Math.ceil(width / labelWidth)-1;
          used = width % labelWidth || labelWidth;
        } else used += (used ? widthOf(' ') : 0) + width;
      }
      return lines*16+8;
    });
    const rowSize = rows.map((_,i) => Math.max(group ? series.length * 24 + 9 : ledger(i) ? 57 : 39, labelSizes[i] + (ledger(i) ? 27 : 0))+(stack&&relationMarks?.length?10:0));
    let bottom = top;
    const starts = rowSize.map((step,i) => { if (bands?.some(b=>b.start===i)) bottom += 29; const result=bottom; bottom+=step; return result; });
    const a = horizontalAxis(values,left,right,top,bottom,axisOpts);
    const limitX = threshold ? a.scale(cutoff) : 0;
    const limitText = threshold ? `Cutoff ${formatValue(cutoff, cutoffUnit)}` : '';
    const limitAnchor = limitX < widthOf(limitText)/2 ? 'start' : limitX > w-widthOf(limitText)/2 ? 'end' : 'middle';
    const limit = threshold ? line(limitX,top-12,limitX,bottom,'q-limit','data-va-inspect-obstacle=""') +
      text(limitX,top-18,limitText,limitAnchor,'q-strong','data-va-axis-label=""') : '';
    const headings = (bands ?? []).map((b,i) => hueGroup(bandHues[i],text(left+7,starts[b.start]-8,b.label,'start','q-strong q-ink','data-va-axis-label=""'))).join('');
    const anchors=[];
    const marks = rows.map((row,i)=> {
      anchors[i]=[];
      const labelHeight = rowSize[i] - (ledger(i) ? 27 : 0);
      const cy = starts[i]+labelHeight/2;
      const external = narrowSegments[i].filter(p=>!p.inside);
      let used=left;
      external.forEach((p,k) => {
        const limit=right-external.slice(k+1).reduce((sum,part)=>sum+part.width,0);
        p.labelX=Math.min(limit-p.width/2,Math.max(used+p.width/2,p.cx));
        used=p.labelX+p.width/2;
      });
      let total=0;
      const parts = row.values.map((v,j) => {
        const h = paint(v,i,j), p=a.scale(total), q=a.scale(stack ? total=round(total+v) : v);
        const yy = cy + (group ? (j-(series.length-1)/2)*24 : 0), height=group ? 15 : 23;
        const gap = stack && j > 0 ? Math.min(2, (q-p)/2) : 0;
        const mark = !v ? line(q,yy-height/2,q,yy+height/2,'q-baseline-mark') : rect(Math.min(p+gap,q),yy-height/2,Math.abs(q-p)-gap,height,'q-bar');
        const hit = stack ? [p,starts[i],q,starts[i]+rowSize[i]] : [0,group ? yy-12 : starts[i],w,group ? yy+12 : starts[i]+rowSize[i]];
        const data = record(mark,stack ? (p+q)/2 : q,yy,series.length > 1 ? j : bands ? bandIndex(i) : 0,
          threshold ? row.label : bands ? bands[bandIndex(i)].label : series[j],h,describe(i,j,v),{hit,order:i,glyph:'square',...(!v && {spotlight:true})});
        const exact = formatValue(v);
        let label = '';
        if (!stack) {
          const lw=widthOf(exact), inside=threshold && v<cutoff && q+7+lw>limitX-5;
          const labelX=inside?Math.min(q-7,limitX-7):threshold && v>=cutoff?Math.max(q+7,limitX+7):q+(v<0?-7:7);
          label = text(labelX,yy+5,exact,inside || v<0?'end':'start',`q-value${inside && labelX-lw>p+2?' q-value-paper':''}${threshold?' q-cutoff-value':''}`);
        } else {
          const {cx,inside,labelX} = narrowSegments[i][j];
          label = inside ? text(cx,yy+5,exact,'middle',`q-value${['blue','violet','magenta','red'].includes(h.id)?' q-value-paper':''}`) :
            line(cx,yy+12,labelX,yy+22,'q-segment-leader','data-va-inspect-obstacle=""')+text(labelX,yy+37,exact,'middle','q-value');
        }
        anchors[i][j]=[stack?(p+q)/2:q,yy-height/2];
        return hueGroup(h,data+label);
      }).join('');
      return textBox(0,starts[i],labelWidth,labelHeight,row.label,'end')+parts+(stack ? text(a.scale(totals[i])+7,cy+5,formatValue(totals[i]),'start','q-value'):'');
    }).join('');
    const key = group ? `<div class="q-group-title">${e(axisName(y))}</div><ul class="va-legend" aria-label="Series in top to bottom order">${series.map((s,i)=>`<li data-va-hue="${hues[i].id}"><span class="q-rect-key" aria-hidden="true"></span>${e(s)}</li>`).join('')}</ul>` : threshold ? `<ul class="va-legend" aria-label="Cutoff key">${[signHue,hues[0]].map((h,i)=>`<li data-va-hue="${h.id}"><span class="q-rect-key" aria-hidden="true"></span>${i?'At or above cutoff':'Below cutoff'}</li>`).join('')}</ul>` :
      stack ? `<ul class="va-legend" aria-label="Stack key">${series.map((s,j)=>`<li data-va-hue="${hues[j].id}"><span class="q-rect-key" aria-hidden="true"></span>${e(s)}</li>`).join('')}</ul>` : '';
    const guides=rel.guides.map(({a,b,band})=>(band?rect(Math.min(a,b),top,Math.abs(b-a),bottom-top,'va-rel-fill'):'')+
      line(a,top,a,bottom,'va-rel-stroke va-rel-guide','data-va-inspect-obstacle=""')+
      (band?line(b,top,b,bottom,'va-rel-stroke va-rel-guide','data-va-inspect-obstacle=""'):'' )).join('');
    const labelAnchors=new Map();
    const connectors=(relationMarks??[]).filter(r=>r.type!=='reference').map((r,i)=>{
      const points=selectedOperands(r).map(p=>anchors[p.row-1]?.[p.series??r.series]).filter(Boolean);
      if (!points.length) return '';
      const rail=w-3-i*4;
      if(points.length===1) {const [[x,y]]=points;return relationPath(r,[[x,y],[x,y-5],[x+6,y-5]]);}
      // Lead out above each segment or value label, then join in the right
      // gutter. Keeping the stem outside the plot avoids unrelated bars.
      const [[x,y],[u,v]]=[points[0],points.at(-1)];
      const sameRow=Math.abs(y-v)<.1;
      // Lead down the right gutter, clear of the independently labelled cutoff.
      if (threshold) labelAnchors.set(r,[sameRow?Math.max(x,u):rail-6,Math.min(y,v)-(sameRow?6:5),w]);
      return relationPath(r,sameRow?[[x,y],[x,y-6],[u,y-6],[u,v]]:[[x,y],[x,y-5],[rail,y-5],[rail,v-5],[u,v-5],[u,v]]);
    }).join('');
    return key + svg(w,bottom+32,measure,(group?'':axisTitle(0,16,y,'start',w-5))+guides+a.markup+headings+limit+marks+connectors+(labelAnchors.size?layoutRelations(r=>labelAnchors.get(r)).body:rel.body),{axis:stack?'xy':'y'});
  });
}
