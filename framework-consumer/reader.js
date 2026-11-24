(() => {
  'use strict';
  const data=JSON.parse(document.querySelector('#host-data').textContent);
  if (!data.projection) return;
  const slot=document.querySelector('#slot'), status=document.querySelector('#status');
  const offer=document.querySelector('#offer'), save=document.querySelector('#save'), close=document.querySelector('#close'), revision=document.querySelector('#revision');
  const {readStored}=globalThis.VisualAidStoreV2;
  const events=[];
  const store={
    read:key=>JSON.parse(localStorage.getItem(key)),
    compareAndSwap(key,expected,value) {
      if (globalThis.fixtureWriteFailure) throw new Error('Fixture write failure.');
      const before=this.read(key);
      if ((before?.token ?? null)!==expected) return {status:'conflict'};
      const token=String(Number(before?.token ?? 0)+1);
      localStorage.setItem(key,JSON.stringify({token,value}));
      return {status:'written',token};
    }
  };
  let projection=data.projection, handle, token=null, pending=false;
  const key=()=>`fixture-learner:release-1:lesson-slot:${projection.spec.stateKey}`;
  const message=t=>{ status.textContent=t; };
  function buttons() { offer.disabled=pending||!!handle; close.disabled=pending||!handle; save.disabled=pending||!handle||projection.spec.phase!=='released'; if(revision) revision.disabled=pending||projection===data.revisedProjection; }
  async function busy(action) {
    if(pending)return;pending=true;buttons();
    try{await action();}catch(e){message(`Kept the stored record as-is. ${e.message}`);}finally{pending=false;buttons();}
  }
  async function open() {
    const r=await readStored(store,key());
    if(!r.ok){message(r.message);return;}
    const previous=handle;
    const next=globalThis.VisualAidExplainerV2.mount(slot,projection,{state:r.record?.value,onEvent:e=>events.push(e)});
    previous?.destroy();handle=next;token=r.record?.token ?? null;
    message(r.record?'Opened the saved draft.':'Opened without a saved draft.');
  }
  offer.addEventListener('click',()=>busy(open));
  save.addEventListener('click',()=>busy(async()=>{
    const r=await handle.save(store,key(),token);if(!r.ok){message(r.message);return;}
    token=r.record.token;message('Saved and read back the draft.');
  }));
  close.addEventListener('click',()=>{ handle.destroy();handle=null;message('Aid closed. Unsaved edits were not written.');buttons();offer.focus(); });
  revision?.addEventListener('click',()=>busy(async()=>{
    // Prefer current in-memory work on a presentation-only revision. A semantic edition
    // would get a different storage key and requires host confirmation before replacing the slot.
    if (handle && projection.spec.stateKey === data.revisedProjection.spec.stateKey) {
      const next=globalThis.VisualAidExplainerV2.mount(slot,data.revisedProjection,{state:handle.snapshot(),onEvent:e=>events.push(e)});
      handle.destroy();handle=next;projection=data.revisedProjection;message('Opened the revised edition. Draft preserved.');
    } else {const previous=projection;projection=data.revisedProjection;try { await open();if(!handle)projection=previous; } catch(e) {projection=previous;throw e;} }
  }));
  buttons();
  globalThis.frameworkFixture={storageKey:key,stored:()=>store.read(key()),inspect:()=>handle?.inspect(),snapshot:()=>handle?.snapshot(),events:()=>structuredClone(events)};
})();
