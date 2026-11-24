import assert from 'node:assert/strict';
import { copyFile, mkdir, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const proof=resolve(process.argv[2]??'.visualaid-build/proof/framework-bar-categories');
const hostDir=resolve(process.env.VAX2_PROOF_HOST??'.visualaid-build/host');
await mkdir(proof,{recursive:true});
const entry=join(hostDir,'bar-public.mjs');
await writeFile(entry,'export { createExplainerHost, assets } from "@visualaid/core/explainer/v2";\n');
const {createExplainerHost,assets}=await import(pathToFileURL(entry).href);
for (const [key,name] of [['runtime','runtime.js'],['style','style.css'],['store','store.cjs']]) await copyFile(fileURLToPath(assets[key]),join(proof,name));
await copyFile(new URL('../framework-consumer/reader.js',import.meta.url),join(proof,'reader.js'));

const ordinary=['Warm inlet','Warm outlet','Cool inlet','Cool outlet'];
const fixtures={
  collision:['An exceptionally long category label','1',...ordinary.slice(2)],
  second:['A long label for the first observation','Phase two is an exceptionally long name','2','Cool outlet','01','One','①','#1'],
  tokens:['2','01','1','One','⑦','#1'],
  lookalikes:['Cold inlet','Cold\u00a0inlet','Cool inlet','Cool\u200binlet','Café','Cafe\u0301','Inlet','inlet','\u200b'],
  nbsp:['Cold inlet','Cold\u00a0inlet'], zwsp:['Cool inlet','Cool\u200binlet'],
  nfd:['Café','Cafe\u0301'], case:['Inlet','inlet'],
  bidi:['نقطة القياس 12 — مدخل طويل للغاية','בדיקה 23: יציאה','Probe 7 — שער 5','A \u202eISO 42\u202c / 99'],
  distinct:['猫','火','山','水'], ordinary,
  dense:Array.from({length:16},(_,i)=>`Observation${String(i+1).padStart(2,'0')}${'Unbroken'.repeat(5)}`.slice(0,48))
};
const datasets={};
for (const [name,names] of Object.entries(fixtures)) {
  const claims=[], claim=(id,text)=>{claims.push({id,text,scope:'illustrative',sources:[],modelInput:'allow'});return id;};
  const entities=names.map((text,i)=>({id:`sample-${i}`,label:claim(`name-${i}`,text),description:claim(`desc-${i}`,`Reading at position ${i+1}.`)}));
  const rows=entities.map(({id},i)=>({entity:id,y:['dense','bidi'].includes(name)?(i-1)*3.125:[60,48,20,32][i%4]}));
  const brief={version:2,id:`bars-${name}`,title:'Synthetic temperatures',objective:'Associate each supplied category with its reading.',
    task:{id:'compare',need:'compare',prompt:'What is the reading for each category?',dataset:'readings',keep:{entities:entities.map(e=>e.id),relationships:[],claims:[]},reflection:'What did you compare?'},
    policy:{visuals:true,interaction:true,preferWords:false,observationConsent:false,followUp:false},sources:[],claims,entities,relationships:[],
    datasets:[{id:'readings',claim:claim('dataset','Fictional readings'),kind:'category',x:{label:'Category'},y:{label:'Temperature',unit:'°C'},rows}]};
  const draft={version:2,task:'compare',mode:'visual',rationale:'Compare the fictional readings with vertical bars.',
    views:[{id:'readings',type:'chart',encoding:'bars',dataset:'readings',caption:claim('caption','Compare the supplied readings on the zero baseline.')}],
    stages:[{id:'overview',label:claim('overview','Overview'),note:claim('all','Compare all readings.'),entities:[],relations:[]},
      {id:'focus',label:claim('focus','Inspect the last reading'),note:claim('last','Compare the highlighted reading with its neighbours.'),entities:[rows.at(-1).entity],relations:[]}]};
  const host=createExplainerHost(brief), compiled=host.compile(draft);
  assert.equal(compiled.outcome,'visual',JSON.stringify(compiled.diagnostics));
  const projection=host.render(host.approve(compiled,{revision:compiled.artifact.revision,reviewer:'Synthetic browser fixture',sourceFit:'checked',pixels:'checked',instruction:'checked'}));
  assert.deepEqual(projection.media,[]);
  datasets[name]=rows;
  const json=JSON.stringify({projection}).replaceAll('<','\\u003c');
  await writeFile(join(proof,`${name}.html`),`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Synthetic bar categories</title><link rel="stylesheet" href="style.css"><style>body{margin:16px;font:16px system-ui}main{max-width:1160px;margin:auto}</style>
<main><button id="offer">Open aid</button> <button id="save">Save draft</button> <button id="close">Close aid</button><p id="status" role="status"></p><div id="slot"></div></main>
<script type="application/json" id="host-data">${json}</script><script src="store.cjs"></script><script src="runtime.js"></script><script src="reader.js"></script></html>`);
}

const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE??`${process.env.HOME}/projects/Absolute Learning/node_modules/playwright/index.mjs`).href);
const browser=await chromium.launch(), data={browser:browser.version(),views:{},stored:{},keyboard:{},requests:[],errors:[],failures:[]};
function check(key,f) { try { f(); } catch(e) { data.failures.push(`${key}: ${e.message}`); } }
const button=(page,name)=>page.getByRole('button',{name,exact:true});
const settle=page=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));
const open=async page=>{await button(page,'Open aid').press('Enter');await page.locator('[data-view=readings]').waitFor();await settle(page);};
const within=(a,b)=>a.left>=b.left-.5&&a.right<=b.right+.5&&a.top>=b.top-.5&&a.bottom<=b.bottom+.5;
const apart=(a,b)=>a.right<=b.left+.25||b.right<=a.left+.25||a.bottom<=b.top+.25||b.bottom<=a.top+.25;

