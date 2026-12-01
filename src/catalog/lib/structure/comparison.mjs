import { axisName, escape, formatValue, zeroDomain } from '../../drawing.mjs';
import { diagram, domPlot, glyph, link, palette, part, stylesFor } from '../process/inspection.mjs';
import { scoped, text } from './presentation.mjs';

export function compareMatrix({ series, rows, x, y }) {
  const [min,max]=zeroDomain(rows.flatMap(r=>r.values)), span=max-min || 1, zero=-min/span*100;
  const hueFor=(v,i)=>series.length===1&&min<0 ? palette(v<0?1:0) : palette(i,series.length);
  return diagram(`<p class="cmp-title" data-va-axis-label>${text(axisName(y))}</p><table ${domPlot} class="cmp-table"><thead data-va-axis-label><tr><th scope="col">${text(axisName(x))}</th>${series.map((name,i)=>`<th scope="col">${glyph(palette(i,series.length))} ${text(name)}</th>`).join('')}</tr></thead><tbody>${rows.map(({label,values},r)=>`<tr><th scope="row" data-va-axis-label>${text(label)}</th>${values.map((v,i)=>{
    const hue=hueFor(v,i), reading=formatValue(v,y.unit), end=(v-min)/span*100;
    return part(`<td data-va-hue="${hue.id}"><span class="cmp-value">${escape(reading)}</span><span class="cmp-meter" aria-hidden="true"><i style="inset-inline-start:${Math.min(end,zero)}%;inline-size:${Math.abs(end-zero)}%"></i>${v===0?`<b style="inset-inline-start:${zero}%"></b>`:''}</span></td>`,`${r}-${i}`,series[i],[[x.label,label],[y.label,v,y.unit]],{series:r,order:i,cell:[i,r],hue:hue.id,readoutOnly:true});
  }).join('')}</tr>`).join('')}</tbody></table>`, 'Compare exact values', 'cmp-diagram');
}

export function textMatrix(alt) {
  const table=alt.find(block=>block.type==='table');
  if (!table) return '';
  return diagram(`<table ${domPlot} class="cmp-table"><thead data-va-axis-label><tr>${table.headers.map(v=>`<th scope="col">${text(v)}</th>`).join('')}</tr></thead><tbody>${table.rows.map((row,r)=>`<tr>${row.map((v,i)=>part(`<td>${text(v)}</td>`,`${r}-${i}`,table.headers[i],[['Value',v]],{series:r,order:i,cell:[i,r],readoutOnly:true})).join('')}</tr>`).join('')}</tbody></table>`, 'Compare attributes', 'cmp-diagram');
}

function niceSteps(min,max) {
  const raw=(max-min)/4 || 1, base=10**Math.floor(Math.log10(raw)), step=base*([1,2,2.5,5,10].find(n=>n>=raw/base) ?? 10);
  const first=Math.floor(min/step), last=Math.ceil(max/step);
  return Array.from({length:last-first+1},(_,i)=>Number(((first+i)*step).toPrecision(10)));
}
export function compareViews({ series, rows, x, y }) {
  const [min,max]=zeroDomain(rows.flatMap(r=>r.values)), ticks=niceSteps(min,max), a=ticks[0], b=ticks.at(-1);
  const position=v=>6+88*(v-a)/(b-a || 1);
  const hueFor=(v,i)=> min<0 && series.length===1 ? palette(v<0?1:0) : palette(i,series.length);
  const guides=ticks.map(v=>`<i class="cmp-gridline" style="left:${position(v)}%" aria-hidden="true"></i>`).join('');
  const axis=`<div class="cmp-axis" data-va-axis-label>${ticks.map(v=>`<span style="left:${position(v)}%">${escape(formatValue(v).replace(/^-/, '−'))}</span>`).join('')}</div>`;
  const signKey = min<0 && series.length===1 ? `<ul class="cmp-legend cmp-sign-key" aria-label="Sign key"><li data-va-hue="green">${glyph(palette(1))} Negative</li><li data-va-hue="blue">${glyph(palette(0))} Positive</li><li><span class="cmp-zero-key" aria-hidden="true"></span> Zero</li></ul>` : '';
  return diagram(`${signKey}<div ${domPlot} class="cmp-panels">${['Bars','Dots'].map((view,p)=>`<section><h3 data-va-axis-label>${view} <span>${text(axisName(y))}</span></h3>${series.length>1?`<div class="cmp-legend" data-va-axis-label>${series.map((label,i)=>`<span>${glyph(palette(i,series.length))} ${text(label)}</span>`).join('')}</div>`:''}${axis}
    ${rows.map(({label,values},r)=>`<div class="cmp-group"><strong data-va-axis-label>${text(label)}</strong>${values.map((v,i)=>{
      const hue=hueFor(v,i), left=Math.min(position(0),position(v)), width=Math.abs(position(v)-position(0)), key=`${p}-${r}-${i}`;
      const mark=part(`<span class="cmp-mark ${p?'cmp-dot':v===0?'cmp-zero-mark':'cmp-bar'}" data-va-hue="${hue.id}"${v===0?' data-va-zero':''} style="left:${p?position(v):left}%;${p?'':`width:${width}%`}"></span>`,key,series.length===1?label:`${label} · ${series[i]}`,[['Panel',p?'Dots':'Bars'],[y.label,v,y.unit]],{series:r,order:p*series.length+i,hue:hue.id,glyph:p?'circle':'square',neutral:v===0,readoutOnly:true});
      return `<div class="cmp-measure"><span class="cmp-track">${guides}<i style="left:${position(0)}%" aria-hidden="true"></i>${mark}</span><span ${link(key)} class="cmp-printed">${escape(formatValue(v,y.unit).replace(/^-/, '−'))}</span></div>`;
    }).join('')}</div>`).join('')}</section>`).join('')}</div>`, 'Compare the bar and dot views','cmp-diagram');
}

