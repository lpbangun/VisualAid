import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const modulePath = process.env.PLAYWRIGHT_MODULE || join(homedir(),'projects','Absolute Learning','node_modules','playwright','index.mjs');
export const available = existsSync(modulePath);
export const atlas = new URL('../../../examples/catalog-atlas/index.html', import.meta.url).href;
export const diagrams = '#process .specimen > figure, #structure .specimen > figure';
// A perfectly horizontal or vertical SVG stroke has a zero-area *fill* box,
// which Playwright's :visible filter treats as hidden. Filter its plot instead.
export const partsSelector = '[data-va-plot]:visible [data-va-datum]';
export async function openAtlas(width, options = {}) {
  const { chromium } = await import(pathToFileURL(modulePath).href);
  const browser=await chromium.launch({args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width,height:1050},deviceScaleFactor:2,offline:true,reducedMotion:'reduce', ...options});
  const errors=[]; page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(25_000);
  try {
    // Load the exact generated specimens, fonts, CSS and runtime, but do not
    // mount 3D, audio or animated demonstrations from unrelated families.
    const html=readFileSync(new URL(atlas),'utf8');
    const start=html.indexOf('<section class="family" id="process"');
    const end=html.indexOf('<section class="family" id="image"');
    await page.setContent(html.slice(0,html.indexOf('<main id="atlas">'))+'<main id="atlas">'+html.slice(start,end)+html.slice(html.indexOf('</main>',end)));
    if(options.javaScriptEnabled!==false) await page.waitForSelector('#atlas[data-ready]',{state:'attached'});
    await page.evaluate(()=>document.fonts.ready);
    return {browser,page,errors};
  } catch(e) { await browser.close(); throw e; }
}

export async function aim(page, mark) {
  // Centre of the DOM part; for SVG, use its declared geometric anchor (the
  // middle of the actual wire, not the empty middle of the wire's bounding box).
  const locate = el => {
    const rect=el.getBoundingClientRect(), {x,y}=JSON.parse(el.dataset.vaDatum), m=el.ownerSVGElement?.getScreenCTM();
    if (m && x != null && y != null) return [m.a*x+m.c*y+m.e,m.b*x+m.d*y+m.f];
    return [rect.x+rect.width/2,rect.y+rect.height/2];
  };
  await mark.evaluate(el=>{
    const viewport=el.closest('.p-strip-scroll');
    if (!viewport) return;
    const box=el.getBoundingClientRect(), clip=viewport.getBoundingClientRect();
    if (box.left<clip.left || box.right>clip.right) viewport.scrollLeft += (box.left+box.right-clip.left-clip.right)/2;
  });
  const [x,y]=await mark.evaluate(locate);
  let at = [x,y];
  if (y < 80 || y > page.viewportSize().height - 80) {
    await page.evaluate(y=>window.scrollBy(0,y-480),y);
    at=await mark.evaluate(locate);
  }
  await page.mouse.move(...at);
  return at;
}

export const textCollisions = frame => frame.evaluate(frame => {
  function visible(el) { return el.checkVisibility?.({visibilityProperty:true}) ?? !!el.getClientRects().length; }
  const walker=document.createTreeWalker(frame,NodeFilter.SHOW_TEXT), words=[];
  for(let node=walker.nextNode();node;node=walker.nextNode()) {
    const el=node.parentElement;
    if(!node.textContent.trim()||el.closest('.va-inspect-readout, .va-inspect-tip, .va-alt > :not(summary), option, script, style')||!visible(el)) continue;
    const range=document.createRange(); range.selectNodeContents(node);
    const rects=el.namespaceURI==='http://www.w3.org/2000/svg' ? el.getClientRects() : range.getClientRects();
    for(const {left,top,right,bottom,width,height} of rects) if(width>1&&height>1) words.push({left,top,right,bottom,text:node.textContent.trim(),el});
  }
  const clashes=[];
  for(let i=0;i<words.length;i++) for(let j=i+1;j<words.length;j++) {
    const a=words[i],b=words[j];
    if(a.el!==b.el&&Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1) clashes.push([a.text,b.text]);
  }
  return clashes;
});
