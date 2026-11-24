import assert from 'node:assert/strict';
import { mkdir,readFile,writeFile } from 'node:fs/promises';
import { resolve,join } from 'node:path';
import { pathToFileURL } from 'node:url';

const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE ?? `${process.env.HOME}/projects/Absolute Learning/node_modules/playwright/index.mjs`).href);
const proof=resolve(process.argv[2] ?? '.visualaid-build/proof/framework'), site=resolve('.visualaid-build/host/site/framework');
await mkdir(proof,{recursive:true});
const browser=await chromium.launch({headless:true});
const data={journey:{},photos:{},issues:[],requests:[],axe:[]};
try {
  const page=await browser.newPage({viewport:{width:1280,height:1080},offline:true});
  page.on('pageerror',e=>data.issues.push(String(e)));
  page.on('request',r=>{if (!/^(file|data):/.test(r.url())) data.requests.push(r.url());});
  const root=page.locator('.vax2'), shot=(name,locator)=>locator ? locator.screenshot({path:join(proof,`${name}.png`)}) : page.screenshot({path:join(proof,`${name}.png`),fullPage:true});
  const go=name=>page.goto(pathToFileURL(join(site,`${name}.html`)).href);
  const open=()=>page.getByRole('button',{name:'Open aid',exact:true}).press('Enter');
  const button=(n)=>page.getByRole('button',{name:n,exact:true});
  const status=page.getByRole('status').first();
  const f=(method)=>page.evaluate(name=>window.frameworkFixture[name](),method);
  const small=(width=390)=>page.setViewportSize({width,height:850});
  const wide=()=>page.setViewportSize({width:1280,height:1080});
  const noPageOverflow=()=>page.evaluate(()=>document.documentElement.scrollWidth===innerWidth);
  async function audit(label) {
    if (!process.env.AXE_SCRIPT) return;
    await page.addScriptTag({path:process.env.AXE_SCRIPT});
    const found=await page.evaluate(async()=>{
      const r=await window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
      return {passed:r.passes.length,incomplete:r.incomplete.map(x=>x.id),violations:r.violations.map(({id,nodes})=>({id,targets:nodes.map(n=>n.target)}))};
    });
    data.axe.push({label,...found});
    assert.deepEqual(found.violations,[],label);
  }

  await go('exchanger'); assert.equal(await root.count(),0); await open(); await root.waitFor();
  const select=root.getByLabel('Focus of the view');
  assert.equal(await select.inputValue(),'overview');
  const cut=root.locator('[data-view=cutaway]'), bars=root.locator('[data-view=temperatures]');
  assert.equal(await cut.locator('svg [data-object]').count(),13);
  assert.equal(await cut.locator('svg [data-relation]').count(),5);
  const roleStyle=async r=>cut.locator(`[data-relation=${r}] polyline`).evaluate(n=>{const s=getComputedStyle(n);return {stroke:s.stroke,dash:s.strokeDasharray,width:s.strokeWidth};});
  const native=[await roleStyle('warm-enter'),await roleStyle('cool-enter'),await roleStyle('energy')];
  assert.equal(new Set(native.map(s=>s.stroke)).size,3); assert.equal(new Set(native.map(s=>s.dash)).size,3);
  const labels=await cut.locator('svg text:visible').allTextContents();
  assert.deepEqual(labels,['Housing','Warm duct','Dividing wall','Cool duct','Warm inlet','Warm outlet','Cool inlet','Cool outlet','Heat: warm → cool']);
  await select.focus(); await select.press('ArrowDown'); assert.equal(await select.inputValue(),'warm-pass');
  assert.equal(await cut.locator('svg [data-relation=warm-enter][data-focused]').count(),1);
  assert.equal(await bars.locator('svg [data-entity=hot-in][data-focused]').count(),1);
  assert.equal(await bars.locator('svg [data-entity=cold-in]').count(),1);
  await select.evaluate(n=>n.dispatchEvent(new Event('change',{bubbles:true})));
  assert.equal((await f('events')).filter(x=>x.kind==='stage').length,1,'duplicate keyboard/DOM control no-op');
  await shot('01-exchanger-desktop');
  await small(); assert(await noPageOverflow());
  const rail=cut.getByRole('region'); await rail.focus(); await rail.press('ArrowRight');
  await page.waitForFunction(()=>document.querySelector('[data-view=cutaway] .vax2-rail').scrollLeft>0);
  await cut.getByText('Read the parts and relationships',{exact:true}).press('Enter');
  const words=await cut.ariaSnapshot();
  assert.match(words,/Warm duct inside Housing/);assert.match(words,/thermal exchange through the wall, not a pipe/);
  assert.equal(await cut.locator('li[data-relation]').count(),10);
  const narrowInspection=await f('inspect');
  // The narrow regression proof separately matches each directional cue to clipped marks.
  if (narrowInspection.scrollViews[0].contentWidth>narrowInspection.scrollViews[0].width) {
    assert(await cut.getByText(/Scroll the drawing sideways/).isVisible());
  }
  await shot('02-exchanger-narrow');
  await audit('Exchanger, narrow with text equivalent');
  await bars.getByText('Read the exact values',{exact:true}).press('Enter');
  assert.match(await bars.ariaSnapshot(),/Warm outlet.*48/);
  data.journey.layout={labels,diagramStyles:native,visibleRelationships:await cut.locator('li[data-relation]').allTextContents(),narrowInspection};
  const hint=root.getByText('A hint',{exact:true});await hint.press('Enter');
  await page.waitForFunction(()=>window.frameworkFixture.snapshot().opened.includes('hint'));
  await root.getByRole('textbox').fill('The wall transfers heat but keeps the two fluids apart.');
  await root.getByRole('button',{name:'Request follow-up'}).press('Enter');
  assert.doesNotMatch(JSON.stringify(await f('events')),/keeps the two fluids|reflection|learner/);
  await button('Save draft').press('Enter'); await status.getByText(/Saved and read back/).waitFor();
  const first=await f('stored'); assert.equal(first.value.stage,'warm-pass'); assert.deepEqual(first.value.opened,['hint']);
  assert.equal(first.value.reflection,'The wall transfers heat but keeps the two fluids apart.');
  await page.evaluate(()=>{window.fixtureWriteFailure=true;});
  await root.getByRole('textbox').fill('Unsaved text after a write failure');
  await button('Save draft').press('Enter'); await status.getByText(/host write failed/).waitFor();
  assert.deepEqual(await f('stored'),first); assert.equal((await f('snapshot')).reflection,'Unsaved text after a write failure');
  data.journey.failure={status:await status.textContent(),stored:await f('stored'),inMemory:await f('snapshot')};
  await button('Close aid').press('Enter'); assert.equal(await root.count(),0); await open(); await status.getByText(/Opened the saved draft/).waitFor();
  assert.deepEqual(await f('snapshot'),first.value); assert.equal(await root.getByRole('textbox').inputValue(),first.value.reflection);
  const beforeRevision=await f('inspect');
  await button('Open revised edition').press('Enter'); await status.getByText(/Draft preserved/).waitFor();
  const afterRevision=await f('inspect');
  assert.equal(afterRevision.stateKey,beforeRevision.stateKey); assert.notEqual(afterRevision.revision,beforeRevision.revision);
  assert.deepEqual(await f('snapshot'),first.value);
  const revised=[await roleStyle('warm-enter'),await roleStyle('cool-enter'),await roleStyle('energy')];
  assert.notDeepEqual(revised.map(s=>s.stroke),native.map(s=>s.stroke)); assert.deepEqual(revised.map(s=>s.dash),native.map(s=>s.dash));
  data.journey.restore={first,beforeRevision,afterRevision,afterState:await f('snapshot'),revisedStyles:revised,events:await f('events')};
  await shot('03-revised-with-saved-reasoning');
  await page.evaluate(()=>{
    const k=window.frameworkFixture.storageKey(), old=JSON.parse(localStorage.getItem(k));
    localStorage.setItem(k,JSON.stringify({token:'other-writer',value:{...old.value,stage:'cool-pass'}}));
    window.fixtureWriteFailure=false;
  });
  await button('Save draft').press('Enter'); await status.getByText(/stored version changed/).waitFor();
  const newer=await f('stored');assert.equal(newer.value.stage,'cool-pass');
  await button('Close aid').press('Enter');
  await page.evaluate(()=>{
    const k=window.frameworkFixture.storageKey(), old=JSON.parse(localStorage.getItem(k));
    localStorage.setItem(k,JSON.stringify({token:'invalid-record',value:{...old.value,stage:'nonexistent'}}));
  });
  await open(); await status.getByText(/does not match the approved task/).waitFor();
  assert.equal(await root.count(),0);const invalid=await f('stored');assert.equal(invalid.value.stage,'nonexistent');
  data.journey.conflict={newer,invalid,restoreMessage:await status.textContent()};

  await wide();await go('workflow');await open();await root.getByLabel('Focus of the view').press('ArrowDown');
  assert.equal(await root.locator('[data-relation=correction][data-focused]').count(),2); // mark and text
  await shot('04-process-desktop');
  await small(320);assert(await noPageOverflow());
  await root.getByText('Read the parts and relationships',{exact:true}).press('Enter');
  assert.match(await root.ariaSnapshot(),/Review to Layout.*Requested changes return/s);
  await shot('05-process-320');
  await audit('Cyclic process at 320px');
  await go('trend');await open();
  await root.getByText('Read the exact values',{exact:true}).press('Enter');
  assert.match(await root.ariaSnapshot(),/row "0 -2"/);
  data.journey.trend=await root.locator('svg polyline').getAttribute('points');
  const [a,b,c,d]=data.journey.trend.split(' ').map(pair=>Number(pair.split(',')[0]));
  assert(Math.abs((d-c)/(b-a)-6)<1e-8);
  await shot('06-trend-320');
  await wide();await shot('07-trend-desktop');

  const digits=s=>s.split(/[ ,]+/).map(Number);
  for(const [file,index] of [['photo-plain',8],['photo-annotated',10],['photo-turned',12]]) {
    await wide();await go(file);await open();await page.waitForFunction(()=>document.querySelector('[data-decoding]')?.dataset.decoding==='loaded');
    const info=await page.locator('.vax2-photo').evaluate(g=>({box:g.getAttribute('viewBox'),raster:g.querySelector('image').getAttribute('transform'),pins:[...g.querySelectorAll('.vax2-pin')].map(m=>{
      const line=m.querySelector('line'),pt=g.createSVGPoint();const xy=['x1','y1'].map(k=>Number(line.getAttribute(k)));[pt.x,pt.y]=xy;const pixel=pt.matrixTransform(g.getScreenCTM());return {id:m.dataset.entity,xy,screen:[pixel.x,pixel.y]};
    }),width:g.clientWidth}));
    assert.equal(info.pins.length,file==='photo-plain'?0:2);
    if(file==='photo-annotated') {
      assert(info.pins[0].xy.every((n,i)=>Math.abs(n-[1459.2,1248][i])<1e-8));assert.match(await root.ariaSnapshot(),/Lunar horizon/);
    }
    if(file==='photo-turned') {
      assert.deepEqual(digits(info.raster.replace(/^matrix\(|\)$/g,'' )).map(n=>Math.round(n)||0),[0,1,-1,0,2280,-552]);
      assert(info.pins.every((p,i)=>Math.abs(p.xy[0]-(.95-[.520,.784][i])*2400)<1e-8&&Math.abs(p.xy[1]-([.608,.42][i]-.23)*2400)<1e-8));
    }
    assert.match(await root.ariaSnapshot(),/Bill Anders \/ NASA/);
    await shot(`${String(index).padStart(2,'0')}-${file}-desktop`);
    await small();assert(await noPageOverflow());await shot(`${String(index+1).padStart(2,'0')}-${file}-narrow`);
    data.photos[file]={...info,narrowWidth:await page.locator('.vax2-photo').evaluate(g=>g.clientWidth)};
    if (file==='photo-annotated') await audit('Annotated photograph, narrow');
  }
  await wide();await go('words');await open();assert.equal(await root.locator('svg').count(),0);assert.match(await root.ariaSnapshot(),/interval in the rate’s denominator/);await shot('14-words-desktop');
  await small();await shot('15-words-narrow');
  await go('no-fit'); assert.equal(await root.count(),0); await shot('16-no-fit-narrow');
  await go('photo-withheld'); assert.equal(await page.locator('svg,img').count(),0);assert.match(await page.locator('article').innerText(),/adaptation permission is unknown/);await shot('17-withheld-narrow');
  await go('illustration');await open();await page.waitForFunction(()=>document.querySelector('[data-decoding]')?.dataset.decoding==='loaded');
  assert.match(await root.ariaSnapshot(),/Simulated adapter output · fictional, not documentary/);await shot('18-simulated-illustration');
  await go('caller-input');await open();
  assert.match(await root.ariaSnapshot(),/Author preview · not approved/);
  assert.equal(await button('Save draft').isDisabled(),true);
  assert.equal(await root.getByRole('button',{name:'Request follow-up'}).count(),0);
  await shot('19-fresh-wire-preview');
  data.journey.archived=JSON.parse(await readFile(join(site,'exchanger.saved-artifact.json'),'utf8'));
  assert.equal(data.journey.archived.value.revision,afterRevision.revision);
  data.journey.repair=JSON.parse(await readFile(join(site,'exchanger.api.json'),'utf8')).repair;
  assert.equal(data.journey.repair.diagnostics[0].path,'/views/0/relations/0/from/anchor');
  assert.deepEqual(data.issues,[]);assert.deepEqual(data.requests,[]);
  console.log(`Framework browser PASS: keyboard, 1280/390/320, linked routes/table, three photo modes, simulated/no-fit, revision, saved readback and write failure; axe states: ${data.axe.length}. ${proof}`);
} finally {
  await writeFile(join(proof,'browser-readback.json'),JSON.stringify(data,null,2));
  await browser.close();
}
