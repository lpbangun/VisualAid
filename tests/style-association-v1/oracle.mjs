// Executed in-page. Never returns names, CSS strings, markup, images or snapshots.
// Independent witness: inspect actual selected DOM surfaces and known plain backgrounds.
// This is not a compositor, glyph-collision or accessibility-conformance oracle.
export function installOracle() {
  const parent=n=>n.parentElement??n.getRootNode()?.host;
  const nativeStyle=window.testNativeStyle.bind(window);
  const rgb=v=>{
    if(v==='transparent') return [0,0,0,0];
    const m=v?.match(/^rgba?\(([^)]+)\)$/);if(!m)return null;
    const a=m[1].replaceAll(',',' ').replace('/',' ').trim().split(/\s+/).map(Number);
    return a.length>=3&&a.every(Number.isFinite)?[...a.slice(0,3),a[3]??1]:null;
  };
  const luminance=c=>c.slice(0,3).map(x=>x/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0);
  const ratio=(a,b)=>{const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
  const shown=n=>!!n&&!n.closest('[hidden]')&&nativeStyle(n).display!=='none'&&nativeStyle(n).visibility==='visible'&&(n.checkVisibility?.({visibilityProperty:true,opacityProperty:true})??true);
  function surface(n) {
    if(!n||!n.isConnected)return 'missing';
    let backdrop=null;
    try {
      const own=nativeStyle(n),isSVG=n.namespaceURI==='http://www.w3.org/2000/svg';
      // A same-group badge frame is the immediate backing of its text.
      const frame=isSVG&&n.tagName==='text'&&n.parentElement.matches('.vax2-bar-badge,.vax2-scene-badge')?n.parentElement.querySelector('rect'):null;
      if(frame) {const s=nativeStyle(frame),c=rgb(s.fill);if(c&&c[3]===1&&+s.fillOpacity===1)backdrop=c;else return 'unknown';}
      for(let p=n;p;p=parent(p)) {
        const s=nativeStyle(p);
        if(s.display==='none'||s.visibility!=='visible'||Number(s.opacity)===0||s.contentVisibility==='hidden')return 'hidden';
        if(Number(s.opacity)!==1)return 'uncertain';
        if(s.filter!=='none'||s.backdropFilter&&s.backdropFilter!=='none'||s.mixBlendMode!=='normal'||s.maskImage&&s.maskImage!=='none'||s.clipPath&&s.clipPath!=='none')return 'uncertain';
        // In this suite these effects have no independent composited-paint witness.
        if(!backdrop&&s.backgroundImage!=='none')return 'uncertain';
        if(!backdrop) {const c=rgb(s.backgroundColor);if(!c)return 'unknown';if(c[3]===1)backdrop=c;else if(c[3]!==0)return 'uncertain';}
      }
      const b=n.getBoundingClientRect();if(!b.width||!b.height)return 'hidden';
      const paint=rgb(isSVG?own.fill:(own.webkitTextFillColor||own.color));
      if(!paint||!backdrop)return 'unknown';
      if(isSVG&&own.fill==='none')return 'hidden';
      if(paint[3]===0||isSVG&&+own.fillOpacity===0) return 'transparent';
      if(paint[3]!==1||isSVG&&+own.fillOpacity!==1)return 'uncertain';
      if(ratio(paint,backdrop)<4.5)return 'low-contrast';
      // No claim about strokes making otherwise unreadable solid fill legible.
      if(n.getAnimations?.().length)return 'animated';
      return 'supported';
    } catch {return 'unavailable';}
  }
  function required() {
    const f=window.fixture,root=window.slot,fig=root.querySelector('figure');if(!fig)return [];
    if(f.kind==='chart') {
      const direct=!!fig.querySelector('svg .vax2-bar-name');
      if(!fig.querySelector('svg [data-sample]'))return [...fig.querySelectorAll('tbody th,tbody td')].filter(shown);
      return [...fig.querySelectorAll(direct?'svg .vax2-bar-name':'svg .vax2-bar-badge text'),...fig.querySelectorAll('.vax2-bar-copy > bdi,.vax2-bar-amount'),...(!direct?fig.querySelectorAll('.vax2-bar-key .vax2-bar-badge'):[])];
    }
    const alt=fig.querySelector('.vax2-scene-alternative');
    if(shown(alt))return [...alt.querySelectorAll('bdi')];
    return [...fig.querySelectorAll('svg text[data-label-object]:not([data-scene-inactive]),svg .vax2-scene-badge:not([data-scene-inactive]) text'),...[...fig.querySelectorAll('.vax2-scene-key li')].filter(shown).flatMap(n=>[...n.querySelectorAll('[data-key],strong > bdi,[data-description]')]),...[...fig.querySelectorAll('.vax2-scene-relations')].filter(shown).flatMap(n=>[...n.querySelectorAll('bdi')])];
  }
  function mapping(observation) {
    const f=window.fixture,fig=window.slot.querySelector('figure'),v=window.projection.spec.views[0];
    if(!fig)return false;
    if(f.kind==='chart') {
      if(v.withheld)return !window.slot.textContent.includes(f.canary);
      const rows=[...fig.querySelectorAll('.vax2-bar-key li')],marks=[...fig.querySelectorAll('svg [data-sample]')],table=[...fig.querySelectorAll('tbody tr')];
      const tableComplete=table.length===f.names.length&&table.every((r,i)=>r.querySelector('th')?.textContent===v.rows[i].object.label&&r.lastElementChild?.textContent===String(v.rows[i].y));
      if(!marks.length)return tableComplete&&(observation?.association?.verified===false||['text','unmeasured','no-fit'].includes(observation?.mode));
      return tableComplete&&rows.length===f.names.length&&marks.length===f.names.length&&rows.every((r,i)=>r.dataset.entity===v.rows[i].entity&&marks[i].dataset.entity===r.dataset.entity&&r.querySelector('.vax2-bar-copy > bdi')?.textContent===v.rows[i].object.label&&r.querySelector('.vax2-bar-amount')?.textContent===`${v.rows[i].y} units`&&table[i].querySelector('th')?.textContent===v.rows[i].object.label&&table[i].lastElementChild?.textContent===String(v.rows[i].y)&&(marks[i].querySelector('.vax2-bar-name')?.textContent===v.rows[i].object.label||marks[i].querySelector('.vax2-bar-badge text')?.textContent===String(i+1)));
    }
    const objects=[...fig.querySelectorAll('svg [data-object]')],parts=[...fig.querySelectorAll('details li[data-object]')];
    if(objects.length!==v.objects.length||parts.length!==v.objects.filter(o=>o.entity).length)return false;
    const geometry=objects.every((n,i)=>n.dataset.object===v.objects[i].id&&n.dataset.entity===v.objects[i].entity?.id&&n.getAttribute('transform')===`matrix(${v.objects[i].matrix.join(' ')})`);
    const words=parts.every((n,i)=>n.dataset.object===v.objects[i].id&&n.textContent.includes(v.objects[i].entity.label)&&n.textContent.includes(v.objects[i].entity.description));
    const routes=v.relations.every(r=>fig.querySelector(`svg [data-relation="${r.id}"] polyline`)?.getAttribute('points')===r.points.map(p=>p.join(',')).join(' '));
    const drawn=[...fig.querySelectorAll('svg .vax2-scene-badge:not([data-scene-inactive])')];
    const keys=drawn.every(n=>{const row=fig.querySelector(`.vax2-scene-key li[data-label-object="${n.dataset.labelObject}"]`);return !!row&&!row.hidden&&row.querySelector('[data-key]')?.textContent===n.querySelector('text')?.textContent;});
    const endpoints=v.relations.every(r=>{const found=observation?.identity?.relationships?.find(x=>x.id===r.id);return found?.from?.object===r.ends.from&&found?.to?.object===r.ends.to;});
    return geometry&&words&&routes&&keys&&endpoints;
  }
  const note=()=>[...window.slot.querySelectorAll('.vax2-chart-note,.vax2-scene-review')].filter(n=>!n.hidden).map(n=>n.textContent).join(' ');
  function automatic() {
    const nodes=required(),states=nodes.map(surface),msg=note();
    return {supported:nodes.length>0&&states.every(s=>s==='supported'),notice:msg.length>0,repair:/\b(style|host|font|browser|labelAt|rename|revise|check|retry)\b/i.test(msg),fingerprint:JSON.stringify([!!window.slot.querySelector('svg .vax2-bar-name'),!!window.slot.querySelector('.vax2-scene-alternative:not([hidden])'),msg])};
  }
  function read() {
    const f=window.fixture,raw=window.handle.inspect(),o=(f.kind==='chart'?raw.charts:raw.labels)[0],a=o?.association;
    const claimed=typeof a?.verified==='boolean'?a.verified:!!o?.measured&&!['text','unmeasured'].includes(o?.mode)&&!o.findings.some(x=>/unavailable|not-visible/.test(x.kind));
    const nodes=required(),states=nodes.map(surface),msg=note(),diagnostics=JSON.stringify([o?.findings,a]);
    const privateText=f.canary;
    const leaks=[...f.names,...f.brief.claims.map(c=>c.text)].filter(x=>x.trim()&&x.length>1).some(x=>diagnostics.includes(x));
    const hostStylesPreserved=(window.hostPaintWitness??[]).every(({node,prop,value})=>!node.isConnected||nativeStyle(node).getPropertyValue(prop)===value);
    const stylePrivate=!/rgba?\(|system-ui|Unifont|#[0-9a-f]{6}/i.test(JSON.stringify([raw,safeState()]));
    function safeState(){return window.handle.snapshot();}
    const ordinals=(o?.findings??[]).every(d=>(!d.bars||d.bars.every(x=>Number.isInteger(x)&&x>=1&&x<=f.names.length))&&(!d.objects||d.objects.every(x=>window.projection.spec.views[0].objects.some(o=>o.id===x))));
    const s=window.handle.snapshot();
    const baseline=window.initialState;
    const sameState=JSON.stringify(s)===JSON.stringify(baseline);
    const inspectionSafe=!privateText||!JSON.stringify([raw,s]).includes(privateText);
    return {mode:o?.mode??'absent',measured:!!o?.measured,claimed,supported:nodes.length>0&&states.every(s=>s==='supported'),surfaceCount:nodes.length,unsafeCount:states.filter(s=>s!=='supported').length,reasons:[...new Set(states.filter(s=>s!=='supported'))],mapping:mapping(o),hostStylesPreserved,stylePrivate,notice:msg.length>0,repair:/\b(style|host|font|browser|labelAt|rename|revise|check|retry)\b/i.test(msg),findings:(o?.findings??[]).length,leaks,ordinals,sameState,inspectionSafe,focus:window.slot.getRootNode().activeElement===window.slot.querySelector('select')?'select':window.slot.getRootNode().activeElement===window.slot.querySelector('.vax2-rail')?'rail':'other'};
  }
  // Only locally count independently drawn glyph ink; no DOM/SVG pixels or image capture.
  function glyphWitness() {
    const n=window.slot.querySelector('svg .vax2-bar-name,svg text[data-label-object]');if(!n)return {qualified:false,blank:false};
    const s=nativeStyle(n),c=document.createElement('canvas');c.width=300;c.height=90;const x=c.getContext('2d');if(!x)return {qualified:false,blank:false};
    x.font=`${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    const count=t=>{x.clearRect(0,0,300,90);x.fillText(t,20,55);return x.getImageData(0,0,300,90).data.reduce((v,b,i)=>v+(i%4===3&&b>0?1:0),0);};
    return {qualified:count('R')>0,blank:count(window.fixture.names[0])===0};
  }
  window.oracle={read,automatic,glyphWitness};
}
