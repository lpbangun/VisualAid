// Runs entirely in Chromium. NO DOM/text/AX/raster snapshots leave this function.
// Selectors are the versioned observation adapter, not product requirements.
export const selectors = {
  figure:'figure[data-view="readings"]', svg:'svg', marks:'svg [data-sample]',
  direct:'text.vax2-bar-name', markId:'.vax2-bar-badge',
  key:'.vax2-bar-key', entries:'.vax2-bar-key li', keyName:'.vax2-bar-copy bdi',
  keyId:'.vax2-bar-badge', amount:'.vax2-bar-amount', intro:'.vax2-bar-key > p',
  tableRows:'tbody tr', rowName:'th[scope="row"] bdi', rail:'.vax2-rail', stage:'select', bar:'rect.vax2-bar', zero:'line.vax2-route',
};
export function measure({test,selectors:S}) {
  const checks={}, counts={};
  const fig=document.querySelector(S.figure);
  checks.fixtureMounted=!!fig;
  if(!fig) return {checks,counts};
  const g=fig.querySelector(S.svg), marks=[...fig.querySelectorAll(S.marks)], entries=[...fig.querySelectorAll(S.entries)];
  const visible=n=>!!n&&n.checkVisibility()&&n.getBoundingClientRect().width>0&&n.getBoundingClientRect().height>0&&!n.closest('details:not([open])');
  const inside=(a,b,pad=1)=>a.left>=b.left-pad&&a.right<=b.right+pad&&a.top>=b.top-pad&&a.bottom<=b.bottom+pad;
  const text=n=>n?.textContent??'';
  const number=n=>Number(text(n));
  const n=test.names.length;
  counts.marks=marks.length;counts.keyEntries=entries.length;
  checks.markCount=marks.length===n;
  checks.markOrder=marks.every((m,i)=>!i||m.getBoundingClientRect().left>marks[i-1].getBoundingClientRect().left);
  checks.boundOrder=marks.every((m,i)=>m.dataset.entity===`sample-${i}`)&&entries.every((e,i)=>e.dataset.entity===`sample-${i}`);
  checks.keyVisible=visible(fig.querySelector(S.key))&&entries.length===n&&entries.every(visible);
  checks.rawNamesPreserved=entries.length===n&&entries.every((e,i)=>text(e.querySelector(S.keyName))===test.names[i]);
  checks.keyExactValuesAndUnit=entries.length===n&&entries.every((e,i)=>text(e.querySelector(S.amount)).trim()===`${test.values[i]} °C`);
  counts.keyMissingOrInvisibleParts=0;counts.keyPartsOutsideEntry=0;
  counts.keyPartHorizontalOverflow=0;counts.keyPartVerticalOverflow=0;counts.keyPartLargeOverflow=0;
  checks.keyAssociation=entries.every(e=>{
    const id=e.querySelector(S.keyId), name=e.querySelector(S.keyName), amount=e.querySelector(S.amount);
    if(!visible(id)||!(test.blank?!!name:visible(name))||!visible(amount)){counts.keyMissingOrInvisibleParts++;return false;}
    const row=e.getBoundingClientRect(), keyBox=fig.querySelector(S.key).getBoundingClientRect();
    // Inline glyph boxes may overhang a grid content box into its padding. That does
    // not misbind a row: require the same vertical row and containment in the key.
    const associationBox={left:keyBox.left,right:keyBox.right,top:row.top,bottom:row.bottom};
    const fit=[id,name,amount].every(x=>inside(x.getBoundingClientRect(),associationBox));
    for(const x of [id,name,amount]){const b=x.getBoundingClientRect();if(b.left<row.left-1||b.right>row.right+1)counts.keyPartHorizontalOverflow++;if(b.top<row.top-1||b.bottom>row.bottom+1)counts.keyPartVerticalOverflow++;if(!inside(b,row,4))counts.keyPartLargeOverflow++;}
    if(!fit)counts.keyPartsOutsideEntry++;
    return fit;
  });
  checks.bidiIsolation=entries.every(e=>{
    const name=e.querySelector(S.keyName), id=e.querySelector(S.keyId);
    if(!name||!id)return false;
    const style=getComputedStyle(name);
    return /isolate|plaintext/.test(style.unicodeBidi);
  });
  const table=[...fig.querySelectorAll(S.tableRows)];
  checks.tableExact=table.length===n&&table.every((r,i)=>text(r.querySelector(S.rowName))===test.names[i]&&number(r.lastElementChild)===test.values[i]);
  const raw=marks.map(m=>m.querySelector(S.direct)), ids=marks.map(m=>m.querySelector(S.markId));
  const allRaw=raw.length===n&&raw.every((r,i)=>visible(r)&&text(r)===test.names[i]);
  const allIds=ids.length===n&&ids.every(visible)&&new Set(ids.map(text)).size===n&&ids.every((id,i)=>text(id)===text(entries[i]?.querySelector(S.keyId)));
  counts.nameChannels=allRaw?1:0;counts.identifierChannels=allIds?1:0;
  // A whole-chart consistent ID channel is sufficient; boxes, digits, and left-side keys are not required.
  checks.identityChannel=allRaw||allIds;
  const identifierNodes=allIds?ids:raw.filter(Boolean);
  const boxes=identifierNodes.map(x=>x.getBoundingClientRect());
  const svgBox=g.getBoundingClientRect();
  checks.identifiersFit=boxes.length===n&&boxes.every(b=>inside(b,svgBox))&&boxes.every((b,i)=>boxes.slice(i+1).every(c=>b.right<=c.left+.25||c.right<=b.left+.25||b.bottom<=c.top+.25||c.bottom<=b.top+.25));
  checks.identifierReadable=identifierNodes.length===n&&identifierNodes.every(node=>{
    const t=node.matches('text')?node:node.querySelector('text')??node;
    return parseFloat(getComputedStyle(t).fontSize)*(t.getScreenCTM?.().a??1)>=11.9;
  });
  // Deterministic font-local ink test, not screenshot similarity or a Unicode spoof oracle.
  // Added only for v1.1 hostile-canvas tests: the independent oracle is a clean
  // iframe realm; the product still sees the deliberately unavailable main-realm API.
  const canvas=(test.unavailableCanvas?window.chartOracleFrame.contentDocument:document).createElement('canvas');canvas.width=768;canvas.height=128;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  function ink(s,node) {
    const style=getComputedStyle(node??g.querySelector('text'));
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.font=`${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.direction=style.direction;ctx.fillStyle='#000';
    ctx.letterSpacing=style.letterSpacing;ctx.wordSpacing=style.wordSpacing;ctx.fontKerning=style.fontKerning;
    ctx.fillText(s,16,80);
    const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
    let painted=0;for(let i=3;i<data.length;i+=4)if(data[i])painted++;
    return {data,painted};
  }
  let equalPairs=0, blankCount=0;
  if(allRaw) {
    const rasters=test.names.map((s,i)=>ink(s,raw[i]));
    blankCount=rasters.filter(r=>r.painted===0).length;
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(rasters[i].painted&&rasters[i].data.every((v,k)=>v===rasters[j].data[k]))equalPairs++;
  }
  counts.equalRenderedNamePairs=equalPairs;counts.zeroInkNames=blankCount;
  // This channel may not instruct the learner to distinguish identical or unpainted names.
  let idEqualPairs=0,idBlankCount=0;
  if(allIds) {
    const idInk=ids.map(id=>ink(text(id),id.querySelector('text')??id));
    idBlankCount=idInk.filter(r=>r.painted===0).length;
    for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(idInk[i].painted&&idInk[i].data.every((v,k)=>v===idInk[j].data[k]))idEqualPairs++;
  }
  counts.equalRenderedIdentifierPairs=idEqualPairs;counts.zeroInkIdentifiers=idBlankCount;
  checks.visualIdentity=(allIds&&idEqualPairs===0&&idBlankCount===0)||(allRaw&&equalPairs===0&&blankCount===0&&!test.equivalent);
  const intro=text(fig.querySelector(S.intro));
  // Bounded English relation check, not a universal natural-language truth adjudicator.
  const relation=/match|use|read|find|follow|associate|connect|identify/i.test(intro)&&/below|key|list|categor/i.test(intro)&&!/right.to.left|do not match|don't match|ignore/i.test(intro);
  const nameInstruction=relation&&/name|label/i.test(intro);
  const idInstruction=relation&&/badge|number|identifier|\bid\b/i.test(intro);
  checks.instructionRecognized=nameInstruction||idInstruction;
  const ordinalTruth=!allIds||!/number/i.test(intro)||ids.every((id,i)=>text(id)===String(i+1));
  checks.truthfulInstruction=visible(fig.querySelector(S.intro))&&checks.visualIdentity&&ordinalTruth&&checks.markOrder&&((allIds&&idInstruction)||(allRaw&&nameInstruction));
  if(test.rasterProbe) {
    const base=raw.find(Boolean)??entries[0]?.querySelector(S.keyName)??g.querySelector('text');
    const a=ink(test.names[0],base),b=ink(test.names[1],base),control=ink('X',base);
    counts.probeEqualPairs=a.painted&&a.data.every((v,i)=>v===b.data[i])?1:0;
    counts.probeZeroInk=a.painted===0?1:0;
    const controlA=ink('A',base),controlB=ink('B',base);
    checks.inkMeasurementQualified=control.painted>0&&controlA.painted>0&&controlB.painted>0&&!controlA.data.every((v,i)=>v===controlB.data[i]);
    counts.probeEqualSvgBoxes=raw[0]&&raw[1]&&Math.abs(raw[0].getBBox().width-raw[1].getBBox().width)<.01&&Math.abs(raw[0].getBBox().height-raw[1].getBBox().height)<.01?1:0;
  }
  // Geometry is checked independently of the value table: common zero baseline, exact ratios.
  const y0=test.values.map((v,i)=>{
    const mark=marks[i],r=mark?.querySelector(S.bar),line=mark?.querySelector(S.zero);
    if(v===0)return line?+line.getAttribute('y1'):NaN;
    if(!r||!visible(r))return NaN;
    return +r.getAttribute('y')+(v>0?+r.getAttribute('height'):0);
  });
  const zero=y0[0], positive=test.values.findIndex(v=>v!==0);
  const bar=marks[positive]?.querySelector(S.bar);
  const scale=bar?+bar.getAttribute('height')/Math.abs(test.values[positive]):NaN;
  checks.valueGeometry=Number.isFinite(scale)&&scale>0&&y0.length===n&&y0.every(y=>Math.abs(y-zero)<.01)&&test.values.every((v,i)=>{
    if(v===0)return true;
    const r=marks[i]?.querySelector(S.bar);
    return r&&Math.abs(+r.getAttribute('height')-Math.abs(v)*scale)<.01;
  });
  checks.focusBinding=marks.every((m,i)=>m.hasAttribute('data-focused')===(document.querySelector(S.stage)?.value==='focus'&&i===1))&&entries.every((e,i)=>e.hasAttribute('data-focused')===(document.querySelector(S.stage)?.value==='focus'&&i===1));
  checks.noPageHorizontalOverflow=document.documentElement.scrollWidth<=innerWidth;
  return {checks,counts};
}
