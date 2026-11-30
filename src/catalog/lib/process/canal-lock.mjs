import { escape } from '../../drawing.mjs';
import { link, part, svgPlot } from './inspection.mjs';

export function canalLock(lock, parts, stage) {
  const lower=100, upper=65, chamber=stage===0?lower:stage===1?81:upper;
  const byId=new Map(parts.map(p=>[p.id,p]));
  const regions=[byId.get(lock.lower),byId.get(lock.chamber),byId.get(lock.upper)];
  const text=(x,y,copy,key)=>`<text class="lock-label" x="${x}" y="${y}" text-anchor="middle" ${link(key)}>${escape(copy)}</text>`;
  const waters=[lower,chamber,upper].map((y,i)=>{
    const {id,label,description}=regions[i], x=[9,116,226][i], end=[110,220,326][i], bottom=[135,135,110][i];
    const center=i===0?40:i===1?149:282;
    return part(`<rect data-va-ring-under class="lock-water" x="${x}" y="${y}" width="${end-x}" height="${bottom-y}"/>`,id,label,[['Water level',i===0?'Lower':i===1?['Matches the lower reach','Rising','Matches the upper reach'][stage]:'Upper'],['Description',description]],{x:center,y:y+17,order:2*i,readoutOnly:true})+
      `<foreignObject x="${x+1}" y="150" width="${end-x-2}" height="37"><div class="lock-reach" ${link(id)}><bdi>${escape(label)}</bdi></div></foreignObject>`;
  }).join('');
  const bx=[57,168,277][stage],by=[lower,chamber,upper][stage];
  const boat=part(`<path class="lock-boat" transform="translate(${bx} ${by})" d="M-24 -9 H24 L15 3 H-15 Z M-10 -9 L-6 -21 H8 L13 -9 Z"/>`,lock.boat.id,lock.boat.label,[['Position',regions[stage].label],['Description',lock.boat.description]],{x:bx,y:by-4,order:6});
  const gates=[lock.lowerGate,lock.upperGate].map((gate,i)=>{
    const x=i===0?113:223, isOpen=i===0?stage===0:stage===2, y=isOpen?53:92;
    return `<path class="lock-guide" d="M${x} 50V135"/>`+part(`<rect class="${isOpen?'lock-gate lock-open':'lock-gate'}" x="${x-3}" y="${y-16}" width="6" height="32" rx="1"/>`,gate.id,gate.label,[['Position',isOpen?'Open':'Closed'],['Description',gate.description]],{x,y,order:2*i+1,hue:'violet'})+text(i===0?86:248,25,`${gate.label}: ${isOpen?'open':'closed'}`,gate.id);
  }).join('');
  const terrain='<path class="lock-floor" d="M8 136H224V111H326 M8 136v7h224v-25h94"/>';
  return `<svg ${svgPlot} class="p-figure canal-lock" viewBox="0 0 334 187" aria-hidden="true">${waters}${terrain}${gates}${boat}</svg>`;
}

export const canalStyles=`
[data-va-kind="staged-scene"] .lock-water { fill:var(--va-blue-tint); stroke:var(--va-blue-mark); stroke-width:1.5; }
[data-va-kind="staged-scene"] .lock-floor { fill:none; stroke:var(--va-rule); stroke-width:1.5; stroke-linecap:round; pointer-events:none; }
[data-va-kind="staged-scene"] .lock-guide { fill:none; stroke:var(--va-rule); stroke-width:1.2; stroke-dasharray:5 4; pointer-events:none; }
[data-va-kind="staged-scene"] .lock-gate { fill:var(--va-violet-ink); stroke:var(--va-violet-ink); }
[data-va-kind="staged-scene"] .lock-open { fill:var(--va-violet-tint); }
[data-va-kind="staged-scene"] .lock-boat { fill:var(--va-blue-ink); stroke:var(--va-paper); stroke-width:1.4; stroke-linejoin:round; }
[data-va-kind="staged-scene"] .p-figure .lock-label, [data-va-kind="staged-scene"] .lock-reach { font:600 14px/1.2 var(--va-sans); fill:var(--va-ink); }
[data-va-kind="staged-scene"] .lock-reach { text-align:center; overflow-wrap:anywhere; }
@media (forced-colors:active) { [data-va-kind="staged-scene"] :is(.lock-water,.lock-floor,.lock-guide,.lock-gate,.lock-boat) { stroke:currentColor; } }
`;
