import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { aim, diagrams, openAtlas, partsSelector } from '../../tests/catalog/process/diagram-browser.mjs';

const dir=new URL('./screenshots/round3-diagrams/',import.meta.url);
await mkdir(dir,{recursive:true});
const requested=new Set(process.argv.slice(2));
for(const width of [1200,390]) {
  const {browser,page,errors}=await openAtlas(width, {viewport:{width,height:1800}});
  try {
    async function save(figure, stem) {
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      await figure.screenshot({ path:fileURLToPath(new URL(`${stem}.png`,dir)), scale:'device', animations:'disabled' });
    }
    for(const fig of await page.locator(diagrams).all()) {
      const kind=await fig.locator('.va-visual').getAttribute('data-va-kind');
      if(requested.size&&!requested.has(kind))continue;
      const level=await fig.evaluate(el=>el.closest('.specimen').dataset.level);
      const stem=`${kind}-${level}-${width}`;
      await page.mouse.move(0,0);
      await fig.evaluate(f=>f.scrollIntoView({block:'start'}));
      await save(fig,stem);
      if(kind==='staged-scene'&&level==='introductory'&&width===390) {
        await fig.getByRole('button',{name:'Next →'}).click();
        await page.mouse.move(0,0);
      }
      const marks=fig.locator(partsSelector);
      const preferred={
        'state-machine-advanced-1200':'edge-5','state-machine-advanced-390':'edge-2',
        'side-by-side-introductory-1200':'0-0-0','side-by-side-introductory-390':'1-1-0',
        'side-by-side-advanced-1200':'0-1-0','side-by-side-advanced-390':'1-2-0',
        'split-diagram-advanced-1200':'5','split-diagram-advanced-390':'4','split-diagram-introductory-390':'2',
        'staged-scene-introductory-390':'vessel','cell-grid-advanced-390':'cell-1-3',
      }[stem];
      const choices=await marks.evaluateAll((elements, preferred)=>{
        if(preferred) {
          const index=elements.findIndex(el=>String(JSON.parse(el.dataset.vaDatum).key)===preferred);
          return [index,index];
        }
        const pick=pattern=>elements.findIndex(el=>pattern.test(String(JSON.parse(el.dataset.vaDatum).key)));
        return [pick(/^(?:branch-0|connect-0|edge-0|arc-0|msg-0|region-3|cell-0-0|0-0|step-0|node-0|source|vessel|1|0)$/),
          pick(/^(?:edge-2|arc-2|branch-1|msg-1|region-1|cell-1-2|1-1|step-1|node-1|lock|2|1)$/)];
      },preferred);
      const index=width===1200?choices[0]:choices[1];
      const mark=marks.nth(index<0?(width===1200?0:Math.min(2,(await marks.count())-1)):index);
      await aim(page,mark);
      if(await mark.getAttribute('data-va-focused')===null || !await fig.locator('.va-inspect-tip').isVisible()) throw new Error(`${stem}: no readout for ${await mark.getAttribute('data-va-datum')}`);
      await save(fig,`${stem}-hover`);
      console.log(stem);
    }
    if(errors.length)throw new Error(errors.join('\n'));
  } finally { await browser.close(); }
}
