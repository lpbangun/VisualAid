// Real Chromium against the installed public entry point and emitted browser assets.
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL as url } from 'node:url';
import { costGap } from '../explainer-consumer/cost-gap.mjs';
const packaged = resolve('.visualaid-build/host');
const site = resolve(process.env.EXPLAINER_PROOF_SITE ?? join(packaged, 'site/explainers'));
const modulePath = resolve(process.env.EXPLAINER_PROOF_MODULE ?? join(packaged, 'node_modules/@visualaid/core/src/explainer/index.mjs'));
const { createExplainerHost, runtimeSpec } = await import(url(modulePath));
const { chromium } = await import(url(resolve(process.env.PLAYWRIGHT_MODULE)));
const proof = resolve(process.argv[2] ?? '.visualaid-build/proof/explainer-numeric');
await mkdir(proof, { recursive: true });
const fixture = async name => JSON.parse(await readFile(new URL(`../explainer-consumer/packs/${name}.json`, import.meta.url), 'utf8'));
const build = (pack, proposal) => runtimeSpec(createExplainerHost(pack, { extensions: [costGap] }).compose(proposal));
const op = (op, a, b) => ({ op, args: [a, b] });
const a = 999999, b = 1000000;
const xy = (label, domain) => ({ label, domain, unit: '1' });
const square = [op('multiply', b, b), op('multiply', -2, b), 1];
const fact = (id, kind, value) => ({ id, kind, scope:'illustrative', refs:[], value });
const make = (min, max, initial, series, yDomain) => build({
  version: 1, id: 'numbers', lesson: {title:'Model arithmetic', objective:'Distinguish small values from zero.', context:'Programmatically composed browser probe.'},
  task: {need:'data', prompt:'Change the input.'}, policy:{allowVisuals:true, preferText:false, allowInteraction:true, observationConsent:false},
  parameters: [{id:'x', kind:'range', label:'Input', unit:'1', min, max, step:.000001, initial}], sources: [],
  facts: [fact('plot', 'curve', {title:'Exact computation, sampled plot', x:xy('Input',[min,max]), y:xy('Output', yDomain), cursor:'x', series, limits:'Synthetic algebra test; not measurements.'}),
    fact('metrics', 'readout', {title:'Computed quantities', metrics:[{label:'Decimal sum',unit:'1',value:op('add',.1,.2)}, {label:'Decimal price',unit:'$',value:op('multiply',4.1,6)}]})],
}, {version:1, rows:[[{type:'control',param:'x'}],[{type:'curve',fact:'plot'}],[{type:'readout',fact:'metrics'}]]});
const adversarial = make(a, b, 999999.999999, [
  {id:'with-hole', label:'Removable discontinuity', coefficients:square, pole:b},
  {id:'no-pole', label:'Same numerator only', coefficients:square},
], [-1,1]);
const fractions = make(.1, .2, .17, [{id:'reciprocal', label:'Reciprocal', coefficients:[1],pole:0}], [0,10]);
const { pack, proposal } = await fixture('print-shop');
pack.parameters[0].initial = 6;
pack.parameters[1].step = .1;
pack.parameters[1].initial = 12.9;
pack.facts[0].value.series[0].coefficients[1] = 4.1;
const money = build(pack, proposal);
const browser = await chromium.launch();
const data = { browser: browser.version(), errors: [] };
try {
  const page = await browser.newPage({ offline: true, viewport: { width: 1240, height: 920 } });
  page.on('pageerror', e => data.errors.push(String(e)));
  page.on('request', r => data.errors.push(`Unexpected request: ${r.url()}`));
  await page.setContent('<main id="root" style="margin:auto;max-width:64rem"></main>');
  for (const file of ['reader.css','explainer.css']) await page.addStyleTag({content:await readFile(join(site,file),'utf8')});
  for (const file of ['kernel.js','runtime.js','cost-gap.js']) await page.addScriptTag({content:await readFile(join(site,file),'utf8')});
  const mount = spec => page.evaluate(spec => {
    window.handle?.destroy();
    window.handle = VisualAidExplainerV1.mount(document.querySelector('main'), spec, { extensions:[CostGapV1] });
  }, spec);
  const shot = name => page.screenshot({path:join(proof,`${name}.png`),fullPage:true});
  const values = () => page.locator('dl dd').allTextContents();
  const axis = () => page.locator('.vax-plot').evaluate(svg => ({
    width:svg.viewBox.baseVal.width, overflow:document.documentElement.scrollWidth - innerWidth,
    x:[...svg.querySelectorAll('text[text-anchor="middle"]')].map(n => {
      const box = n.getBBox(); return [n.textContent, box.x, box.x + box.width];
    }),
  }));
  const table = () => page.locator('tbody tr').evaluateAll(rs => rs.map(r => [...r.cells].map(c => c.textContent)));
  const slider = page.getByRole('slider');
  await mount(adversarial);
  await page.getByText('Read the values as a table').press('Enter');
  data.large = { near:await values(), desktop:await axis(), table:await table() }; await shot('large-desktop');
  // Move to the second adversarial decimal and then the exact boundary.
  const initial = await slider.inputValue();
  if (initial !== '999999.999999') throw new Error(`Unexpected initial x: ${initial}`);
  await slider.evaluate(n => { n.value = '999999.999'; n.dispatchEvent(new Event('input', { bubbles:true })); });
  data.large.next = await values();
  await slider.press('End'); data.large.boundary = await values();
  await page.setViewportSize({width:320,height:900});
  await page.waitForFunction(() => document.querySelector('.vax-plot').viewBox.baseVal.width < 320);
  data.large.narrow = await axis();
  data.large.holes = await page.locator('.vax-plot circle.vax-hole').count();
  data.large.state = await page.evaluate(() => window.handle.snapshot());
  await shot('large-320-boundary');
  await mount(fractions); await page.getByText('Read the values as a table').press('Enter');
  data.fractions = { metrics:await values(), table:await table() }; await shot('fractions-320');
  await mount(money);
  data.money = { metrics:await values(), gap:await page.locator('.host-cost-gap').innerText() }; await shot('decimal-money-320');
  const cleanAxis = ({ x, width, overflow }) => overflow === 0 && x.length >= 2 && x[0][0] === '999999' && x.at(-1)[0] === '1000000' && x.every(([label, left, right], i) =>
    left >= 0 && right <= width && (!i || (Number(label) > Number(x[i-1][0]) && left > x[i-1][2])));
  const checks = {
    'small signed value near hole and tiny positive polynomial': data.large.near.join('|') === '999999.999999|-0.000001|1e-12|0.3|$24.6',
    'polynomial-only cancellation persists at second cursor': data.large.next.slice(0,3).join('|') === '999999.999|-0.001|0.000001',
    'true zero follows hole boundary with one visible hole': data.large.boundary.slice(0,3).join('|') === '1000000|Undefined here; limit 0|0' && data.large.holes === 1,
    'exact distinct axis labels fit desktop and narrow': [data.large.desktop,data.large.narrow].every(cleanAxis),
    'decimal table uses actual sample locations and marks fractions': data.fractions.table.some(r => r.join('|') === '0.15|≈ 6.66667') && data.fractions.metrics[1] === '≈ 5.88235',
    'currency and extension use exact model differences': data.money.metrics.join('|') === '6 booklets|$24.6|$24.9' && /costs \$0\.3 less/.test(data.money.gap),
  };
  data.checks = checks;
  for (const [name, passed] of Object.entries(checks)) console.log(`${passed ? 'PASS' : 'FAIL'} ${name}`);
  assert.deepEqual(data.errors, []);
  assert.ok(Object.values(checks).every(Boolean), 'Browser numeric expectations regressed');
} finally {
  await writeFile(join(proof,'readback.json'), JSON.stringify(data,null,2)+'\n');
  await browser.close();
}
