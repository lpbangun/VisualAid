import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [site, evidence] = process.argv.slice(2).map(p=>resolve(p));
await mkdir(evidence,{recursive:true});
const playwright = process.env.PLAYWRIGHT_MODULE ?? `${process.env.HOME}/projects/Absolute Learning/node_modules/playwright/index.mjs`;
const {chromium} = await import(pathToFileURL(playwright));
const browser = await chromium.launch({args:['--disable-background-networking']});
const results = [];
const draft = 'The press must stamp the tag before it can hang.';
try {
  for (const width of [1440,320]) {
    const context = await browser.newContext({viewport:{width,height:980},serviceWorkers:'block'});
    let nonFile = 0, errors = 0;
    const screenshots = [];
    await context.route('**/*',route=>{
      if (route.request().url().startsWith('file:')) return route.continue();
      nonFile++; return route.abort();
    });
    context.on('request',r=>{if (!/^(file:|data:)/.test(r.url())) nonFile++;});
    const page = await context.newPage();
    page.setDefaultTimeout(7000);
    page.on('pageerror',()=>errors++);
    page.on('console',message=>{if (message.type()==='error') errors++;});
    const node = selector=>page.locator(selector);
    const key = async (selector, code='Enter')=>{await node(selector).focus();await page.keyboard.press(code);};
    const select = async (selector, code)=>key(selector,code);
    const after = (condition,name)=>assert.equal(condition,true,name);
    const noOverflow = async()=>after(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'no page-wide overflow');
    const shot = async name=>{
      const filename = `${width}-${name}.png`;
      await page.screenshot({path:join(evidence,filename),fullPage:true}); screenshots.push(filename);
    };
    const inspectStyle = () => page.evaluate(()=>{
      const css = selector=>getComputedStyle(document.querySelector(selector));
      return {family:css('.vax2 h2').fontFamily,stroke:css('.vax2-object').strokeWidth,caption:css('.vax2 figcaption').display};
    });
    await page.goto(pathToFileURL(join(site,'index.html')).href);
    after(await node('#entry-title').evaluate(n=>n.textContent==='Scene object'),'starts on primitive');
    await noOverflow(); await shot('01-primitive-field-notes');
    await key('#related button:nth-of-type(2)');
    after(await node('#entry-title').evaluate(n=>n.textContent==='Schematic scene'&&document.activeElement===n),'drill to composition, focus follows');
    await key('#related button:last-child');
    after(await node('#entry-title').evaluate(n=>n.textContent==='Trace a handoff'),'drill to teaching pattern');
    const field = await inspectStyle();
    await select('#style','ArrowDown');
    const plate = await inspectStyle();
    assert.notEqual(field.family,plate.family); assert.notEqual(field.stroke,plate.stroke); assert.notEqual(field.caption,plate.caption);
    await key('.entry .files details:nth-child(2) summary');
    after(await node('#full').evaluate(n=>JSON.parse(n.textContent).draft.theme==='technical-plate'),'copyable exact declaration has chosen style');
    await key('.entry .files details:nth-child(2) [data-copy]');
    await node('#copy-status').waitFor({state:'visible'});
    await key('.entry .files details:nth-child(2) summary');
    await noOverflow(); await shot('02-pattern-technical-plate');
    await page.getByRole('button',{name:'Compare counts',exact:true}).first().click();
    const table = node('#example-slot table');
    const tableToggle = page.getByText('Read the exact values',{exact:true});
    if (!await table.isVisible()) { await tableToggle.focus(); await page.keyboard.press('Enter'); }
    after(await table.isVisible(),'exact value disclosure opens');
    after(await table.evaluate(n=>n.rows.length===4 && n.querySelectorAll('th[scope=row]').length===3 && Array.from(n.rows).slice(1).map(r=>Number(r.cells[r.cells.length-1].textContent)).join(',')==='6,11,8'),'exact bar chart accessible rows');
    await noOverflow(); await shot('03-chart-exact-values');
    await page.getByRole('button',{name:'Image marker',exact:true}).first().click();
    after(await node('#preview-note').isVisible() && await node('#example-slot svg').count()===0,'pin fixture does not pretend to show a photo');
    await page.goto(pathToFileURL(join(site,'notebook.html')).href);
    after(await node('#passage').isVisible() && !await node('#example-slot').isVisible(),'passage before optional aid');
    await key('.reading .files details:nth-child(1) summary');
    after(await node('#writer-prompt').isVisible(),'inspect writer prompt');
    await key('.reading .files details:nth-child(2) summary');
    after(await node('#declaration').evaluate(n=>JSON.parse(n.textContent).views[0].type==='scene'),'inspect exact spec');
    await key('.reading .files details:nth-child(1) summary');
    await key('.reading .files details:nth-child(2) summary');
    await key('#offer');
    await key('#support-cue');
    after(await node('.vax2-support summary').evaluate(n=>document.activeElement===n),'unknown profile support shortcut focuses native disclosure');
    await page.keyboard.press('Enter');
    after(await node('.vax2-support details').evaluate(n=>n.open),'optional support open using keyboard');
    await select('.vax2 select','ArrowDown');
    assert.equal(await node('.vax2 select').inputValue(),'before-hanging');
    await node('.vax2 textarea').fill(draft); await key('#save');
    await noOverflow(); await shot('04-chapter-draft-saved');
    await page.reload();
    await select('#profile','ArrowDown');
    await key('#reopen');
    assert.equal(await node('[data-va-style]').getAttribute('data-va-style'),'field-notes');
    assert.equal(await node('.vax2 textarea').inputValue()===draft,true,'restore exact draft');
    assert.equal(await node('.vax2 select').inputValue(),'before-hanging');
    after(await node('#switch-style').isVisible() && !await node('#support-cue').isVisible() && await node('.vax2-support summary').isVisible(),'reopen retains existing view; support remains optional and accessible');
    await noOverflow(); await shot('05-chapter-reopened-suggestion');
    await key('#switch-style');
    assert.equal(await node('[data-va-style]').getAttribute('data-va-style'),'technical-plate');
    assert.equal(await node('.vax2 textarea').inputValue()===draft,true,'explicit switch keeps draft');
    assert.equal(await node('.vax2 select').inputValue(),'before-hanging');
    await key('#save');
    const saved = await page.evaluate(expected=>{
      const record = JSON.parse(sessionStorage.getItem('visualaid:explorer:chapter:v1'));
      return {id:record.id,style:record.style,revision:record.revision,stateKey:record.state.stateKey,stage:record.state.stage,
        opened:record.state.opened,reflectionLength:record.state.reflection.length,reflectionExact:record.state.reflection===expected,
        sessionEntries:sessionStorage.length,localEntries:localStorage.length};
    },draft);
    assert.deepEqual([saved.id,saved.style,saved.stage,saved.opened,saved.reflectionExact,saved.sessionEntries,saved.localEntries],['workshop','technical-plate','before-hanging',['hint'],true,1,0]);
    await noOverflow(); await shot('06-chapter-explicit-switch');
    await node('#case').selectOption('waiting');
    after(await node('#fallback').isVisible() && !await node('#offer').isVisible() && await node('#example-slot svg').count()===0,'missing facts fallback');
    await noOverflow(); await shot('07-missing-facts');
    await node('#case').selectOption('workshop');
    after(await node('.vax2 textarea').inputValue()===draft,'return from another chapter keeps open draft');
    await node('#case').selectOption('image'); await key('#offer');
    await node('[data-decoding=loaded]').waitFor({state:'visible'});
    after(await node('.vax2-credit').evaluate(n=>n.textContent.includes('Simulated adapter output') && n.textContent.includes('path tapering')),'origin and alt explicitly surfaced');
    await noOverflow(); await shot('08-illustration-fallback-and-simulation');
    // An unreadable stored record does not get silently overwritten by Save or by Reopen.
    await node('#case').selectOption('workshop');
    await page.evaluate(()=>sessionStorage.setItem('visualaid:explorer:chapter:v1','broken'));
    await key('#reopen'); await key('#save');
    after(await page.evaluate(()=>sessionStorage.getItem('visualaid:explorer:chapter:v1')==='broken'),'stale or invalid storage retained');
    assert.deepEqual([nonFile,errors],[0,0]);
    results.push({width,browser:browser.version(),screenshots,styleChecks:3,keyboard:true,pageOverflow:false,noFit:true,optionalSupport:true,disabledImageFallback:true,
      corruptRecordRetained:true,saved:{...saved,expectedReflectionSha256:createHash('sha256').update(draft).digest('hex')},nonFile,errors});
    await context.close();
  }
  await writeFile(join(evidence,'browser-readback.json'),JSON.stringify(results,null,2)+'\n');
  console.log(JSON.stringify({browser:browser.version(),widths:results.map(r=>r.width),screenshots:results.flatMap(r=>r.screenshots).length,journeys:'passed',pageErrors:0,nonFileRequests:0}));
} finally { await browser.close(); }