export const comparisonStyles = id => stylesFor(id)+scoped(id,`
$ .cmp-diagram { max-inline-size:850px; }
$ .cmp-title { margin:0 0 8px; color:var(--va-ink); font-weight:650; }
$ .cmp-table { width:100%; table-layout:fixed; border-collapse:collapse; }
$ .cmp-table th, $ .cmp-table td { padding:7px; border-block-end:1px solid var(--va-grid); overflow-wrap:anywhere; }
$ .cmp-table th { font-weight:650; text-align:start; }
$ .cmp-table thead th { border-block-end:1px solid var(--va-rule); }
$ .cmp-table :is(thead th, td):not(:first-child) { text-align:end; }

$ .cmp-meter { display:block; height:9px; position:relative; margin-block-start:4px; background:var(--va-paper-3); }
$ .cmp-meter i, $ .cmp-meter b { position:absolute; display:block; block-size:100%; background:var(--va-hue-mark); }
$ .cmp-meter b { inline-size:2px; }
$ .cmp-panels { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,24rem),1fr)); gap:16px; }
$ .cmp-panels section { min-width:0; border-block-start:1px solid var(--va-rule); }
$ .cmp-panels h3 { margin:7px 0 10px; display:flex; align-items:baseline; justify-content:space-between; flex-wrap:wrap; gap:4px 8px; font:650 17px/1.25 var(--va-sans); }
$ .cmp-panels h3 span { font-size:14px; color:var(--va-ink-3); }
$ .cmp-legend { display:flex; flex-wrap:wrap; gap:5px 12px; }
$ .cmp-measure { display:grid; grid-template-columns:minmax(0,1fr) 5.75em; }
$ .cmp-axis { position:relative; height:24px; margin-inline-end:5.75em; }
$ .cmp-axis span { position:absolute; translate:-50% 0; font-size:14px; white-space:nowrap; color:var(--va-ink-3); }
$ .cmp-group { padding:7px 0; border-block-start:1px solid var(--va-grid); }
$ .cmp-measure { align-items:center; gap:0; min-block-size:26px; }
$ .cmp-track { position:relative; height:24px; }
$ .cmp-track i { position:absolute; inset-block:0; border-inline-start:1.5px solid var(--va-ink-2); }
$ .cmp-mark { position:absolute; top:50%; translate:0 -50%; block-size:14px; background:var(--va-hue-mark); }
$ .cmp-track .cmp-gridline { border-color:var(--va-grid); }
$ .cmp-sign-key { list-style:none; padding:0; margin:0 0 10px; font-size:14px; }
$ .cmp-zero-key { display:inline-block; inline-size:10px; block-size:5px; border-block-start:2px solid var(--va-ink-2); }
$ .cmp-zero-mark { min-inline-size:12px; block-size:3px; translate:-50% -50%; }
$ .cmp-mark[data-va-zero] { background:var(--va-ink-2); }
$ .cmp-bar { min-inline-size:3px; }
$ .cmp-dot { inline-size:12px; block-size:12px; border-radius:50%; translate:-50% -50%; }
$ .cmp-printed { justify-self:end; padding-inline-start:3px; text-align:end; overflow-wrap:anywhere; font-weight:600; }
$ [data-va-plot="dom"] .cmp-mark[data-va-focused] { outline:2px solid var(--va-blue-mark); outline-offset:3px; box-shadow:0 0 0 3px var(--va-paper); }
$ [data-va-plot="dom"] .cmp-dot[data-va-focused] { outline:none; border-radius:50%; box-shadow:0 0 0 2px var(--va-blue-mark); border:2px solid var(--va-paper); }
$ [data-va-plot="dom"] td[data-va-focused] { outline-offset:-4px; }
@media (max-width:450px) { $ .cmp-measure { min-block-size:24px; } $ .cmp-group { padding-block:4px; } }
@media (forced-colors:active) { $ :is(.cmp-mark,.cmp-meter i) { background:currentColor; } }
`);
