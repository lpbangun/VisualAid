import assert from 'node:assert/strict';
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

process.env.VAX2_SCENE_BROWSER='1';
const {api,fixture,review}=await import('../tests/scene-identity.test.mjs');
const out=resolve(process.argv[2]);
await mkdir(out,{recursive:true});
for(const [key,name] of [['runtime','runtime.js'],['style','style.css'],['store','store.cjs']]) await copyFile(fileURLToPath(api.assets[key]),join(out,name));
await copyFile(new URL('../framework-consumer/reader.js',import.meta.url),join(out,'reader.js'));
const {chromium}=await import(pathToFileURL(process.env.PLAYWRIGHT_MODULE??`${process.env.HOME}/projects/Absolute Learning/node_modules/playwright/index.mjs`));
const browser=await chromium.launch({executablePath:process.env.VAX2_CHROMIUM,args:['--host-resolver-rules=MAP * ~NOTFOUND']});
const report={asset:fileURLToPath(api.assets.runtime),cases:{},errors:[],failed:[]};
const check=(key,fn)=>{try{fn();}catch(e){report.failed.push(`${key}: ${e.message}`);}};
const settle=p=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r)))));
async function open(key,options,{width=390,dir='ltr',css='',badCanvas=false,blankCanvas=false,release=false,legacy=false,throttle}={}) {
  const {brief,draft}=fixture({...options,dir}),h=api.createExplainerHost(brief), t=performance.now(), c=h.compile(draft);
  const compileMs=+(performance.now()-t).toFixed(1);
  if (!c.artifact) {report.cases[key]={outcome:c.outcome,diagnostics:c.diagnostics};return {c};}
  const saved=legacy?JSON.parse(await readFile(new URL('../tests/scene-identity-legacy-d018312.json',import.meta.url),'utf8')):h.archive(h.approve(c,review(c.artifact.revision)));
  const fresh=api.createExplainerHost(brief), r=fresh.reopen(saved);
  assert(r.ok);assert.deepEqual(fresh.archive(r.release),saved);
  const projection=release?fresh.render(r.release):fresh.authorPreview(r.release);
  assert.deepEqual(projection.media,[]);
  const data=JSON.stringify({projection}).replaceAll('<','\\u003c');
  await writeFile(join(out,`${key}.html`),`<!doctype html><html lang="${dir==='rtl'?'ar':'en'}" dir="${dir}"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="style.css"><style>body{margin:12px;font:16px system-ui}main{max-width:1240px;margin:auto}\n${css}</style><main><button id="offer">Open aid</button><button id="save">Save draft</button><button id="close">Close aid</button><p role="status" id="status"></p><div id="slot"></div></main><script type="application/json" id="host-data">${data}</script><script src="runtime.js"></script><script src="store.cjs"></script><script src="reader.js"></script></html>`);
  const p=await browser.newPage({viewport:{width,height:900},offline:true,reducedMotion:'reduce'});
  await p.route('**/*',route=>route.request().url().startsWith('file:')?route.continue():route.abort());
  p.on('pageerror',e=>report.errors.push(`${key}: ${e.name}`));
  if(throttle) { const session=await p.context().newCDPSession(p); await session.send('Emulation.setCPUThrottlingRate',{rate:throttle}); }
  if(badCanvas||blankCanvas) await p.addInitScript(blank=>{
    if (blank) {
      const {getImageData}=CanvasRenderingContext2D.prototype;
      CanvasRenderingContext2D.prototype.getImageData=function(...args){const data=getImageData.call(this,...args);data.data.fill(0);return data;};
    } else HTMLCanvasElement.prototype.getContext=()=>null;
  },blankCanvas);
  await p.goto(pathToFileURL(join(out,`${key}.html`)).href);await p.evaluate(()=>document.fonts.ready);
  const start=performance.now();
  await p.getByRole('button',{name:'Open aid'}).click();await settle(p);
  const elapsedMs=Math.round(performance.now()-start);
  return {p,c,elapsedMs,compileMs,r,projection};
}
async function observe(p) {
  return p.locator('figure').evaluate(fig=>{
    const shown=n=>n?.checkVisibility({visibilityProperty:true,opacityProperty:true}), all=(s,n=fig)=>[...n.querySelectorAll(s)],
      svg=fig.querySelector('svg'), alternative=fig.querySelector('.vax2-scene-alternative'), missing=fig.querySelector('.vax2-scene-unresolved'), note=fig.querySelector('.vax2-scene-review'), rail=fig.querySelector('.vax2-rail');
    const names=all('text[data-label-object]',svg).filter(shown), badges=all('.vax2-scene-badge',svg).filter(shown), keys=all('.vax2-scene-key li').filter(shown);
    const inScope=(n,s)=>all(s,n).filter(shown);
    return {names:names.map(n=>n.dataset.labelObject),badges:badges.map(n=>[n.dataset.labelObject,n.textContent]),
      keys:keys.map(n=>[n.dataset.labelObject,n.querySelector('[data-key]').textContent]),
      keyDescriptions:keys.every(n=>n.querySelector('[data-description]').textContent===(n.dataset.entity==='a'?'The land station.':'The water station.')),
      focusedRows:all('.vax2-scene-key li[data-focused],.vax2-scene-alternative li[data-focused],.vax2-scene-relations li[data-focused]').filter(shown).map(n=>n.dataset.labelObject??n.dataset.object??n.dataset.relation),
      badgeTextInFrame:badges.every(n=>{const a=n.querySelector('text').getBoundingClientRect(), b=n.querySelector('rect').getBoundingClientRect();return a.left>b.left&&a.right<b.right&&a.top>b.top&&a.bottom<b.bottom;}),
      parts:all('[data-object]',svg).map(n=>[n.dataset.object,n.dataset.entity??null]),relations:all('li[data-relation]').filter(shown).map(n=>({id:n.dataset.relation,claim:/route leads/.test(n.innerText),instance1:n.innerText.includes('instance 1 of '),instance2:n.innerText.includes('instance 2 of '),key1:n.innerText.includes('K1'),key2:n.innerText.includes('K2'),unresolved:/not locat|unresolved/i.test(n.innerText)})),
      routes:all('svg g[data-relation]').map(n=>[n.dataset.relation,n.querySelector('polyline').getAttribute('points')]),
      textRows:shown(alternative)?inScope(alternative,'li[data-entity]').map(n=>n.dataset.object??n.dataset.entity):[],
      missing:!!shown(missing), disclosure:!!shown(missing)&&/not locat|cannot locat|does not locate/i.test(missing.innerText),
      repair:!!shown(note)&&/labelAt|distinct|browser|font/i.test(note.innerText),overflow:document.documentElement.scrollWidth>innerWidth,
      focused:all('svg [data-object][data-focused]').map(n=>n.dataset.object),railFocused:rail===document.activeElement,active:document.activeElement?.tagName,scroll:rail.scrollLeft,
      inspect:window.frameworkFixture.inspect().labels[0]};
  });
}
async function run(key,opts,setup,assertions,{shot=false,keep=false}={}) {
  const {p,c,compileMs,elapsedMs,r,projection}=await open(key,opts,setup);
  if(!p){check(key,()=>assert.equal(c.outcome,'visual'));return;}
  const m=await observe(p);
  report.cases[key]={...m,compileMs,elapsedMs,diagnostics:r.diagnostics,revision:r.release.revision,stateKey:r.release.stateKey};
  check(key,()=>{assert(!m.overflow);assert.deepEqual(m.routes,projection.spec.views[0].relations.map(r=>[r.id,r.points.map(p=>p.join(',')).join(' ')]));assertions(m);});
  if(shot) await p.locator('figure').screenshot({path:join(out,`${key}.png`)});
  if(keep)return p;
  await p.close();
}
try {
  for(const width of [320,390,1440]) for(const dir of ['ltr','rtl']) {
    const settings={width,dir},suffix=`${width}-${dir}`;
    await run(`unique-${suffix}`,{single:true},settings,m=>{
      assert.equal(m.inspect.mode,'direct');assert.deepEqual(m.names,['a-one','b-one']);assert.equal(m.missing,false);assert.deepEqual(m.inspect.findings,[]);
    });
    await run(`duplicates-${suffix}`,{single:true,duplicate:true},settings,m=>{
      assert.equal(m.inspect.mode,'keyed');assert.deepEqual(m.badges,[['a-one','K1'],['b-one','K2']]);assert.deepEqual(m.keys,m.badges);assert(m.keyDescriptions&&m.badgeTextInFrame);assert.equal(m.names.length,0);
    },{shot:width===390});
    for(const swap of [false,true]) await run(`repeated-${suffix}-${swap?'swapped':'original'}`,{swap},settings,m=>{
      assert.equal(m.inspect.mode,'keyed');assert.deepEqual(m.keys,[['a-one','K1'],['a-two','K2']]);
      assert.deepEqual(m.relations.map(r=>[r.id,r.instance1,r.instance2,r.key1,r.key2,r.claim]),[['outbound',swap,!swap,swap,!swap,true],['return',!swap,swap,!swap,swap,true]]);
      assert.deepEqual(m.inspect.identity.relationships.map(r=>[r.id,r.from.object,r.to.object]),[['outbound',swap?'a-one':'a-two','b-one'],['return','b-one',swap?'a-two':'a-one']]);
    },{shot:width===390&&!swap});
    await run(`missing-${suffix}`,{missing:true},settings,m=>{
      assert(m.missing&&m.disclosure&&m.repair);assert.deepEqual(m.inspect.identity.unlabelled,['a-two']);assert.equal(m.relations.find(r=>r.id==='outbound')?.unresolved,true);
      assert.equal(m.inspect.identity.relationships[0].from.status,'unlabelled');assert(!m.names.includes('a-two')&&!m.keys.some(([id])=>id==='a-two'));assert(m.parts.some(([id,e])=>id==='decoration'&&e===null));
    },{shot:width===390});
  }
  await run('only-instance-unlabelled',{single:true,missing:true},{},m=>{assert(m.missing&&m.disclosure&&m.repair);assert.deepEqual(m.names,['b-one']);});
  await run('painted-homograph',{single:true,names:['STATION','ЅTATION']},{css:'.vax2{--sans:Arial, sans-serif}'},m=>{
    assert.equal(m.inspect.mode,'keyed');assert(m.inspect.findings.some(f=>f.kind==='name/paint-collision'));assert.equal(m.keys.length,2);
  },{shot:true});
  await run('painted-size-override',{single:true,names:['Upper receiving depot','Lower receiving depot']},{css:'text[data-label-object]{font-size:90px!important}'},m=>{
    assert.notEqual(m.inspect.mode,'direct');assert.equal(m.names.length,0);
  });
  await run('blank-name',{single:true,names:['\u200b','Harbor']},{},m=>{assert(m.inspect.findings.some(f=>f.kind==='name/blank'));assert.notEqual(m.inspect.mode,'direct');});
  for(const blankCanvas of [false,true]) await run(`canvas-${blankCanvas?'inaccurate':'unavailable'}`,{},{badCanvas:!blankCanvas,blankCanvas},m=>{
    assert.equal(m.inspect.mode,'text');assert.equal(m.inspect.measured,false);assert(m.inspect.findings.some(f=>f.kind==='name/verification-unavailable'));
    assert.deepEqual(m.textRows,['a-one','a-two','b-one']);assert(m.repair);assert.deepEqual(m.relations.map(r=>[r.id,r.instance1,r.instance2,r.claim]),[['outbound',false,true,true],['return',true,false,true]]);
  },{shot:!blankCanvas});
  await run('legacy-ambiguous',{missing:true,duplicate:true},{legacy:true},m=>{assert(m.repair&&m.disclosure);assert.deepEqual(m.inspect.identity.unlabelled,['a-two']);});
  for(const [width,throttle] of [[390,4],[1440,0]]) await run(`bound-100-${width}`,{many:100},{width,throttle},m=>{
    assert.equal(m.parts.length,100);assert.equal(m.keys.at(-1)[1],'K100');assert.equal(m.badges.at(-1)[1],'K100');assert.equal(m.keys.length,99);assert(m.badgeTextInFrame);
  },{shot:width===1440});
  const p=await run('keyboard-save',{},{release:true},m=>assert.equal(m.inspect.mode,'keyed'),{keep:true});
  const select=p.getByLabel('Focus of the view'),rail=p.getByRole('region',{name:'Spatial or process view'});
  await select.focus();await select.press('ArrowDown');await settle(p);
  const selected=await observe(p);check('stage focus',()=>{assert.deepEqual(selected.focused,['a-one','a-two']);assert.deepEqual(selected.focusedRows,['a-one','a-two','outbound']);assert.equal(selected.active,'SELECT');});
  await rail.focus();await rail.press('ArrowRight');await p.waitForFunction(()=>document.querySelector('.vax2-rail').scrollLeft>0);
  const panned=await observe(p);check('keyboard scroll',()=>assert(panned.railFocused&&panned.scroll>0));
  const hostStyle=await p.addStyleTag({content:'text[data-label-object]{display:none!important}'});await settle(p);
  const failed=await observe(p);check('mode flip',()=>{assert.equal(failed.inspect.mode,'text');assert(failed.railFocused);assert.equal(failed.names.length+failed.badges.length,0);});
  await hostStyle.evaluate(n=>n.remove());await settle(p);
  const recovered=await observe(p);check('mode recovery',()=>{assert.equal(recovered.inspect.mode,'keyed');assert(recovered.railFocused);assert.deepEqual(recovered.focused,selected.focused);});
  await p.getByRole('button',{name:'Save draft'}).click();await p.getByText('Saved and read back the draft.').waitFor();
  const saved=await p.evaluate(()=>window.frameworkFixture.stored());
  await p.getByRole('button',{name:'Close aid'}).click();await p.getByRole('button',{name:'Open aid'}).click();await settle(p);
  const snapshot=await p.evaluate(()=>window.frameworkFixture.snapshot()), reopened=await observe(p);
  check('stored readback',()=>{assert.equal(saved.token,'1');assert.equal(snapshot.stage,'trace');assert.deepEqual(snapshot,saved.value);assert.deepEqual(reopened.focused,selected.focused);});
  report.persistence={saved,snapshot,modes:[selected.inspect.mode,failed.inspect.mode,recovered.inspect.mode,reopened.inspect.mode],focusPreserved:[failed.railFocused,recovered.railFocused],keyboardScroll:panned.scroll};
} finally {
  await browser.close();
  await writeFile(join(out,'result.json'),JSON.stringify(report,null,2)+'\n');
  for(const [key,v] of Object.entries(report.cases)) console.log(`${key}: ${v.inspect?.mode??v.outcome}, names=${v.names?.length??0}, keys=${v.keys?.length??0}, textRows=${v.textRows?.length??0}, missing=${v.missing??false}, findings=${[...new Set(v.inspect?.findings?.map(f=>f.kind))]}, render=${v.elapsedMs??'-'}ms`);
  for(const f of [...report.errors,...report.failed]) console.error(f);
  console.log(`cases=${Object.keys(report.cases).length} pageErrors=${report.errors.length} failures=${report.failed.length} result=${join(out,'result.json')}`);
  if(report.errors.length||report.failed.length)process.exitCode=1;
}
