(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const data = JSON.parse($('page-data').textContent);
  const put = (id,value) => { $(id).textContent = value; };
  const wire = (id,value) => put(id,JSON.stringify(value,null,2));
  const el = (tag,text) => Object.assign(document.createElement(tag),{textContent:text});
  const {examples,styles,defaultStyle} = data;
  const query = new URLSearchParams(location.search);
  function options(control, ids, label, selected) {
    control.replaceChildren(...ids.map(id=>new Option(label(id),id)));
    control.value = selected ?? ids[0];
  }
  document.addEventListener('click',async event=>{
    if (!event.target.matches('button[data-copy]')) return;
    const source = $(event.target.dataset.copy);
    let copied = false;
    try { await navigator.clipboard.writeText(source.textContent); copied = true; }
    catch {
      const selection = getSelection(), range = document.createRange();
      range.selectNodeContents(source); selection.removeAllRanges(); selection.addRange(range);
      try { copied = document.execCommand('copy'); } catch { /* retain selection */ }
    }
    const message = $('copy-status'); message.hidden = false;
    message.textContent = copied ? 'Copied to clipboard.' : 'Selected. Use your system copy shortcut.';
  });

  if (document.body.dataset.page === 'catalog') {
    const {components,levels} = data.manifest;
    const byId = new Map(components.map(entry=>[entry.id,entry]));
    let selected, style = defaultStyle, view;
    const menu = new Map();
    function entryButton(entry) {
      const button = el('button',entry.name); button.type = 'button';
      button.addEventListener('click',()=>select(entry,true));
      return button;
    }
    for (const [i,level] of levels.entries()) {
      const section = document.createElement('section');
      section.append(el('h2',`0${i+1} / ${level}`));
      const list = document.createElement('ul');
      for (const entry of components.filter(e=>e.level===level)) {
        const item = document.createElement('li');
        const button = entryButton(entry); item.append(button); list.append(item); menu.set(entry.id,button);
      }
      section.append(list); $('catalog-nav').append(section);
    }
    function render() {
      const {input, variants} = examples[selected.example];
      const ids = Object.keys(variants), activeStyle = ids.includes(style)?style:ids[0];
      options($('style'),ids,id=>styles[id].name,activeStyle);
      $('style').disabled = ids.length < 2;
      const entry = variants[activeStyle];
      put('style-desc',ids.length > 1 ? styles[activeStyle].description : entry.projection ? 'Illustration fixture: the simulated bytes are fixed, not restyled.' : 'Style is recorded in the replay but not applied when a view is withheld.');
      $('notebook-link').href = `notebook.html?case=${entry.id}&style=${activeStyle}`;
      const pinOnly = selected.id === 'pin' || selected.id === 'locate';
      const note = $('preview-note'); note.hidden = !pinOnly && !!entry.projection;
      note.textContent = pinOnly ? 'No source photograph is included in this fixture. Inspect the pin declaration below; this generated example does not allow pins.' : (entry.gaps[0] ?? 'No visual was supported by the passage.');
      view?.destroy(); view = null;
      if (entry.projection && !pinOnly) view = VisualAidExplorer.mount($('example-slot'),entry.projection,{style:activeStyle});
      const path = selected.pointer?.split('/').slice(1);
      const fragment = selected.fragment ?? (path?.[0] === 'brief' ? path.reduce((value,k)=>value[k],input) : path ? path.reduce((value,k)=>value[k],entry.declaration) : entry.declaration);
      wire('fragment',fragment);
      wire('full',pinOnly ? {pin:fragment,required:'Supply an admitted photo, basis, identifying claims and adaptation permission. This is not an executable photo replay.'} : {brief:input.brief,draft:entry.declaration});
      wire('style-wire',{theme:activeStyle,presentation:activeStyle,styleRevision:styles[activeStyle].revision,
        themeTokens:styles[activeStyle].theme,imageDirection:styles[activeStyle].imageDirection});
    }
    function select(entry, focus) {
      selected = entry;
      for (const [id,button] of menu) {
        if (id === entry.id) button.setAttribute('aria-current','true'); else button.removeAttribute('aria-current');
      }
      for (const [id,value] of Object.entries({level:entry.level,title:entry.name,summary:entry.summary,inputs:entry.inputs,accessibility:entry.accessibility,limits:entry.limits})) put(`entry-${id}`,value);
      if (entry.schema) $('entry-inputs').append(el('small',` Spec → #/$defs/${entry.schema}`));
      $('related').replaceChildren(el('span','Drill into'),...entry.related.map(id=>entryButton(byId.get(id))));
      render();
      if (focus) $('entry-title').focus();
    }
    $('style').addEventListener('change',()=>{style=$('style').value;render();});
    select(byId.get('object'),false);
    return;
  }

  const shelfKey = 'visualaid:explorer:chapter:v1';
  let selected, style, view, entry;
  const profile = $('profile'), offer = $('offer'), slot = $('example-slot'), switchButton = $('switch-style');
  const renderer = $('renderer'), client = globalThis.VisualAidA2ui;
  if (renderer && client) {
    const {dependencies} = data.client;
    put('client-version',`A2UI protocol ${client.version} · @a2ui/lit ${dependencies['@a2ui/lit'].version} · @a2ui/web_core ${dependencies['@a2ui/web_core'].version}`);
    wire('registrations',{catalogId:client.catalogId,components:client.registrations});
    put('a2ui-messages','Open VisualAid with the official client to process a surface.');
    put('a2ui-action','No action yet.');
  } else if (renderer) {
    renderer.value = 'direct';
    renderer.options[0].disabled = true;
    put('client-version','The bundled client did not load. Only the direct renderer is available.');
  }
  const isChapter = () => selected === 'workshop';
  const otherStyle = 'technical-plate';
  const proposed = () => profile.value === 'comparable' ? otherStyle : defaultStyle;
  function profileOffer() {
    switchButton.hidden = proposed() === style;
    switchButton.textContent = `Switch to ${styles[proposed()].name}`;
    const timing = profile.value === 'comparable' && data.recommendation === 'optional-on-demand' ? 'Reported comparable attempt: keep support on demand.' : 'Relevant evidence is unknown: offer support near the task.';
    put('profile-choice',`${timing} Suggested presentation: ${styles[proposed()].name}. This does not change the current view or assess mastery.`);
    $('support-cue').hidden = !isChapter() || !view || profile.value === 'comparable';
  }
  function setOpen(open,state) {
    if (view) { view.destroy(); view = undefined; }
    offer.setAttribute('aria-expanded',String(open)); offer.textContent = open ? 'Close VisualAid' : 'Open VisualAid';
    slot.hidden = !open;
    put('render-status','');
    if (open && renderer?.value==='a2ui') {
      const mounted = client.mount(slot,entry.projection,{style,state,
        onTraffic({messages,lastAction}) {
          wire('a2ui-messages',messages);
          if (lastAction) wire('a2ui-action',lastAction); else put('a2ui-action','No action on this surface yet.');
        },
        onReturn:()=> $('passage-title').focus()
      });
      view = mounted;
      mounted.ready.catch(()=>{
        if (view!==mounted) return;
        hiddenState = mounted.snapshot(); setOpen(false);
        put('render-status','A2UI could not open this view. Choose Direct VisualAid to try the existing renderer.');
      });
    } else if (open) {
      view = VisualAidExplorer.mount(slot,entry.projection,{style,...(state?{state}:{})});
      if (renderer) put('render-status','Direct comparison · same declaration and presentation; no A2UI messages processed here.');
    }
    $('support-cue').hidden = !isChapter() || !view || profile.value === 'comparable';
  }
  function render({open = false, state} = {}) {
    entry = examples[selected].variants[style];
    const preview = entry.origin.kind==='exploratory-preview';
    put('origin',preview?'Exploratory writer · not approved · human only':entry.origin.kind==='fixture'?'Fictional fixture · not an agent run':'External writer replay · host-reviewed');
    put('passage-title',entry.title); put('passage',entry.passage); put('question',entry.question);
    put('named-style',`${styles[style].name}${entry.projection?'':' (not applied)'}`); put('rationale',entry.declaration.rationale);
    put('writer-prompt',entry.writerPrompt); wire('declaration',entry.declaration);
    if (entry.projection) wire('bound-spec',entry.projection.spec); else put('bound-spec','No bound spec: the writer returned no-fit.');
    put('approval',preview ? `Run 454 exploratory output (not the designated writer route). No review or release · revision ${entry.preview.revision}.` :
      entry.origin.kind==='fixture' ? entry.approval.reviewer : `Review recorded by ${entry.approval.reviewer} · ${entry.origin.evidenceId} · receipt SHA-256 ${entry.origin.sha256}.`);
    $('chapter').hidden = !isChapter(); offer.hidden = !entry.projection;
    if (renderer) $('renderer-choice').hidden = !entry.projection;
    setOpen(open && !!entry.projection,state);
    if (isChapter()) profileOffer();
    const fallback = $('fallback'); fallback.hidden = !!entry.projection;
    if (!entry.projection) fallback.replaceChildren(el('h2','Keep the passage; withhold the visual.'),...entry.gaps.map(gap=>el('p',gap)),el('p',entry.declaration.rationale));
    if (selected === 'image') {
      fallback.hidden = false;
      fallback.replaceChildren(el('p','Optional illustration: the fixed, simulated image is not a live tool result and has no evaluated style match.'),el('p',`Without an authorized adapter: ${data.image.noRoute.fallback}`));
    }
  }
  let hiddenState, openWorkshop;
  function choose(id, preferred) {
    if (isChapter()) openWorkshop = {style,state:view?.snapshot() ?? hiddenState,open:!!view};
    selected = id;
    const {variants} = examples[id];
    const existing = isChapter() ? openWorkshop : null;
    style = existing?.style ?? (Object.hasOwn(variants,preferred) ? preferred : Object.keys(variants)[0]);
    hiddenState = existing?.state;
    put('chapter-status',''); render({open:existing?.open,state:hiddenState});
  }
  const first = data.notebookIds.includes(query.get('case')) ? query.get('case') : data.notebookIds[0];
  options($('case'),data.notebookIds,id=>Object.values(examples[id].variants)[0].title,first);
  $('case').addEventListener('change',()=>choose($('case').value));
  choose(first,query.get('style'));
  offer.addEventListener('click',()=>{
    if (view) {
      // Keep the draft in this open chapter even when the aid is temporarily closed.
      hiddenState = view.snapshot(); setOpen(false);
    } else setOpen(true,hiddenState);
  });
  renderer?.addEventListener('change',()=>{
    if (!view) return;
    hiddenState = view.snapshot() ?? hiddenState;
    setOpen(true,hiddenState);
  });
  $('support-cue').addEventListener('click',()=>slot.querySelector('.vax2-support summary')?.focus());
  profile.addEventListener('change',()=>{profileOffer();put('chapter-status','Profile changed. The current view and draft are unchanged.');});
  switchButton.addEventListener('click',()=>{
    const next = proposed(), state = view?.snapshot() ?? hiddenState;
    if (state && !VisualAidExplainerV2.validateState(examples[selected].variants[next].projection.spec,state).ok) {
      put('chapter-status','The suggested view does not match this draft. The existing view was kept.'); return;
    }
    const open = !!view; style = next; render({open,state});
    offer.focus(); put('chapter-status','View switched explicitly. The chapter draft is unchanged. Save again to retain this view on reopen.');
  });
  function readShelf() {
    const raw = sessionStorage.getItem(shelfKey);
    if (raw===null) return null;
    const saved = JSON.parse(raw);
    const variant = examples.workshop.variants[saved.style];
    if (saved.version!==1 || saved.id!=='workshop' || !Object.hasOwn(examples.workshop.variants,saved.style) ||
        saved.revision!==variant.projection.spec.revision || !VisualAidExplainerV2.validateState(variant.projection.spec,saved.state).ok) throw new Error('Saved draft does not match.');
    return saved;
  }
  $('save').addEventListener('click',()=>{
    const state = view?.snapshot() ?? hiddenState;
    if (!state) {put('chapter-status','Open the VisualAid before saving a chapter draft.');return;}
    try {
      readShelf(); // Refuse to overwrite a record this build cannot reopen.
      sessionStorage.setItem(shelfKey,JSON.stringify({version:1,id:'workshop',style,revision:entry.projection.spec.revision,state}));
      put('chapter-status','Chapter draft saved in this tab.');
    } catch { put('chapter-status','Could not save to this tab. The existing saved record was not changed.'); }
  });
  $('reopen').addEventListener('click',()=>{
    try {
      const saved = readShelf();
      if (!saved) {put('chapter-status','There is no saved chapter in this tab.');return;}
      if (view || hiddenState) {
        const current = view?.snapshot() ?? hiddenState;
        if (JSON.stringify(current)!==JSON.stringify(saved.state) || style!==saved.style) {
          put('chapter-status','This chapter has a different open draft or view. Save it first, or reload this page to reopen the saved chapter.'); return;
        }
      }
      style = saved.style; hiddenState = saved.state; render({open:true,state:saved.state});
      put('chapter-status','Saved draft and view reopened. A profile suggestion will not replace them.');
    } catch { put('chapter-status','Could not reopen the saved chapter. The record was not changed.'); }
  });
})();
