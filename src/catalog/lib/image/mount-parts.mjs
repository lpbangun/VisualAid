// Standalone: the atlas embeds this function without its module scope.
export function mount(root) {
  const stage = root.querySelector('.va-img-annotation-stage'), notes = [...root.querySelectorAll('[data-va-note]')];
  if (!stage || !notes.length) return () => {};
  const detail = stage.querySelector('[data-va-detail]'), marks = [...stage.querySelectorAll('[data-va-part]')];
  const byId = new Map(notes.map(note=>[note.dataset.vaPart,note]));
  const details = notes.map(note=>note.querySelector('details')).filter(Boolean);
  const original = details.map(note=>({open:note.open,name:note.getAttribute('name')}));
  const names = new Set([...root.getRootNode().querySelectorAll('details[name]')].map(note=>note.getAttribute('name')));
  let index=1;
  while (names.has(`va-image-parts-${index}`)) index++;
  const group = `va-image-parts-${index}`;
  const dispose = [];
  let hover = null, focus = null, selected = null;
  const listen = (element,event,cb) => { element.addEventListener(event,cb); dispose.push(()=>element.removeEventListener(event,cb)); };
  root.setAttribute('data-va-parts-mounted','');
  function position() {
    if (!detail || detail.hidden) return;
    const anchor = [...stage.querySelectorAll('.va-img-gutter-label')].find(el=>el.dataset.vaPart === selected && el.getBoundingClientRect().width);
    if (!anchor) { detail.hidden = true; return; }
    const a = anchor.getBoundingClientRect(), b = stage.getBoundingClientRect();
    const w = detail.offsetWidth, h = detail.offsetHeight;
    let x = a.left-b.left+(a.width-w)/2;
    let y = a.bottom-b.top+6;
    if (a.right-b.left+w+6 <= b.width) x = a.right-b.left+6, y = a.top-b.top-h/2+a.height/2;
    else if (a.left-b.left >= w+6) x = a.left-b.left-w-6, y = a.top-b.top-h/2+a.height/2;
    else if (y+h>b.height && a.top-b.top >= h+6) y = a.top-b.top-h-6;
    detail.style.left = `${Math.max(0,Math.min(b.width-w,x))}px`;
    detail.style.top = `${Math.max(0,Math.min(b.height-h,y))}px`;
  }
  function paint() {
    for (const item of [...marks,...notes]) {
      item.toggleAttribute('data-va-active',[hover,focus,selected].includes(item.dataset.vaPart));
      item.toggleAttribute('data-va-outline',[hover,focus].includes(item.dataset.vaPart));
    }
    if (!detail) return;
    const note = byId.get(selected), name = note?.querySelector('summary')?.textContent, text = note?.querySelector('p')?.textContent;
    detail.hidden = !name || !text;
    detail.replaceChildren();
    if (!detail.hidden) {
      const title = detail.ownerDocument.createElement('strong'); title.textContent = name;
      detail.append(title, detail.ownerDocument.createElement('br'), text);
      position();
    }
  }
  function choose(note, open) {
    for (const entry of details) entry.open = entry===note && open;
    selected = open ? note.closest('[data-va-note]').dataset.vaPart : null;
    paint();
  }
  if (detail) detail.setAttribute('aria-hidden','true'); // Native disclosure already announces the same text.
  for (const note of details) {
    note.setAttribute('name',group);
    listen(note,'toggle',()=> { if (note.open) choose(note,true); else if (selected === note.closest('[data-va-note]').dataset.vaPart) choose(note,false); });
  }
  for (const item of [...marks,...notes]) {
    const id = item.dataset.vaPart;
    const label = item.hasAttribute('data-va-note') ? item.querySelector('summary,strong') : item.matches('.va-img-gutter-label') ? item : null;
    if (label) {
      listen(label,'pointerenter',()=>{ hover=id; paint(); });
      listen(label,'pointerleave',()=>{ if (hover===id) hover=null; paint(); });
      listen(label,'focus',()=>{ focus=id; paint(); });
      listen(label,'blur',()=>{ if (focus===id) focus=null; paint(); });
    }
    if (item.hasAttribute('data-va-note')) continue;
    if (!item.matches('.va-img-gutter-label,[data-hotspot]')) continue;
    item.style.pointerEvents='all'; item.style.cursor='pointer';
    dispose.push(()=>{ item.style.removeProperty('pointer-events'); item.style.removeProperty('cursor'); });
    listen(item,'click',()=>{
      const note = byId.get(id), disclosure = note?.querySelector('details');
      if (disclosure) choose(disclosure,!disclosure.open);
      note?.querySelector('summary,strong')?.focus({preventScroll:true});
    });
  }
  listen(root,'keydown',event=>{
    if (event.key !== 'Escape' || !selected) return;
    const note=byId.get(selected)?.querySelector('details');
    if (note) { choose(note,false); note.querySelector('summary').focus({preventScroll:true}); }
  });
  const observer = new ResizeObserver(position); observer.observe(stage);
  return () => {
    observer.disconnect(); dispose.forEach(fn=>fn()); root.removeAttribute('data-va-parts-mounted');
    for (const item of [...marks,...notes]) { item.removeAttribute('data-va-active'); item.removeAttribute('data-va-outline'); }
    for (const note of details) note.removeAttribute('name');
    details.forEach((note,i)=>{
      if (original[i].name !== null) note.setAttribute('name',original[i].name);
      note.open=original[i].open;
    });
    if (detail) { detail.hidden=true; detail.replaceChildren(); detail.removeAttribute('style'); detail.removeAttribute('aria-hidden'); }
  };
}
