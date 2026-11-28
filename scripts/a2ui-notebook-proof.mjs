import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [site,evidence,source] = process.argv.slice(2).map(p=>resolve(p));
const exact = JSON.parse(await readFile(source,'utf8'));
const manifest = JSON.parse(await readFile(join(site,'a2ui-client-manifest.json'),'utf8'));
const sha = value => createHash('sha256').update(value).digest('hex');
const playwright = process.env.PLAYWRIGHT_MODULE ?? `${process.env.HOME}/projects/Absolute Learning/node_modules/playwright/index.mjs`;
const {chromium} = await import(pathToFileURL(playwright));
const browser = await chromium.launch({args:['--disable-background-networking']});
const draft = 'The press must stamp the tag before it can hang.';
const storageKey = 'visualaid:explorer:chapter:v1';
const results = [];
let width, step = 'launch';
try {
  await mkdir(evidence,{recursive:true});
  for (width of [1440,320]) {
    const context = await browser.newContext({viewport:{width,height:980},serviceWorkers:'block',offline:true});
    let nonFileRequests=0, errors=0, checks=0;
    await context.route('**/*',r=>/^(file:|data:)/.test(r.request().url())?r.continue():r.abort());
    context.on('request',r=>{if (!/^(file:|data:)/.test(r.url())) nonFileRequests++;});
    const page = await context.newPage();
    page.setDefaultTimeout(6000);
    page.on('pageerror',()=>errors++);
    page.on('console',m=>{if (m.type()==='error') errors++;});
    const $ = selector => page.locator(selector);
    const key = async (selector,code='Enter')=>{await $(selector).focus();await page.keyboard.press(code);};
    const assertThat = (value)=>{assert.equal(value,true);checks++;};
    const readWire = async id=>JSON.parse(await $(`#${id}`).textContent());
    const screenshots = [];
    const shot = async name=>{
      assertThat(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      const filename = `${width}-${name}.png`;
      await page.screenshot({path:join(evidence,filename),fullPage:true,animations:'disabled'});
      screenshots.push(filename);
    };
    const viewport = () => $('#example-slot .vax2');
    const surface = () => $('a2ui-surface va-a2ui-projection .vax2');
    const waitForAid = async engine=> {
      await viewport().waitFor({state:'visible'});
      assertThat((await surface().count()===1)===(engine==='a2ui'));
    };
    const notebook = pathToFileURL(join(site,'notebook.html')).href;
    step = 'optional exploratory preview and exact declaration';
    await page.goto(`${notebook}?case=${exact.id}`);
    assertThat(await $('#passage').isVisible() && await viewport().count()===0 && await $('a2ui-surface').count()===0);
    assertThat((await $('#origin').textContent()).includes('not approved') && !await $('#chapter').isVisible());
    assertThat(await $('#named-style').textContent()==='Field Notes');
    assertThat(JSON.stringify(await readWire('declaration'))===JSON.stringify(exact.draft));
    assertThat(await $('#writer-prompt').textContent()===exact.writerPrompt);
    assertThat(await $('#passage').textContent()===exact.passage);
    assertThat((await readWire('bound-spec')).phase==='preview');
    assertThat((await $('#client-version').textContent()).includes('A2UI protocol 1.0 · @a2ui/lit 0.16.0 · @a2ui/web_core 0.16.0'));
    await key('#offer'); await waitForAid('a2ui');
    step = 'official surface, registrations and processed messages';
    const registrations = await readWire('registrations');
    assert.deepEqual(registrations.components.map(c=>c.name),['Column','Button','Text','VisualAid']);checks++;
    const actualRegistration = await page.evaluate(reg=>reg.components.every(c=>customElements.get(c.tagName) &&
      document.querySelector(`a2ui-surface ${c.tagName}`) instanceof customElements.get(c.tagName)),registrations);
    assertThat(actualRegistration);
    const messages = await readWire('a2ui-messages');
    const bound = await readWire('bound-spec');
    assert.deepEqual(messages,[
      {version:'1.0',createSurface:{surfaceId:'notebook-aid',catalogId:registrations.catalogId}},
      {version:'1.0',updateComponents:{surfaceId:'notebook-aid',components:[
        {id:'root',component:'Column',children:['aid','return']},
        {id:'aid',component:'VisualAid',revision:bound.revision},
        {id:'return',component:'Button',child:'returnLabel',action:{event:{name:'return-to-passage'}}},
        {id:'returnLabel',component:'Text',text:'Return to passage'}
      ]}}
    ]);checks++;
    step = 'keyboard exact values and local action';
    const table = async()=>{
      const disclosure=page.getByText('Read the exact values',{exact:true});
      if (!await $('#example-slot table').isVisible()) {await disclosure.focus();await page.keyboard.press('Enter');}
      await $('#example-slot table').waitFor({state:'visible'});
      return $('#example-slot table').evaluate(n=>({rows:Array.from(n.rows).slice(1).map(r=>[r.querySelector('th').textContent,r.cells[r.cells.length-1].textContent]),
        headers:Array.from(n.rows[0].cells,c=>c.textContent),rowHeaders:n.querySelectorAll('th[scope=row]').length}));
    };
    const signature = ()=>page.evaluate(()=>{
      const root=document.querySelector('#example-slot .vax2');
      return {revision:root.dataset.revision, style:root.parentElement.dataset.vaStyle,
        headerFont:getComputedStyle(root.querySelector('h2')).fontFamily,
        captionLayout:getComputedStyle(root.querySelector('figcaption')).display,
        chartLabels:[...root.querySelectorAll('svg text')].filter(n=>getComputedStyle(n).display!=='none').map(n=>n.textContent),
        caption:root.querySelector('figcaption').textContent};
    });
    const a2uiTable = await table();
    assertThat(a2uiTable.rowHeaders===2 && a2uiTable.headers.some(h=>h.includes('minutes')) &&
      a2uiTable.rows[0][0]==='Cedar via Elm to Pine' && a2uiTable.rows[1][0]==='Cedar directly to Pine' &&
      a2uiTable.rows.map(r=>Number(r.at(-1))).join(',')==='20,25');
    const a2uiView = await signature();
    assertThat(a2uiView.revision===bound.revision && a2uiView.style==='field-notes');
    await page.getByRole('button',{name:'Return to passage',exact:true}).press('Enter');
    await page.waitForFunction(()=>document.activeElement.id==='passage-title');
    const action = await readWire('a2ui-action');
    assertThat(action.version==='1.0' && action.action.name==='return-to-passage' && action.action.sourceComponentId==='return' &&
      action.action.surfaceId==='notebook-aid' && Object.keys(action.action.context).length===0 && !('userMessage' in action.action));
    await key('#a2ui-inspector > summary');
    await key('#a2ui-inspector details:nth-of-type(2) > summary');
    await key('#a2ui-inspector details:nth-of-type(3) > summary');
    await shot('01-a2ui-exploratory-preview');
    step = 'direct parity and A2UI teardown';
    await key('#renderer','ArrowDown'); await waitForAid('direct');
    assertThat(await $('a2ui-surface').count()===0);
    assertThat(JSON.stringify(await table())===JSON.stringify(a2uiTable));
    assertThat(JSON.stringify(await signature())===JSON.stringify(a2uiView));
    assertThat((await readWire('a2ui-messages')).at(-1).deleteSurface?.surfaceId==='notebook-aid');
    assertThat(await page.evaluate(()=>sessionStorage.length===0 && localStorage.length===0));
    await shot('02-direct-same-declaration');
    step = 'save an optional fictional chapter';
    await page.goto(notebook);
    await key('#save');
    assertThat(await page.evaluate(()=>sessionStorage.length===0));
    await key('#offer'); await waitForAid('a2ui');
    await key('#support-cue');
    assertThat(await $('.vax2-support summary').evaluate(n=>n===document.activeElement));
    await page.keyboard.press('Enter');
    await key('.vax2 select','ArrowDown');
    await $('.vax2 textarea').fill(draft);
    const snapshot = () => page.evaluate(({key,draft})=>{
      const {id,style,revision,state} = JSON.parse(sessionStorage.getItem(key));
      return {id,style,revision,stateKey:state.stateKey,stage:state.stage,opened:state.opened,draftLength:state.reflection.length,
        matchesDraft:state.reflection===draft,sessionEntries:sessionStorage.length,localEntries:localStorage.length};
    },{key:storageKey,draft});
    await key('#save');
    const saved = await snapshot();
    assertThat(saved.style==='field-notes' && saved.stage==='before-hanging' && saved.opened.join()==='hint' && saved.matchesDraft);
    await shot('03-a2ui-draft-saved');
    step = 'reload, profile suggestion and explicit opt-in';
    await page.reload(); await key('#profile','ArrowDown');
    assertThat(await viewport().count()===0);
    await key('#reopen'); await waitForAid('a2ui');
    const assertDraft = async style=>{
      assertThat(await viewport().evaluate((n,style)=>n.parentElement.dataset.vaStyle===style,style));
      assertThat(await $('.vax2 textarea').inputValue()===draft && await $('.vax2 select').inputValue()==='before-hanging');
    };
    await assertDraft('field-notes');
    assertThat(await $('#switch-style').isVisible() && !await $('#support-cue').isVisible() && await $('.vax2-support summary').isVisible());
    await shot('04-a2ui-restored-suggestion');
    const field = await signature();
    await key('#switch-style'); await waitForAid('a2ui'); await assertDraft('technical-plate');
    const plate = await signature();
    assertThat(field.revision!==plate.revision && field.headerFont!==plate.headerFont && field.captionLayout!==plate.captionLayout);
    assertThat((await snapshot()).style==='field-notes'); // Opt-in changed the open view, not the saved record.
    await key('#renderer','ArrowDown'); await waitForAid('direct'); await assertDraft('technical-plate');
    await key('#renderer','ArrowUp'); await waitForAid('a2ui'); await assertDraft('technical-plate');
    await key('#save');
    const switched = await snapshot();
    assertThat(switched.id==='workshop' && switched.style==='technical-plate' && switched.revision===plate.revision &&
      switched.stateKey===saved.stateKey && switched.stage===saved.stage && switched.opened.join()==='hint' &&
      switched.matchesDraft && switched.sessionEntries===1 && switched.localEntries===0);
    await page.reload(); await key('#reopen'); await waitForAid('a2ui'); await assertDraft('technical-plate');
    await shot('05-a2ui-explicit-switch-reopened');
    step = 'no-fit remains passage only';
    await $('#case').selectOption('waiting');
    assertThat(await $('#fallback').isVisible() && !await $('#offer').isVisible() && await $('a2ui-surface').count()===0);
    await shot('06-no-fit-withholds-surface');
    assertThat(nonFileRequests===0 && errors===0);
    results.push({width,checks,screenshots,preview:{exactDeclaration:true,rowCount:2,chartFactsAndLabelsEqual:true,namedStyleEqual:true,
      dispatchedAction:action.action.name,registrations:registrations.components.length},saved,switched,syntheticDraftSha256:sha(draft),nonFileRequests,errors});
    await context.close();
  }
  const summary = {browser:browser.version(),protocol:'1.0',lit:manifest.dependencies['@a2ui/lit'].version,core:manifest.dependencies['@a2ui/web_core'].version,
    bundleSha256:manifest.bundleSha256,widths:results.map(r=>r.width),checks:results.reduce((n,r)=>n+r.checks,0),screenshots:results.flatMap(r=>r.screenshots).length,
    pageErrors:0,nonFileRequests:0};
  await writeFile(join(evidence,'aggregate-readback.json'),JSON.stringify({summary,results},null,2)+'\n');
  console.log(JSON.stringify(summary));
} catch (error) {
  // Don't let Playwright dump page markup or an accessibility snapshot into stdout.
  console.error(`A2UI notebook proof failed at ${width}px / ${step} (${error.name}, line ${[...(error.stack??'').matchAll(/a2ui-notebook-proof\.mjs:(\d+)/g)].map(match=>match[1]).slice(0,2).join(',')||'unknown'}).`);
  process.exitCode=1;
} finally { await browser.close(); }
