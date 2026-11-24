import { fields, byId, array, bool, get, def, text, one, requireAt, readJSON } from './validate.mjs';

export const needs = ['spatial','process','compare','trend','photo','illustrate','words','other'];
export const permission = ['allow','deny','unknown'];
const relationKinds = ['inside','above','separate','flow','linked'];
export function readBrief(input) {
  const b = readJSON(input);
  fields(b, ['version','id','title','objective','task','policy','claims','sources','entities','relationships'], ['datasets','supports','observation','selfReport'], '');
  requireAt(b.version === 2, '/version', 'Unsupported host brief version.', { code: 'unsupported-version' });
  def(b.id,'id','/id'); text(b.title,'/title',100); text(b.objective,'/objective');
  const t = b.task;
  fields(t, ['id','need','prompt','keep'], ['words','asset','dataset','imageMode','correspondence','reflection','assumptions','gaps','needs'], '/task');
  def(t.id,'id','/task/id'); one(t.need,needs,'/task/need'); text(t.prompt,'/task/prompt');
  const data = ['compare','trend'].includes(t.need), image = ['photo','illustrate'].includes(t.need);
  requireAt(Object.hasOwn(t,'asset') === image && Object.hasOwn(t,'dataset') === data, '/task', 'Declare the exact primary dataset or asset only for matching tasks.');
  if (image) def(t.asset,'id','/task/asset');
  if (t.imageMode !== undefined) { requireAt(t.need === 'photo', '/task/imageMode', 'Photo mode applies to real photographs only.'); one(t.imageMode,['plain','annotated','either'],'/task/imageMode'); }
  if (t.correspondence !== undefined) def(t.correspondence,'id','/task/correspondence');
  if (t.reflection !== undefined) text(t.reflection,'/task/reflection');
  for (const k of ['assumptions','gaps','needs']) if (t[k] !== undefined) { array(t[k],`/task/${k}`,8); t[k].forEach((v,i) => text(v,`/task/${k}/${i}`)); }
  fields(t.keep,['entities','relationships','claims'], [], '/task/keep');
  const bp = b.policy;
  fields(bp,['visuals','interaction','preferWords','observationConsent','followUp'],[],'/policy');
  for (const [k,v] of Object.entries(bp)) bool(v,`/policy/${k}`);
  // Don't project learner prose or attempt records, even when observation is permitted.
  let relevant = false, independent = false;
  if (bp.observationConsent && b.observation !== undefined) {
    const o = b.observation;
    fields(o,['task','conditions','outcome'],[],'/observation');
    def(o.task,'id','/observation/task');
    fields(o.conditions,['help','setup'],[],'/observation/conditions');
    one(o.conditions.help,['none','assisted','unknown'],'/observation/conditions/help');
    one(o.conditions.setup,['comparable','different','unknown'],'/observation/conditions/setup');
    one(o.outcome,['matched','did-not-match','unknown'],'/observation/outcome');
    relevant = o.task === t.id;
    independent = relevant && o.conditions.help === 'none' && o.conditions.setup === 'comparable' && o.outcome === 'matched';
  }
  if (b.selfReport !== undefined) text(b.selfReport,'/selfReport');
  const evidence = { basis: independent ? 'Reported matched unassisted attempt under comparable conditions.' : relevant ? 'Prior observation does not establish independent demonstration.' : 'Relevant attempt evidence is unknown, not evidence of low skill.', independent, selfReport: b.selfReport === undefined ? 'not-supplied' : 'separate-not-observation' };
  delete b.observation; delete b.selfReport; delete bp.observationConsent;
  for (const k of ['claims','sources','entities','relationships','datasets']) array(b[k] ?? (k === 'datasets' ? [] : null), `/${k}`, 64);
  const sources = byId(b.sources,'/sources'), claims = byId(b.claims,'/claims'), entities = byId(b.entities,'/entities'), relationships = byId(b.relationships,'/relationships'), datasets = byId(b.datasets ?? [],'/datasets');
  b.sources.forEach((s,i) => {
    const p = `/sources/${i}`;
    fields(s,['id','status','label','locator','revision'], ['url'],p);
    one(s.status,['checked','unverified','withdrawn'],`${p}/status`); text(s.label,`${p}/label`); text(s.locator,`${p}/locator`); text(s.revision,`${p}/revision`);
    if (s.url !== undefined) {
      text(s.url,`${p}/url`); let u; try { u = new URL(s.url); } catch { /* diagnostic below */ }
      requireAt(u?.protocol === 'https:' && u.href === s.url && !u.username && !u.password, `${p}/url`, 'Only canonical HTTPS citation links are supported.');
    }
  });
  const refs = (values,map,p,kind) => { def(values,'ids',p); values.forEach((x,i) => get(map,x,`${p}/${i}`,kind)); };
  b.claims.forEach((c,i) => {
    const p = `/claims/${i}`; fields(c,['id','text','scope','sources','modelInput'],[],p);
    text(c.text,`${p}/text`); one(c.scope,['source-backed','illustrative'],`${p}/scope`); one(c.modelInput,permission,`${p}/modelInput`);
    refs(c.sources,sources,`${p}/sources`,'source'); requireAt(c.scope !== 'source-backed' || c.sources.length,`${p}/sources`,'Source-backed claims need an admitted reference.');
  });
  b.entities.forEach((e,i) => {
    const p = `/entities/${i}`; fields(e,['id','label','description'],[],p);
    const label = get(claims,e.label,`${p}/label`,'claim'); text(label.text,`${p}/label`,48);
    get(claims,e.description,`${p}/description`,'claim');
  });
  b.relationships.forEach((r,i) => {
    const p = `/relationships/${i}`; fields(r,['id','kind','from','to','claim'],[],p);
    one(r.kind,relationKinds,`${p}/kind`); get(entities,r.from,`${p}/from`,'entity'); get(entities,r.to,`${p}/to`,'entity');
    requireAt(r.from !== r.to,`${p}/to`,'Use distinct entities for a relation. Cycles can use multiple directed relationships.'); get(claims,r.claim,`${p}/claim`,'claim');
  });
  (b.datasets ?? []).forEach((d,i) => {
    const p = `/datasets/${i}`; fields(d,['id','claim','kind','x','y','rows'],[],p);
    get(claims,d.claim,`${p}/claim`,'claim'); one(d.kind,['category','numeric'],`${p}/kind`);
    for (const axis of ['x','y']) {
      const at = `${p}/${axis}`, a = d[axis], unit = axis === 'y' || d.kind === 'numeric';
      fields(a,unit ? ['label','unit'] : ['label'],[],at); text(a.label,`${at}/label`,48);
      if (unit) requireAt(typeof a.unit === 'string' && /^[\p{L}°%$1][\p{L}\d °%$·/^²³-]{0,15}$/u.test(a.unit),`${at}/unit`,'Use explicit units (1 for dimensionless).');
    }
    array(d.rows,`${p}/rows`,16,2);
    const number = n => Number.isFinite(n) && Math.abs(n) <= 1e6 && Math.round(n*1e6)/1e6 === n;
    d.rows.forEach((r,j) => {
      const at = `${p}/rows/${j}`;
      fields(r,d.kind === 'numeric' ? ['x','y'] : ['entity','y'],d.kind === 'numeric' ? ['entity'] : [],at);
      if (r.entity !== undefined) get(entities,r.entity,`${at}/entity`,'entity');
      if (d.kind === 'numeric') requireAt(number(r.x) && (!j || r.x > d.rows[j-1].x),`${at}/x`,'Numeric x positions must be finite, precise to six decimals, strictly increasing and unique.');
      requireAt(number(r.y),`${at}/y`,'Use a finite number precise to six decimals.');
    });
    const ids = d.rows.map(r => r.entity).filter(Boolean);
    requireAt(new Set(ids).size === ids.length && new Set(ids.map(id => claims.get(entities.get(id).label).text)).size === ids.length,`${p}/rows`,'Chart categories and linked row labels must be distinct.');
  });
  refs(t.keep.entities,entities,'/task/keep/entities','entity'); refs(t.keep.relationships,relationships,'/task/keep/relationships','relationship'); refs(t.keep.claims,claims,'/task/keep/claims','claim');
  if (data) get(datasets,t.dataset,'/task/dataset','dataset');
  if (t.words !== undefined) { refs(t.words,claims,'/task/words','claim'); requireAt(t.words.length > 0,'/task/words','Supply at least one textual alternative claim.'); }
  if (t.correspondence !== undefined) get(claims,t.correspondence,'/task/correspondence','claim');
  if (b.supports !== undefined) {
    fields(b.supports,[],['hint','example','detail'],'/supports');
    for (const [k,v] of Object.entries(b.supports)) get(claims,v,`/supports/${k}`,'claim');
  }
  return { b, evidence, sources, claims, entities, relationships, datasets };
}
