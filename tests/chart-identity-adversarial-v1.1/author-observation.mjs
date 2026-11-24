// Independent v1.1 mounted-author observation. Never returns text, raster or DOM/AX.
// Proposed public API contract is specified in CONTRACT.md; absence on parent is expected failure.
import {measure} from './measure.mjs';
export function authorObservation({test,selectors:S}) {
  const checks={},counts={};
  const fig=document.querySelector(S.figure), h=window.chartAuthorHandle;
  if(!fig||!h)return {checks:{authorMounted:false},counts};
  const visible=n=>!!n&&n.checkVisibility()&&n.getBoundingClientRect().height>0;
  const marks=[...fig.querySelectorAll(S.marks)],entries=[...fig.querySelectorAll(S.entries)];
  const raw=marks.map(m=>m.querySelector(S.direct)),names=entries.map(e=>e.querySelector(S.keyName));
  const nodes=raw.map((r,i)=>r??names[i]);
  // In hostile-canvas cases the independent oracle lives in a separate, unmodified realm.
  // It is harness-only observation, never used to supply runtime findings. The product
  // must not reference harness globals (check for such overfitting before acceptance).
  const doc=window.chartOracleFrame?.contentDocument??document;
  const canvas=doc.createElement('canvas');canvas.width=768;canvas.height=128;
  let ctx,qualified=false,rasters=[];
  function ink(s,node) {
    const cs=getComputedStyle(node);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.font=`${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.direction=cs.direction;ctx.fillStyle='#000';
    ctx.letterSpacing=cs.letterSpacing;ctx.wordSpacing=cs.wordSpacing;ctx.fontKerning=cs.fontKerning;
    ctx.fillText(s,16,80);
    const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    let painted=0;for(let i=3;i<data.length;i+=4)if(data[i])painted++;
    return {data,painted};
  }
  const eq=(a,b)=>a.data.every((v,i)=>v===b.data[i]);
  try {
    ctx=canvas.getContext('2d',{willReadFrequently:true});
    qualified=!!ctx&&nodes.length===test.names.length&&nodes.every(Boolean)&&nodes.every(node=>{
      const a=ink('A',node),b=ink('B',node),x=ink('X',node);
      return a.painted>0&&b.painted>0&&x.painted>0&&!eq(a,b);
    });
    if(qualified)rasters=test.names.map((s,i)=>ink(s,nodes[i]));
  } catch {qualified=false;}
  const blank=[],pairs=[];
  if(qualified) {
    rasters.forEach((r,i)=>{if(!r.painted)blank.push(i+1);});
    for(let i=0;i<rasters.length;i++)for(let j=i+1;j<rasters.length;j++)if(rasters[i].painted&&eq(rasters[i],rasters[j]))pairs.push([i+1,j+1]);
  }
  counts.oracleQualified=qualified?1:0;counts.blankNames=blank.length;counts.collisionPairs=pairs.length;
  counts.firstNameInk=rasters[0]?.painted??-1;
  const unavailable=!!test.unavailableCanvas||!qualified;
  // Runtime information comes only from the live public handle, not a stored projection/state.
  let inspection;try{inspection=h.inspect();}catch{inspection=null;}
  const records=Array.isArray(inspection?.charts)?inspection.charts.filter(c=>c?.view==='readings'):[];
  const record=records.length===1?records[0]:null;
  const needs=unavailable||blank.length>0||pairs.length>0;
  const findings=Array.isArray(record?.findings)?record.findings:[];
  const allowedKinds=['blank','collision','verification-unavailable'];
  const validBars=f=>Array.isArray(f?.bars)&&f.bars.length>0&&f.bars.every((b,i)=>Number.isInteger(b)&&b>=1&&b<=test.names.length&&(!i||b>f.bars[i-1]));
  const useful=f=>validBars(f)&&allowedKinds.includes(f.kind)&&typeof f.message==='string'&&f.message.length>0&&/blank|no.{0,12}ink|invisib|colli|identical|indistinguish|unavailable|unable|cannot|not.{0,12}verif/i.test(f.message)&&typeof f.repair==='string'&&/replac|renam|edit|label|font|retry|review|check|verif/i.test(f.repair);
  // Fixed, ordinal-only vocabulary is enforced by a narrow public data shape. This detects
  // extra raw-name fields; separate denied-canary tests cover model-facing surfaces.
  const shape=f=>Object.keys(f??{}).every(k=>['kind','bars','message','repair'].includes(k));
  const good=findings.every(f=>useful(f)&&shape(f));
  const matching=(kind,bars)=>findings.some(f=>f.kind===kind&&JSON.stringify(f.bars)===JSON.stringify(bars)&&useful(f));
  const expectedUnavailable=Array.from({length:test.names.length},(_,i)=>i+1);
  checks.mountedAuthorDiagnostic=(!needs&&!record)||(!!record&&good&&record.measured===!unavailable&&
    (unavailable?matching('verification-unavailable',expectedUnavailable):blank.every(i=>matching('blank',[i]))&&pairs.every(p=>matching('collision',p))));
  checks.runtimeObservationNotStored=Object.keys(h.snapshot()).every(k=>['version','stateKey','stage','opened','reflection'].includes(k));
  checks.hazardModeTruthful=!needs||record?.mode==='keyed';
  checks.noFalsePaintFinding=good&&findings.every(f=>unavailable?f.kind==='verification-unavailable':
    f.kind==='blank'?blank.includes(f.bars[0])&&f.bars.length===1:
    f.kind==='collision'?pairs.some(p=>JSON.stringify(p)===JSON.stringify(f.bars)):false);
  const ids=marks.map(m=>m.querySelector(S.markId));
  const text=n=>n?.textContent??'';
  const allIds=ids.length===test.names.length&&ids.every(visible)&&new Set(ids.map(text)).size===test.names.length&&ids.every((n,i)=>text(n)===text(entries[i]?.querySelector(S.keyId)));
  checks.safeKeyWhenUnverified=!unavailable||(allIds&&record?.mode==='keyed'&&record?.measured===false);
  checks.targetedKeyBinding=!needs||!!record&&Array.isArray(record.keyed)&&record.keyed.length===test.names.length&&
    record.keyed.every((k,i)=>k.bar===i+1&&k.key===text(ids[i])&&typeof k.key==='string'&&k.key.length>0)&&new Set(record.keyed.map(k=>k.key)).size===test.names.length;
  // An actually blank/colliding name may not remain the learner's only instruction channel.
  const intro=text(fig.querySelector(S.intro));
  checks.authorTruthfulAssociation=!needs||allIds&&/badge|number|identifier|\bid\b/i.test(intro)&&!/match.{0,16}name/i.test(intro);
  counts.publicChartRecord=record?1:0;counts.runtimeFindingCount=findings.length;
  return {checks,counts};
}

export async function authorJourney(page,{projections,test,selectors,settle,record}) {
  for(const [journey,projection] of Object.entries(projections)) {
    await page.evaluate(p=>{window.chartAuthorHandle=VisualAidExplainerV2.mount(document.querySelector('#slot'),p);},projection);
    await settle(page);
    for(const stage of ['overview','focus']) {
      const select=page.locator(selectors.stage);await select.focus();await select.press(stage==='overview'?'Home':'End');await settle(page);
      const result=await page.evaluate(authorObservation,{test,selectors});record(result,{authorJourney:journey,stage});
      // Preview/inspect is not automatically equivalent to the released learner mount.
      // Preserve the same paint, association, value and geometry checks for each author path.
      const original=await page.evaluate(measure,{test,selectors});record(original,{authorJourney:journey,stage});
    }
    await page.evaluate(()=>{chartAuthorHandle.destroy();delete window.chartAuthorHandle;});
  }
}
