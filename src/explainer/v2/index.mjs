import { readBrief } from './brief.mjs';
import { readAssets, compileImage, metadata } from './images.mjs';
import { compileScene } from './scene.mjs';
import { canonical, schema, hash, freeze, readDraft, readJSON, get, def, byId, path, fields, requireAt, Diagnostic, text } from './validate.mjs';

export { prepareIllustration, acquireIllustration, reviewIllustration } from './images.mjs';
export { schema as proposalSchema };
export const version = 2;
export const assets = freeze(Object.fromEntries(Object.entries({runtime:'./runtime.js',store:'./store.cjs',style:'./style.css',schema:'./proposal.schema.json'}).map(([k,p]) => [k,new URL(p,import.meta.url).href])));
export { readStored, writeStored } from './store.cjs';
export const catalog = freeze({ version, compiler:'visualaid-2.0',
  forms:{
    spatial:'Use scene when containment, position or crossings matter. Bind every important object and relation. Draw topology, not invented dimensions.',
    process:'Use scene with directed flow relationships for tracing, branching, convergence or feedback. Crossings are not joins; use a shared object/port only if the evidence says they join.',
    compare:'Use chart/bars for categories sharing a quantity and unit; it always includes zero. Encode exact approved rows and offer the table.',
    trend:'Use chart/line for ordered quantitative x; x spacing is proportional. Line segments are guides between supplied values, not evidence between samples.',
    photo:'Use image for real appearance. Only add pins when locating features improves the task. Bind coordinates to the exact admitted raster. Display does not grant adaptation or ingestion.',
    illustrate:'Use a host-reviewed, labeled fictional illustration only for an imagination task, never as a photograph or evidence.',
    words:'Use mode words if the host has provided a suitable alternative. Use no-fit if the task is unsupported, key evidence is missing, or a drawing would mislead.' },
  composition:'Views may share exact entity IDs. Stages focus on named entities and relationships without removing context. Use direct labels, line styles and equivalent text in addition to color.',
  review:'Mechanical checks do not establish scientific truth, physical pixel fit, source fit, instructional validity or learner transfer.',
  events:['stage','follow-up'], schema:'@visualaid/core/explainer/v2/proposal.schema.json' });
const themeKeys = ['paper','ink','neutral','primary','secondary','tertiary'];
const builtinThemes = {
  atlas:{ paper:'#ffffff',ink:'#222335',neutral:'#46526b',primary:'#204d75',secondary:'#a23e2a',tertiary:'#5b427e' },
  mineral:{ paper:'#fbfaf7',ink:'#1f2c29',neutral:'#565b63',primary:'#085b58',secondary:'#795023',tertiary:'#604080' },
};
function luminance(hex) {
  const c = [1,3,5].map(i => parseInt(hex.slice(i,i+2),16)/255).map(x => x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4);
  return .2126*c[0]+.7152*c[1]+.0722*c[2];
}
function readThemes(input) {
  const t = readJSON(input, '/themes');
  fields(t,[],Object.keys(t ?? {}),'/themes');
  const all = new Map(Object.entries(builtinThemes));
  for (const [id,theme] of Object.entries(t)) {
    const p = `/themes/${id}`; def(id,'id',p);
    requireAt(!all.has(id),p,'Use a new theme ID instead of replacing a built-in.');
    fields(theme,themeKeys,[],p);
    for (const k of themeKeys) requireAt(typeof theme[k] === 'string' && /^#[0-9a-f]{6}$/i.test(theme[k]),`${p}/${k}`,'Expected a hex sRGB color.');
    requireAt(luminance(theme.paper) >= .86 && ['ink',...themeKeys.slice(2)].every(k => (luminance(theme.paper)+.05)/(luminance(theme[k])+.05) >= 4.5),p,
      'Use light neutral paper and 4.5:1 contrast for ink and marks against it.',{code:'contrast'});
    const [r,g,b] = [1,3,5].map(i=>parseInt(theme.paper.slice(i,i+2),16));
    requireAt(Math.max(r,g,b)-Math.min(r,g,b) <= 12,p + '/paper','Figure paper must be neutral; do not repurpose a warning surface.',{code:'surface-role'});
    all.set(id,theme);
  }
  return all;
}
const failResult = (e, extra = {}) => ({version,outcome:e.issue.severity === 'withheld' ? 'no-fit' : 'invalid',artifact:null,diagnostics:[e.issue],...extra});
const withhold = (code,at,message,repair) => { throw new Diagnostic(code,at,message,repair,'withheld'); };
const clone = structuredClone;
const validHash = x => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x);

