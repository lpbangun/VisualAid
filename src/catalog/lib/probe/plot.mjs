import { axisName, formatValue } from '../../drawing.mjs';
import { hueById } from '../../tokens.mjs';
import { chartStyles, axisTitle, dot, horizontalAxis, hueGroup, line, record, rect, responsive, svg, text, textBox, widthOf } from '../quantity/chart.mjs';

export const probePlotStyles = id => chartStyles(id, `
& .q-chart .probe-reading { stroke:var(--va-paper-2); stroke-width:7; paint-order:stroke; stroke-linejoin:round; }
& .q-chart .probe-reference { stroke:var(--va-ink-2); stroke-width:1.5; stroke-dasharray:5 4; }
& .q-chart .probe-zero, & .q-chart .probe-last { stroke:var(--va-hue-ink); stroke-width:2; }
& .q-chart .probe-previous { fill:var(--va-paper); stroke:var(--va-ink-2); stroke-width:1.5; }
& .q-chart .probe-changed { stroke:var(--va-hue-ink); stroke-width:2; stroke-dasharray:3 2; vector-effect:non-scaling-stroke; }
& .q-chart .probe-latest { stroke:var(--va-blue-ink); stroke-width:2; stroke-dasharray:3 2; }
`);

// One horizontal scale for the same evidence through panels, playback and
// bars/dots. Distinct endpoint geometry supplies the ring in either view.
export function probePlot(spec, { dots=false, panel, compact=false } = {}) {
  const { x, y, rows, cutoff, ghost, domainValues=[] } = spec;
  const values = [...rows.map(r=>r.values[0]), ...domainValues, ...(cutoff === undefined ? [] : [cutoff])];
  const format = n => y.unit === '$' ? `$${formatValue(n)}` : formatValue(n).replace(/^-/, '−');
  return responsive((w,narrow) => {
    const gutter = Math.max(54, Math.min(narrow ? 94 : 152, Math.max(...rows.map(r=>widthOf(r.label)+10))));
    const labelWidth = Math.max(35, ...values.map(v=>widthOf(format(v))+14));
    const signedGutter=narrow ? Math.max(18,labelWidth-14) : labelWidth;
    const left = gutter + (Math.min(...values)<0 ? signedGutter : 0), right = w-(narrow ? signedGutter : labelWidth)-4;
    const top = cutoff === undefined ? 32 : 60, stride = compact ? 31 : 38, bottom = top + rows.length*stride;
    const signed=values.some(v=>v<0)&&values.some(v=>v>0);
    const a = horizontalAxis(values,left,right,top,bottom,{zero:true,tight:signed,divisions:narrow?4:5});
    const base = a.scale(0);
    const marks = rows.map(({label,values:[v]},i)=>{
      const cy = top+(i+.5)*stride, q = a.scale(v);
      const namedChannel = rows.some(r=>r.label==='Blue') && (label==='Blue'?'blue':label==='Red'?'red':label==='Lamp'?'violet':null);
      const h = hueById[namedChannel || ((cutoff === undefined ? v<0 : v<cutoff) ? 'magenta' : 'blue')];
      const mark = dots ? dot(q,cy,v<0?2:0) : v ? rect(Math.min(base,q),cy-8,Math.abs(q-base),16,'q-bar') : `<circle class="probe-zero" cx="${q}" cy="${cy}" r="3.5" fill="var(--va-paper)"/>`;
      const unit = y.unit === '$' ? undefined : y.unit;
      const data = record(mark,q,cy,0,panel ? `${panel} · ${label}` : label,h,[[y.label,unit ? format(v) : format(v),unit],...(cutoff === undefined ? [] : [['Cutoff',v<cutoff?'Below':v===cutoff?'At':'Above']]),...(ghost ? [['Previous',format(ghost[i][0]),unit]] : [])],{key:`row-${i}`,order:i,hit:[gutter,cy-stride/2,w,cy+stride/2]});
      const previous = ghost && ghost[i][0] !== v ? `<circle class="probe-previous" cx="${a.scale(ghost[i][0])}" cy="${cy}" r="3.5"/>` : '';
      const reading=format(v), k=cutoff===undefined ? Infinity : a.scale(cutoff);
      const labelOnLeft=v<0 || (q+6<k && k<q+14+widthOf(reading) && q-base>widthOf(reading)+9);
      const labelX=q+(labelOnLeft?-9:10);
      return textBox(0,cy-stride/2,gutter-8,stride,label,'end')+hueGroup(h,data+previous+text(labelX,cy+5,reading,labelOnLeft?'end':'start','q-value probe-reading'));
    }).join('');
    const k = cutoff === undefined ? '' : line(a.scale(cutoff),top-5,a.scale(cutoff),bottom,'probe-reference').replace('<line','<line data-va-inspect-obstacle')+text(a.scale(cutoff),44,`Cutoff ${formatValue(cutoff,'%')}`,a.scale(cutoff)>w-95?'end':'middle','q-strong','data-va-axis-label');
    return svg(w,bottom+30,axisName(y),axisTitle(0,16,y,'start',w-3)+a.markup+k+marks,{axis:'y'});
  });
}