async function measure(fig,key,name,stage) {
  const m=data.views[key]=await fig.evaluate(n=>{
    const rail=n.querySelector('.vax2-rail'), g=rail.querySelector('svg'), key=n.querySelector('.vax2-bar-key');
    const box=node=>node?.getBoundingClientRect().toJSON();
    function fragments(node) {
      const r=document.createRange();r.selectNodeContents(node);return [...r.getClientRects()].map(b=>b.toJSON());
    }
    const visible=node=>!!node?.checkVisibility()&&box(node).height>0;
    const attrs=(el,...keys)=>keys.map(k=>+el.getAttribute(k));
    const rb=box(rail), vp={left:rb.left+rail.clientLeft,right:rb.left+rail.clientLeft+rail.clientWidth,top:rb.top+rail.clientTop,bottom:rb.bottom};
    return {mode:g.dataset.categoryMode??'legacy',viewport:innerWidth,docWidth:document.documentElement.scrollWidth,svg:box(g),figure:box(n),rail:vp,
      railX:rail.scrollLeft,railMax:rail.scrollWidth-rail.clientWidth,
      axes:n.querySelector('.vax2-chart-axes').textContent,note:n.querySelector('.vax2-chart-note')?.textContent,
      key:key?{visible:visible(key),box:box(key),insideDisclosure:!!key.closest('details'),text:key.innerText}:null,
      marks:[...g.querySelectorAll('[data-sample]')].map(mark=>{
        const label=mark.querySelector('text'), badge=mark.querySelector('.vax2-bar-badge');
        const shape=mark.firstElementChild,rect=shape.tagName==='rect';
        return {ordinal:mark.dataset.bar,entity:mark.dataset.entity,text:label.textContent,badge:!!badge,visible:visible(label),box:box(badge??label),textBox:box(label),
          center:label.getAttribute('x'),px:parseFloat(getComputedStyle(label).fontSize)*g.getScreenCTM().a,
          geometry:rect?attrs(shape,'x','y','width','height'):attrs(shape,'x1','x2','y1','y2'),rect,focused:mark.hasAttribute('data-focused')};
      }),
      entries:[...n.querySelectorAll('.vax2-bar-key li')].map(li=>{
        const label=li.querySelector('bdi'), badge=li.querySelector('.vax2-bar-badge'), value=li.querySelector('.vax2-bar-value');
        return {ordinal:li.dataset.bar,entity:li.dataset.entity,text:label.textContent,value:value.querySelector('.vax2-bar-amount').textContent,token:badge.textContent,
          isolate: getComputedStyle(label).unicodeBidi,dir:label.getAttribute('dir'),visible:visible(li)&&visible(badge)&&visible(value),
          box:box(li),nameBox:box(label),fragments:fragments(label),badge:box(badge),valueBox:box(value),focused:li.hasAttribute('data-focused')};
      }),open:n.querySelector('details').open};
  });
  const names=fixtures[name], rows=datasets[name], last=rows.at(-1).entity;
  const expectedFocus=rows.map(r=>stage==='focus'&&r.entity===last);
  const ids=rows.map((_,i)=>String(i+1)), values=rows.map(r=>`${r.y} °C`);
  check(`${key}: distinct identifiers (never substitute a number into the names channel)`,()=>{
    const shown=m.marks.map(b=>b.text);
    assert.equal(new Set(shown).size,rows.length,`ambiguous visible identifiers ${JSON.stringify(shown)}; ${m.note}`);
    assert(['names','key'].includes(m.mode),`missing chart-wide mode; ${JSON.stringify(shown)}; ${m.note}`);
    assert.deepEqual(m.marks.map(b=>b.badge),rows.map(()=>m.mode==='key'));
    assert.deepEqual(shown,m.mode==='key'?ids:names);
  });
  check(`${key}: one visible, exact, isolated category/value entry per bar, without the table`,()=>{
    assert(m.key?.visible&&!m.key.insideDisclosure&&!m.open,`missing immediately visible key; old note: ${m.note}`);
    assert(m.key.box.top>=m.rail.bottom-.5 && m.key.box.top-m.rail.bottom<=24);
    assert.deepEqual(m.marks.map(b=>[b.ordinal,b.entity]),rows.map((r,i)=>[ids[i],r.entity]));
    assert.deepEqual(m.entries.map(e=>[e.ordinal,e.token,e.entity,e.text,e.value]),rows.map((r,i)=>[ids[i],ids[i],r.entity,names[i],values[i]]));
    assert(m.entries.every(e=>e.visible&&e.dir==='auto'&&e.isolate==='isolate'));
    assert.deepEqual(m.entries.map(e=>e.focused),expectedFocus);
  });
  check(`${key}: rendered bounds, no clipping/overlap or document overflow`,()=>{
    assert.equal(m.docWidth,m.viewport);
    m.marks.forEach((b,i)=>{
      assert(b.visible&&b.px>=11.9&&within(b.box,m.svg)&&within(b.textBox,b.box)&&b.box.top>=m.svg.top+207,`identifier ${i+1} outside readable chart bounds`);
      if (!m.railMax) assert(within(b.box,m.rail),`identifier ${i+1} clipped by a non-scrollable rail`);
      assert(Math.abs((b.box.left+b.box.right)/2-(m.svg.left+Number(b.center)))<.75,`identifier ${i+1} not centred`);
      m.marks.slice(i+1).forEach(c=>assert(apart(b.box,c.box),`identifiers ${b.text} and ${c.text} overlap`));
    });
    m.entries.forEach((e,i)=>{
      assert(within(e.box,m.key.box)&&within(e.badge,e.box)&&within(e.valueBox,e.box)&&within(e.nameBox,e.box));
      assert(e.badge.right<=e.nameBox.left && apart(e.nameBox,e.valueBox));
      assert(e.fragments.every(b=>within(b,e.nameBox)&&apart(b,e.badge)&&apart(b,e.valueBox)),`name ${i+1} wraps into another cell`);
      if(i) assert(m.entries[i-1].box.bottom<=e.box.top);
    });
  });
  check(`${key}: bars maintain zero baseline, supplied heights, order, focus and units`,()=>{
    assert.equal(m.axes,'Horizontal: Category · Vertical: Temperature (°C)');
    assert.deepEqual(m.marks.map(b=>b.focused),expectedFocus);
    const min=Math.min(0,...rows.map(r=>r.y)), max=Math.max(0,...rows.map(r=>r.y));
    const y=v=>206-190*(v-min)/(max===min?1:max-min);
    m.marks.forEach((b,i)=>{
      const [a,c,w,h]=b.geometry, v=rows[i].y, near=(x,z)=>Math.abs(x-z)<.001;
      assert(i===0||+b.center>+m.marks[i-1].center);
      assert(near(b.rect?a+w/2:(a+c)/2,+b.center));
      if (v) assert(b.rect&&near(c,Math.min(y(v),y(0)))&&near(h,Math.abs(y(v)-y(0))));
      else assert(!b.rect&&near(w,y(0))&&near(h,y(0)));
    });
  });
  return m;
}
const identity=m=>[m.mode,m.marks.map(b=>[b.text,b.geometry,b.ordinal]),m.entries.map(e=>[e.ordinal,e.text,e.value])];
const pairs=m=>m.entries.map(e=>[e.ordinal,e.entity,e.text,e.value]);