export function createExplainerHost(input, {assets: rawAssets = [], themes: rawThemes = {}, extensions = []} = {}) {
  const {b,evidence,sources,claims,entities,relationships,datasets} = readBrief(input);
  const media = readAssets(rawAssets), themes = readThemes(rawThemes), registry = new Map();
  requireAt(Array.isArray(extensions) && extensions.length <= 16,'/extensions','Supply up to sixteen trusted extensions.');
  for (const [i,e] of extensions.entries()) {
    const p = `/extensions/${i}`;
    fields(e,['type','revision','guide','expand'],[],p);
    def(e.type,'id',`${p}/type`); def(e.revision,'id',`${p}/revision`); text(e.guide,`${p}/guide`);
    requireAt(/^x-[a-z][a-z0-9-]{0,43}$/.test(e.type) && !registry.has(e.type) && typeof e.expand === 'function',p,'Expected a unique, versioned trusted x-* expander.');
    registry.set(e.type,Object.freeze({...e}));
  }
  const hostKey = hash([b,[...media.values()].map(metadata).sort((a,b) => a.id.localeCompare(b.id))]);
  const compiled = new WeakMap(), released = new WeakMap();
  function discover() {
    return clone({ ...catalog, themes:Object.fromEntries(themes), extensions:[...registry.values()].map(({type,revision,guide}) => ({type,revision,guide})), proposalSchema:schema });
  }
  const checked = c => c.sources.every(s => sources.get(s).status === 'checked');
  const modelSafe = c => checked(c) && c.modelInput === 'allow';
  const modelImage = a => a?.status === 'admitted' && a.rights.modelIngestion.status === 'allow';
  const writerSources = values => [...new Set([...values].filter(modelSafe).flatMap(c=>c.sources))].map(id=>{
    const {locator,revision} = sources.get(id); return {id,locator,revision};
  });
  const writerAsset = ({id,kind,rights,status,basis}) => ({id,kind,status, permissions:Object.fromEntries(Object.entries(rights).map(([k,v])=>[k,v.status])),
    ...(basis ? {basis:{sha256:basis.sha256,width:basis.width,height:basis.height}} : {})});
  function authorBrief() {
    const safe = new Set([...claims.values()].filter(modelSafe).map(c => c.id));
    const es = b.entities.filter(e => safe.has(e.label) && safe.has(e.description));
    const ids = new Set(es.map(e => e.id));
    const summary = evidence.independent ? 'task-first' : 'optional-support-near-task';
    return clone({version,id:b.id,title:b.title,objective:b.objective,task:b.task,policy:b.policy,
      recommendation:{initial:summary,...evidence,uncertainty:'provisional',mastery:'not-assessed'},
      claims:b.claims.filter(c => safe.has(c.id)), withheldClaimIds:b.claims.filter(c => !safe.has(c.id)).map(c=>c.id),
      // Source bodies are never input. Stable locators help the host inspect a binding, not authorize new retrieval.
      sources:writerSources(claims.values()),
      entities:es,relationships:b.relationships.filter(r=>ids.has(r.from)&&ids.has(r.to)&&safe.has(r.claim)),
      datasets:[...datasets.values()].filter(d=>safe.has(d.claim)&&d.rows.every(r=>!r.entity||ids.has(r.entity))),
      supports:b.supports ? Object.fromEntries(Object.entries(b.supports).filter(([,id])=>safe.has(id))) : {},
      assets:[...media.values()].map(writerAsset) });
  }
  function authorImage(id) {
    const a = media.get(id);
    if (!modelImage(a)) return null;
    return {basis:clone(a.basis),bytes:Uint8Array.from(a.bytes)};
  }
  function compile(proposal, parent = null) {
    let receipt;
    try {
      const d = readDraft(proposal), t = b.task;
      requireAt(d.task === t.id,'/task','Draft does not target this learner task.',{code:'task-mismatch'});
      const when = d.mode === 'words' ? 'when-needed' : 'at-point-of-use';
      receipt = {compiler:catalog.compiler,uncertainty:'provisional',review:'source fit, pixels and instructional adequacy require host review',
        objective:b.objective,need:t.need,keep:clone(t.keep), rationale:d.rationale,gaps:clone(t.gaps ?? []),assumptions:clone(t.assumptions ?? []),
        timing:{when, ...evidence, support:evidence.independent ? 'optional-on-demand':'optional-near-task', mastery:'not-assessed'},hostControlsDisplay:true};
      if (d.mode === 'no-fit') return {version,outcome:'no-fit',artifact:null,diagnostics:[],receipt:{...receipt,timing:{...receipt.timing,when:'do-not-insert'}}};
      if (d.mode === 'visual' && (!b.policy.visuals || b.policy.preferWords || ['words','other'].includes(t.need))) withhold('no-visual-fit','/mode','Visuals are not eligible for this task/policy.','Choose words if the brief supplies an alternative, otherwise no-fit.');
      if (d.mode === 'words' && !t.words) withhold('no-words-fit','/mode','The host did not provide a words-only equivalent for this task.','Keep the lesson or return no-fit; do not substitute invented prose.');
      if (d.stages && !b.policy.interaction) withhold('interaction-denied','/stages','Host policy does not permit stage controls.','Provide a reviewed static view or choose no-fit.');
      if (d.followUp && !(b.policy.interaction && b.policy.followUp)) withhold('event-denied','/followUp','The host does not permit follow-up events.','Remove followUp.');
      const used = new Map(), usedMedia = new Set(), diagnostics = [];
      // Carry audience decisions from the binding point, before host values become
      // plain data. Validate and expand once, then materialize the two audiences.
      const tagged = new WeakMap(), redacted = [];
      const protect = (human,writer,detail) => {
        const cell = Object.freeze({}); tagged.set(cell,{human,writer,detail}); return cell;
      };
      const hostValue = node => tagged.has(node) ? tagged.get(node).human : node;
      function project(node,writer,at='') {
        const bound = tagged.get(node);
        if (bound) {
          if (writer && bound.detail) redacted.push({path:at,...bound.detail});
          return project(writer ? bound.writer : bound.human,writer,at);
        }
        if (Array.isArray(node)) return node.map((v,i)=>project(v,writer,path(at,i)));
        if (node && typeof node === 'object') return Object.fromEntries(Object.entries(node).map(([k,v])=>[k,project(v,writer,path(at,k))]));
        return node;
      }
      const bindingDetails = (c,at) => ({bindingPath:at,claim:c.id,reason:`model-input-${c.modelInput}`});
      const bind = {
        claim(id,at) {
          const c = get(claims,id,at,'claim');
          if (!checked(c)) withhold('source-unverified',at,'The claim depends on a source that is not checked.','Request source review or use a fitting checked claim.');
          used.set(id,c);
          return modelSafe(c) ? c.text : protect(c.text,`[Withheld: ${id}]`,bindingDetails(c,at));
        },
        entity(id,at) {
          const e = get(entities,id,at,'entity');
          return {id,label:bind.claim(e.label,at),description:bind.claim(e.description,at)};
        },
        relation(id,at) {
          const r = get(relationships,id,at,'relationship');
          return {...r,text:bind.claim(r.claim,at)};
        },
      };
      const theme = d.theme ?? 'atlas';
      get(themes,theme,'/theme','theme');
      byId(d.views ?? [],'/views');
      const expandedDrafts = [], extensionBindings = [];
      const boundViews = (d.views ?? []).map((original,i) => {
        let v = original, at = `/views/${i}`;
        if (v.type.startsWith('x-')) {
          const x = get(registry,v.type,`${at}/type`,'trusted extension');
          requireAt(v.revision === x.revision,`${at}/revision`,'Extension revision does not match.',{code:'extension-version'});
          let output;
          try { output = x.expand(freeze(clone(v.props)), Object.freeze({id:v.id})); }
          catch { throw new Diagnostic('extension-input',`${at}/props`,'Trusted extension rejected this input.','Use the extension guide and verify the supplied props.'); }
          at += '/$expanded';
          try { [v] = readDraft({version,task:d.task,mode:'visual',rationale:d.rationale,views:[output]}).views; }
          catch (e) { if (!(e instanceof Diagnostic)) throw e; throw new Diagnostic('extension-output',at + e.issue.path.replace(/^\/views\/0/,''),e.message,'The host extension must emit an ordinary v2 view with no free factual values.'); }
          requireAt(v.id === original.id && !v.type.startsWith('x-'),at,'Extension must return one ordinary view with the invoker ID.',{code:'extension-output'});
          extensionBindings.push({type:original.type,revision:x.revision,view:v.id});
        }
        expandedDrafts.push(v);
        if (v.type === 'scene') return compileScene(v,at,bind,diagnostics);
        if (v.type === 'image') {
          const image = compileImage(v,at,bind,media,usedMedia);
          // Manifest, credit, review and provider text have no writer clearance.
          return {...image,provenance:protect(image.provenance,null)};
        }
        const datasetPath = `${at}/dataset`, data = get(datasets,v.dataset,datasetPath,'dataset');
        requireAt(v.encoding === (data.kind === 'category' ? 'bars' : 'line'),`${at}/encoding`,'Encoding would change the meaning of the x axis.',{code:'encoding-mismatch'});
        const rows = data.rows.map(r => ({...r, object:r.entity ? bind.entity(r.entity,datasetPath) : null}));
        const base = {type:'chart',id:v.id,caption:bind.claim(v.caption,`${at}/caption`),title:bind.claim(data.claim,datasetPath),dataset:v.dataset,relationships:[]};
        const chart = {...base,encoding:v.encoding,x:data.x,y:data.y,rows,entities:rows.flatMap(r=>r.entity?[r.entity]:[])};
        const claim = claims.get(data.claim);
        // Do not model redacted quantities as zero or preserve axis/category data
        // from a dataset the writer cannot inspect.
        return modelSafe(claim) ? chart : protect(chart,{...base,entities:[],withheld:`model-input-${claim.modelInput}`});
      });
      const views = boundViews.map(hostValue);
      const words = d.mode === 'words' ? t.words.map((id,i)=>bind.claim(id,`/task/words/${i}`)) : [];
      const viewEntities = new Set(views.flatMap(v=>v.entities)), viewRelations = new Set(views.flatMap(v=>v.relationships));
      let correspondence = null;
      if (d.mode === 'visual') {
        const mode = t.imageMode ?? 'either';
        const primary = views.find(v => t.need === 'spatial' ? v.type==='scene' && v.relations.some(r=>['inside','above','separate','linked'].includes(r.kind)) :
          t.need === 'process' ? v.type==='scene' && v.relations.some(r=>r.kind==='flow') : ['compare','trend'].includes(t.need) ? v.dataset===t.dataset :
          v.asset===t.asset && (t.need==='illustrate' ? v.kind==='illustration' : v.kind==='photo' && (mode==='either' || (mode==='annotated') === !!v.pins.length)));
        if (!primary) withhold('task-form-mismatch','/views','No view meets the primary task requirement, dataset, or image mode.','Use the catalog to match the host task and exact primary bindings.');
        for (const [key,present] of [['entities',viewEntities],['relationships',viewRelations],['claims',used]]) t.keep[key].forEach((id,i) => {
          if (!present.has(id)) withhold('obligation-missing',`/task/keep/${key}/${i}`,`The visual does not represent required ${key} binding ${id}.`,'Bind it in a compatible view, or return no-fit.');
        });
        const shared = [...viewEntities].filter(id=>views.filter(v=>v.entities.includes(id)).length>1);
        if (t.correspondence || shared.length) {
          requireAt(t.correspondence && shared.length,'/task/correspondence','Linked views need shared entity IDs and a host correspondence claim.',{code:'missing-correspondence'});
          correspondence = {text:bind.claim(t.correspondence,'/task/correspondence'),entities:shared.map(id=>bind.entity(id,'/task/correspondence'))};
        }
      }
      byId(d.stages ?? [],'/stages');
      const stageFocus = new Set(), stageLabels = new Set();
      const stages = (d.stages ?? []).map((s,i) => {
        const at = `/stages/${i}`;
        const key = canonical([[...s.entities].sort(),[...s.relations].sort()]);
        requireAt(!stageFocus.has(key) && (i===0 || s.entities.length+s.relations.length>0),at,'Stages need different, meaningful targets; only the first stage can be an overview.',{code:'no-op-stage'});
        stageFocus.add(key);
        for (const [k,set] of [['entities',viewEntities],['relations',viewRelations]]) s[k].forEach((id,j) => requireAt(set.has(id),`${at}/${k}/${j}`,'Stage target does not appear in any view.',{code:'unknown-reference'}));
        const label = bind.claim(s.label,`${at}/label`);
        const humanLabel = hostValue(label);
        requireAt(!stageLabels.has(humanLabel),`${at}/label`,'Stage labels must be distinguishable.'); stageLabels.add(humanLabel);
        return {...s,label,note:bind.claim(s.note,`${at}/note`)};
      });
      const supports = {};
      for (const [key,id] of Object.entries(b.supports ?? {})) {
        try { supports[key] = bind.claim(id,`/supports/${key}`); }
        catch (e) { if (!(e instanceof Diagnostic) || e.issue.severity !== 'withheld') throw e; diagnostics.push({...e.issue, severity:'warning'}); }
      }
      const refs = [...new Set([...used.values()].flatMap(c=>c.sources))].map(id=>sources.get(id));
      const mediaMeta = [...usedMedia].map(id=>metadata(media.get(id)));
      const bindings = [...used.values()].map(({id,scope,sources})=>({id,scope,sources}));
      const {rationale:_,theme:__,views:___,...semantic} = d;
      const stateKey = `vax2-${hash([catalog.compiler,hostKey,semantic,expandedDrafts,extensionBindings])}`;
      const revision = hash([catalog.compiler,hostKey,parent,d,stateKey,themes.get(theme)]);
      const artifact = {version,id:b.id,revision,parent,stateKey,mode:d.mode,bindings,refs,assets:mediaMeta,extensionBindings};
      const spec = {version,revision,stateKey,mode:d.mode,title:b.title,objective:b.objective,prompt:t.prompt,theme:themes.get(theme),
        views:boundViews,words,stages,supports,refs:protect(refs,writerSources(used.values())),correspondence,reflect:b.policy.interaction ? t.reflection ?? null : null,followUp:!!d.followUp,
        illustrative:bindings.some(f=>f.scope==='illustrative'),assumptions:t.assumptions ?? [],gaps:t.gaps ?? []};
      const hostSpec = project(spec,false), writerSpec = project(spec,true);
      const warned = new Set();
      for (const {bindingPath,claim} of redacted) {
        const key = `${bindingPath}:${claim}`;
        if (warned.has(key)) continue;
        warned.add(key);
        diagnostics.push({code:'model-withheld-binding',path:bindingPath,severity:'warning',message:'A binding is not cleared for model input.',repair:'Review the full binding in the human-only preview.'});
      }
      const writerArtifact = {...artifact, refs:writerSpec.refs, bindings:bindings.filter(f=>modelSafe(claims.get(f.id))), assets:mediaMeta.map(writerAsset)};
      const result = clone({version,outcome:d.mode,artifact:writerArtifact,diagnostics,receipt:{...receipt,mechanics:{structure:'checked',references:'checked',geometry:views.some(v=>v.type==='scene'||v.type==='image')?'bounded; not pixel review':'not-applicable'},supports:Object.keys(supports)}});
      compiled.set(result,{artifact,spec:hostSpec,writerSpec,redacted,d,mediaIds:[...usedMedia]});
      return result;
    } catch (e) {
      if (!(e instanceof Diagnostic)) throw e;
      return failResult(e, receipt ? {receipt:{...receipt,timing:{...receipt.timing,when:'do-not-insert'}}} : {});
    }
  }
  function revise(current, baseRevision, proposal) {
    const previous = compiled.get(current) ?? released.get(current);
    if (!previous || previous.artifact.revision !== baseRevision) return failResult(new Diagnostic('stale-revision','/baseRevision','Base is not the current prepared revision.','Read the host’s latest revision and reapply the edit.'),{retained:previous?.artifact.revision ?? null});
    const next = compile(proposal,baseRevision);
    return next.artifact ? next : {...next,retained:baseRevision};
  }
  function render(entry) {
    const p = released.get(entry) ?? compiled.get(entry);
    requireAt(p,'','Render only a prepared preview or a host-approved release.',{code:'unprepared'});
    const phase = released.has(entry) ? 'released' : 'preview';
    const spec = clone({...p.spec, phase, followUp:phase==='released' && p.spec.followUp});
    return { audience:'host-only', spec, media:p.mediaIds.map(id=>projectMedia(media.get(id))) };
  }
  function projectMedia(a,writer=false) {
    const {id,basis:{mime,sha256}} = a;
    return {id,mime,sha256,...(writer && !modelImage(a) ? {withheld:`model-ingestion-${a.rights.modelIngestion.status}`} : {base64:a.bytes.toString('base64')})};
  }
  function authorPreview(entry) {
    const p = released.get(entry) ?? compiled.get(entry);
    requireAt(p?.writerSpec,'','Preview only a prepared writer projection from this host.',{code:'unprepared'});
    return clone({audience:'writer',spec:{...p.writerSpec,phase:'preview',followUp:false},redacted:p.redacted,
      media:p.mediaIds.map(id=>projectMedia(media.get(id),true))});
  }
  function approve(candidate, review) {
    const p = compiled.get(candidate);
    requireAt(p,'/revision','Approval needs a prepared candidate from this host.');
    const r = readJSON(review,'/review');
    fields(r,['revision','reviewer','sourceFit','pixels','instruction'],[],'/review');
    requireAt(r.revision===p.artifact.revision,'/review/revision','Review is stale.',{code:'stale-revision'});
    text(r.reviewer,'/review/reviewer',80);
    for (const k of ['sourceFit','instruction','pixels']) requireAt(r[k] === (k==='pixels' && p.artifact.mode==='words' ? 'not-applicable' : 'checked'),`/review/${k}`,'Record the required host review for this revision.');
    const release = clone({version,revision:p.artifact.revision,stateKey:p.artifact.stateKey,artifact:p.artifact});
    released.set(release,{...p,review:r}); return release;
  }
  function archive(release) {
    const p = released.get(release);
    requireAt(p,'','Archive only a host-approved release.');
    return clone({version,compiler:catalog.compiler,hostKey,parent:p.artifact.parent,revision:p.artifact.revision,stateKey:p.artifact.stateKey,draft:p.d,review:p.review,artifact:p.artifact});
  }
  function reopen(saved) {
    try {
      // The archive wraps a full bounded draft; validate the wrapper separately so the draft keeps its public limits.
      fields(saved,['version','compiler','hostKey','parent','revision','stateKey','draft','review','artifact'],[],'');
      const safe = Object.fromEntries(Reflect.ownKeys(saved).map(k=>{
        const d = Object.getOwnPropertyDescriptor(saved,k);
        requireAt(typeof k==='string' && d?.enumerable && Object.hasOwn(d,'value'),'','Expected JSON data properties.');
        return [k,d.value];
      }));
      const {draft,artifact,...rest} = safe, a = readJSON(rest);
      requireAt(a.version===version && a.compiler===catalog.compiler,'/version','Saved version is unsupported.',{code:'unsupported-version'});
      if (a.hostKey !== hostKey) withhold('host-evidence-changed','/hostKey','Evidence, source, asset, rights or task data changed. Old work was not replaced.','Recompile against current host inputs and review a new release; keep the old record.');
      requireAt(a.parent===null || validHash(a.parent),'/parent','Invalid parent revision.');
      const next = compile(draft,a.parent);
      if (!next.artifact) return {ok:false,diagnostics:next.diagnostics};
      const full = compiled.get(next).artifact;
      requireAt(full.revision===a.revision && full.stateKey===a.stateKey && canonical(full)===canonical(readJSON(artifact,'/artifact')),'/revision','Saved revision or provenance does not match recomputed bindings.',{code:'revision-mismatch'});
      return {ok:true,release:approve(next,a.review),diagnostics:next.diagnostics};
    } catch (e) { if (!(e instanceof Diagnostic)) throw e; return {ok:false,diagnostics:[e.issue]}; }
  }
  return Object.freeze({discover,authorBrief,authorImage,compile:proposal=>compile(proposal),revise,authorPreview,render,approve,archive,reopen});
}