try {
  for (const [name,names] of Object.entries(fixtures)) {
    const page=await browser.newPage({viewport:{width:320,height:850},offline:true,reducedMotion:'reduce'});
    page.on('pageerror',e=>data.errors.push(String(e)));
    page.on('request',r=>{if(!r.url().startsWith('file:')) data.requests.push(r.url());});
    await page.goto(pathToFileURL(join(proof,`${name}.html`)).href);await open(page);
    const fig=page.locator('[data-view=readings]'), select=page.getByLabel('Focus of the view'), rail=fig.getByRole('region',{name:'Data chart'});
    const summary=fig.getByText('Read the exact values',{exact:true});
    let first;
    for (const width of [320,390,1280]) {
      const key=`${name}-${width}`;
      await page.setViewportSize({width,height:850});await settle(page);
      const overview=await measure(fig,`${key}-overview`,name,'overview');
      if (!first) first=overview;
      check(`${key}: pairings unchanged after resize`,()=>assert.deepEqual(pairs(overview),pairs(first)));
      check(`${key}: a fitting direct name or a justified chart-wide key`,()=>{
        if (['lookalikes','nbsp','zwsp','nfd','case','dense','collision'].includes(name)) assert.equal(overview.mode,'key');
        if (name==='distinct'||width===1280&&['ordinary','bidi','tokens'].includes(name)) assert.equal(overview.mode,'names');
      });
      await select.press('ArrowDown');await settle(page);
      const focused=await measure(fig,`${key}-focus`,name,'focus');
      check(`${key}: native focus changes neither category identity nor geometry`,()=>{
        assert.equal(focused.marks.at(-1).focused,true);assert.deepEqual(identity(focused),identity(overview));
      });
      if (['collision','distinct','bidi'].includes(name)) {
        await page.keyboard.press('Tab');
        const onRail=await rail.evaluate(n=>n===document.activeElement);
        await page.keyboard.press('Tab');
        const onKey=await page.evaluate(()=>document.activeElement.classList.contains('vax2-bar-key'));
        const snapshot=await fig.ariaSnapshot();
        data.keyboard[key]={onRail,onKey,snapshot};
        check(`${key}: keyboard reaches visible key and AX list reads bar number, original name and value`,()=>{
          assert(onRail&&onKey);assert(!snapshot.includes('exact supplied values'));
          const items=snapshot.split('\n').filter(line=>line.includes('- listitem:'));
          assert.equal(items.length,names.length);
          items.forEach((line,i)=>assert(line.includes(`Bar ${i+1}: ${names[i]} Value: ${datasets[name][i].y} °C`),line));
        });
      }
      if (name==='collision') {
        await page.getByRole('textbox',{name:'What did you compare?'}).fill(`Compared the fictional readings at ${width}px.`);
        await button(page,'Save draft').press('Enter');await page.getByText('Saved and read back the draft.').waitFor();
        const stored=await page.evaluate(()=>window.frameworkFixture.stored());
        await button(page,'Close aid').press('Enter');await open(page);
        const reopened=await page.evaluate(()=>window.frameworkFixture.snapshot());
        data.stored[key]={stored,reopened};
        const restored=await measure(fig,`${key}-reopened`,name,'focus');
        check(`${key}: saved draft reopens with the same bar identities, focus and geometry`,()=>{
          assert.equal(stored.token,String([320,390,1280].indexOf(width)+1));assert.equal(stored.value.stage,'focus');
          assert.equal(stored.value.reflection,`Compared the fictional readings at ${width}px.`);assert.deepEqual(reopened,stored.value);
          assert.deepEqual(identity(restored),identity(focused));
        });
      }
      if (name==='dense'&&focused.railMax>0) {
        check(`${key}: focus reveals and fits the last bar identifier`,()=>assert(within(focused.marks.at(-1).box,focused.rail)));
        await fig.screenshot({path:join(proof,`${key}-keyboard-right.png`)});
        await rail.focus();await page.waitForFunction(()=>document.activeElement.classList.contains('vax2-rail'));
        for (let i=0;i<10;i++) await rail.press('ArrowLeft',{delay:25});
        await page.waitForFunction(()=>document.querySelector('.vax2-rail').scrollLeft<=1,undefined,{timeout:5000});
        const left=await measure(fig,`${key}-keyboard-left`,name,'focus');
        check(`${key}: native keyboard reaches the first identifier`,()=>assert(within(left.marks[0].box,left.rail)));
      }
      if (['collision','bidi','lookalikes','dense','ordinary'].includes(name)) await fig.screenshot({path:join(proof,`${key}.png`)});
      await summary.press('Enter');
      const table=await fig.getByRole('table').evaluate(t=>({heads:[...t.tHead.rows[0].cells].map(c=>c.textContent),rows:[...t.tBodies[0].rows].map(r=>({
        entity:r.dataset.entity,cells:[...r.cells].map(c=>c.querySelector('bdi')?.textContent??c.textContent),rowHeader:r.querySelector('th').textContent})),
        docWidth:document.documentElement.scrollWidth,viewport:innerWidth,
        bounds:[...t.querySelectorAll('tbody th bdi')].map(label=>{
          const r=document.createRange(); r.selectNodeContents(label);
          return {cell:label.parentElement.getBoundingClientRect().toJSON(),text:[...r.getClientRects()].map(b=>b.toJSON())};
        })}));
      data.views[`${key}-focus`].table=table;
      check(`${key}: table has separate ordinal column and exact source row headers, values and unit`,()=>{
        assert.deepEqual(table.heads,['Bar','Category','Temperature (°C)']);
        assert.deepEqual(table.rows,datasets[name].map((r,i)=>({entity:r.entity,cells:[String(i+1),names[i],String(r.y)],rowHeader:names[i]})));
        assert.equal(table.docWidth,table.viewport);
        assert(table.bounds.every(b=>b.text.every(t=>within(t,b.cell))),`table clips a label`);
      });
      if (['collision-320','bidi-390'].includes(key)) await fig.screenshot({path:join(proof,`${key}-table.png`)});
      await summary.press('Enter');await select.press('ArrowUp');await settle(page);
    }
    await page.setViewportSize({width:320,height:850});await settle(page);
    const back=await measure(fig,`${name}-320-return`,name,'overview');
    check(`${name}: responsive round trip restores same identities and geometry`,()=>assert.deepEqual(identity(back),identity(first)));
    await page.close();
  }
  check('no browser/network errors',()=>assert.deepEqual([data.errors,data.requests],[[],[]]));
} finally {
  await browser.close();
  await writeFile(join(proof,'readback.json'),JSON.stringify(data,null,2));
}
if(data.failures.length){console.error(data.failures.join('\n'));process.exitCode=1;}
else console.log(`Framework bar categories PASS: complete identity mapping, exact values, bounds, keyboard, stages and save/reopen at 320/390/1280. ${proof}`);
