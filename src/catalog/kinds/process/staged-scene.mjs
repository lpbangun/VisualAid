import { identifier, items, list, object, requireAt } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { sequenceSchema } from '../../reference/sequence.mjs';
import { checkSequence, describe, distinctNames, edgeText, lesson, orderedLesson, sequenceOf } from '../../lib/process/evidence.mjs';
import { arrow, bdi, block, path, text, visualStyles } from '../../lib/process/visual.mjs';
import { diagram, link, part, stylesFor, svgPlot } from '../../lib/process/inspection.mjs';
import { widthOf } from '../../lib/quantity/chart.mjs';
import { canalLock, canalStyles } from '../../lib/process/canal-lock.mjs';

export const id = 'staged-scene';
const integer = (minimum, maximum) => ({ type: 'integer', minimum, maximum });
export const schema = object({
  parts: list(object({ entity: identifier, shape: { type: 'string', enum: ['rect', 'ellipse', 'diamond', 'channel'] }, x: integer(8, 438), y: integer(8, 228), width: integer(34, 464), height: integer(24, 244), firstStage: { ...integer(1, 12), description:'First visible stage (one-based); the part stays visible afterward.' } }, ['entity','shape','x','y','width','height']), 2, 12),
  relations: list(identifier, 0, 20),
  order: { ...sequenceSchema, description: 'Stage entities supply labels and notes. Links are directed from each stage to the next.' },
  focus: { ...list(list(identifier, 0, 12), 2, 12, false), description: 'One set of emphasized scene entity IDs per stage.' },
  lock: { ...object({ lower: identifier, chamber: identifier, upper: identifier, boat: identifier, lowerGate: identifier, upperGate: identifier }),
    description: 'Optional canal-lock profile. Three ordered stages illustrate approach at the lower level, filling and exit at the upper level.' },
}, ['parts','relations','order','focus']);

export function compile(fields, ctx) {
  const seen = new Set();
  const parts = fields.parts.map(({ entity, shape, x, y, width, height, firstStage }, i) => {
    const at = `/fields/parts/${i}`;
    requireAt(x + width <= 472 && y + height <= 252, at, 'Fit the entire shape inside the 480 × 260 scene with an 8-unit margin.', { code: 'scene-bounds' });
    requireAt(!seen.has(entity), `${at}/entity`, 'Give each part a single stable position.'); seen.add(entity);
    return { ...ctx.entity(entity, `${at}/entity`), shape, x, y, width, height, ...(firstStage>1?{firstStage}:{}) };
  });
  distinctNames(parts, '/fields/parts');
  const byId = new Map(parts.map(p => [p.id, p]));
  const relations = fields.relations.map((id, i) => {
    const at = `/fields/relations/${i}`, r = ctx.relation(id, at);
    const a = byId.get(r.from), b = byId.get(r.to);
    requireAt(a && b, at, 'Both endpoints must occur in the same picture.', { code: 'scene-endpoint' });
    const apart = a.x + a.width < b.x || b.x + b.width < a.x || a.y + a.height < b.y || b.y + b.height < a.y;
    const inside = b.shape === 'rect' && a.x > b.x && a.y > b.y && a.x + a.width < b.x + b.width && a.y + a.height < b.y + b.height;
    requireAt(r.kind === 'inside' ? inside : r.kind === 'above' ? a.y + a.height <= b.y : apart, at,
      'Place contained parts inside a rectangle, upper parts entirely above lower ones, and leave space between linked parts.', { code: 'scene-geometry' });
    return r;
  });
  const { spec } = checkSequence(fields.order, ctx, '/fields/order');
  distinctNames(spec.steps, '/fields/order/sequence');
  requireAt(fields.focus.length === spec.steps.length, '/fields/focus', 'Supply one focus set per stage in order.');
  for (const [i,p] of parts.entries()) {
    requireAt((p.firstStage??1)<=spec.steps.length, `/fields/parts/${i}/firstStage`, 'Choose a stage in this scene.');
    requireAt(!fields.lock || !p.firstStage, `/fields/parts/${i}/firstStage`, 'The canal-lock profile needs its channels visible from the start.');
  }
  const sets = new Set();
  const stages = spec.steps.map((step, i) => {
    const focus = fields.focus[i], arrivals=parts.filter(p=>p.firstStage===i+1);
    const key = `${[...focus].sort().join('/')}:${parts.filter(p=>(p.firstStage??1)<=i+1).length}`;
    requireAt(parts.some(p=>(p.firstStage??1)<=i+1), `/fields/focus/${i}`, 'Keep at least one scene part visible.');
    requireAt(!sets.has(key) && (!i || focus.length || arrivals.length), `/fields/focus/${i}`, 'Change the focus or introduce a part in this stage.', { code: 'no-op-stage' });
    focus.forEach((part, j) => requireAt(seen.has(part) && (byId.get(part).firstStage??1)<=i+1, `/fields/focus/${i}/${j}`, 'Emphasize a part already visible in this stage.'));
    sets.add(key);
    return { ...step, focus, focusLabels: focus.map(id => byId.get(id).label), ...(arrivals.length?{arrivals:arrivals.map(p=>p.label)}:{}) };
  });
  let lock;
  if (fields.lock) {
    const { lower, chamber, upper } = fields.lock;
    requireAt(stages.length===3 && new Set(Object.values(fields.lock)).size===6 && [lower,chamber,upper].every(id=>byId.get(id)?.shape==='channel'), '/fields/lock', 'Bind three distinct channels, a boat and two gates, with three ordered stages.');
    lock={lower,chamber,upper};
    for(const key of ['boat','lowerGate','upperGate']) lock[key]=ctx.entity(fields.lock[key],`/fields/lock/${key}`);
  }
  const alt = [items([...parts,...(lock?[lock.boat,lock.lowerGate,lock.upperGate]:[])].map(describe), false), ...(relations.length ? [items(relations.map(edgeText), false)] : []),
    items(stages.map((s, i) => `${describe(s)}${lock?'':s.focus.length ? ` Focus: ${s.focusLabels.join(', ')}.` : ''}${s.arrivals ? ` Now visible: ${s.arrivals.join(', ')}.` : ''}${spec.edges[i] ? ` ${spec.edges[i]}` : ''}`))];
  return { spec: { parts, relations, stages, ...(lock?{lock}:{}) }, alt, diagnostics: [] };
}
export const fallback = ({ order }) => order;

const center = p => [p.x + p.width / 2, p.y + p.height / 2];
function endpoint(p, dx, dy) {
  const [x, y] = center(p), ax = 2 * Math.abs(dx) / p.width, ay = 2 * Math.abs(dy) / p.height;
  const extent = p.shape === 'ellipse' ? Math.hypot(ax, ay) : p.shape === 'diamond' ? ax + ay : Math.max(ax, ay);
  return [x + dx / extent, y + dy / extent];
}
function shape(p) {
  const [x, y] = center(p);
  if (p.shape === 'rect') return block(p.x, p.y, p.width, p.height, 'p-part', 5);
  if (p.shape === 'channel') {
    const right = p.x + p.width, base = p.y + p.height, half = p.width / 4, wave = p.y + 5;
    return path(`M ${p.x} ${p.y} V ${base} H ${right} V ${p.y}`, 'p-part') +
      path(`M ${p.x} ${wave} q ${half / 2} -5 ${half} 0 t ${half} 0 t ${half} 0 t ${half} 0`, 'p-quiet');
  }
  if (p.shape === 'diamond') return path(`M ${p.x} ${y} L ${x} ${p.y} L ${p.x + p.width} ${y} L ${x} ${p.y + p.height} Z`, 'p-part');
  return `<ellipse class="p-part" cx="${x}" cy="${y}" rx="${p.width / 2}" ry="${p.height / 2}"/>`;
}
import { inspectPart } from '../../lib/inspect.mjs';
import { operandEdge, relationNotes, relationOperand, relationPart } from '../../lib/relation-drawing.mjs';

export function render({ parts, relations, stages, lock, relationMarks }) {
  const get = new Map(parts.map(p => [p.id, p]));
  const tips = [];
  const reveal = first => first>1 ? ` data-scene-reveal="${first}" hidden` : '';
  const hiddenUntil = (markup, first) => first>1 ? markup.replace(/^<[^\s>]+/,tag=>tag+reveal(first)) : markup;
  const connectors = relations.filter(r => ['flow','linked'].includes(r.kind)).map((r,i) => {
    const a=get.get(r.from),b=get.get(r.to),[x,y]=center(a),[tx,ty]=center(b),dx=tx-x,dy=ty-y;
    const [sx,sy]=endpoint(a,dx,dy),[ex,ey]=endpoint(b,-dx,-dy),key=`connect-${i}`;
    const first=Math.max(a.firstStage??1,b.firstStage??1);
    if (r.kind==='flow') tips.push(`<g ${link(key)}${reveal(first)}>${arrow(ex,ey,dx,dy,'p-connector-tip')}</g>`);
    return hiddenUntil(part(`<path class="p-connector" data-va-hue="blue" d="M ${sx} ${sy} L ${ex} ${ey}"${r.kind==='linked'?' stroke-dasharray="6 4"':''}/>`,key,`${a.label} ${r.kind==='flow'?'→':'—'} ${b.label}`,[['',r.text]],{x:(sx+ex)/2,y:(sy+ey)/2,route:[[sx,sy],[ex,ey]],order:parts.length+i,readoutOnly:true}),first);
  }).join('');
  const keyed = [];
  const drawings = [...parts].sort((a,b)=>b.width*b.height-a.width*a.height).map(p=>{
    const [x,y]=center(p),i=parts.indexOf(p),contains=relations.some(r=>r.kind==='inside'&&r.to===p.id);
    const available=p.width*(p.shape==='diamond'?.60:p.shape==='ellipse'?.82:.93)-4;
    const words=p.label.split(' ');
    const wrap=words.slice(1).map((_,j)=>[words.slice(0,j+1).join(' '),words.slice(j+1).join(' ')]);
    const labels=contains ? [i+1] : [[p.label],...wrap].find(lines=>lines.every(line=>widthOf(line,17)<=available)) ?? [i+1];
    const lines = labels.length>1 && p.height<53 ? [i+1]:labels;
    if (typeof lines[0] === 'number') keyed.push(p);
    const [dotX,dotY] = p.shape==='box' ? [p.x+8,p.y+8] : [x,p.y+8];
    const marker=`<circle class="p-active-dot" cx="${dotX}" cy="${dotY}" r="3.5" aria-hidden="true" pointer-events="none"/>`;
    const geometry=shape(p).replace(/^<[a-z]+/,tag=>`${tag} data-va-ring-under${p.shape==='diamond'?' data-va-ring-expand':''}`);
    return `<g data-scene-part="${p.id}"${reveal(p.firstStage)}${stages[0].focus.includes(p.id)?' class="p-active"':''}>${part(geometry,p.id,p.label,[['',p.description]],{x,y,order:i,readoutOnly:true})}<g ${link(p.id)}>${lines.map((label,j)=>text(x,(contains?p.y+13:y)+(j-(lines.length-1)/2)*25,String(label),'p-direct')).join('')}</g>${marker}</g>`;
  }).join('');
  // Keep the authored coordinate system (including inspector anchors) while
  // trimming unused rows. Both the crop and its clearance stay fixed by stage.
  const top = Math.max(0, Math.min(...parts.map(p => p.y)) - 22);
  const bottom = Math.min(260, Math.max(...parts.map(p => p.y + p.height)) + 22);
  const renderScene=`<svg ${svgPlot} class="p-figure" viewBox="0 ${top} 480 ${bottom-top}" aria-hidden="true">${connectors}${drawings}<g data-va-arrowheads>${tips.join('')}</g></svg>`;
  const controls=`<div class="p-stage-deck" data-scene-navigation hidden><button type="button" aria-label="← Previous">←</button><select data-scene-control aria-label="Stage">${stages.map(({label},i)=>`<option value="${i}">${escape(label)}</option>`).join('')}</select><button type="button" aria-label="Next →">→</button></div>`;
  const frames=lock?stages.map((_,i)=>`<div data-canal-stage="${i}"${i?' hidden':''}>${canalLock(lock,parts,i)}</div>`).join(''):renderScene;
  const keys=lock||!keyed.length?'':`<ul class="diagram-key" aria-label="Scene parts">${keyed.map(p=>`<li class="diagram-key-row" ${link(p.id)}${reveal(p.firstStage)}><strong>${parts.indexOf(p)+1}</strong> ${bdi(p.label)}</li>`).join('')}</ul>`;
  return controls+diagram(frames+`<div data-va-tip-lane></div>`+keys+`<ol class="p-scene-static" data-scene-static>${stages.map(s=>`<li><strong>${bdi(s.label)}</strong> — ${bdi(s.description)}${s.arrivals?` Now visible: ${bdi(s.arrivals.join(', '))}.`:''}</li>`).join('')}</ol>
    ${relationMarks?.length?`<ol class="va-rel-stage-strip" aria-label="Stage transitions">${stages.map((s,i)=>{
      const marks=relationOperand(relationMarks,i);
      const exits=marks.filter(r=>r.type==='cause'&&r.a.row===i+1);
      return `<li${i?'':' aria-current="step"'}><span ${inspectPart({name:s.label,hue:'blue',rows:[['',s.description]],readoutOnly:true})}${operandEdge(marks)}>${bdi(s.label)}</span>${exits.map(r=>`<span class="va-rel-transition">${relationPart(r)}</span>`).join('')}</li>`;
    }).join('')}</ol>${relationNotes(relationMarks.filter(r=>r.type!=='cause'))}`:''}<div class="p-scene-note" data-scene-note data-va-axis-label aria-live="polite" hidden><strong></strong><p></p></div>`, 'Inspect the scene parts', 'p-scene-diagram');
}
export function mount(root, spec, runtime) {
  const control = root.querySelector('[data-scene-control]');
  const selected = () => control.selectedIndex;
  const note = root.querySelector('[data-scene-note]'), summary = root.querySelector('[data-scene-static]');
  const navigation = root.querySelector('[data-scene-navigation]');
  const [previous, next] = navigation.querySelectorAll('button');
  const parts = Array.from(root.querySelectorAll('[data-scene-part]'));
  const frames = [...root.querySelectorAll('[data-canal-stage]')];
  const reveals = [...root.querySelectorAll('[data-scene-reveal]')];
  if (!control.options.length || !note || !summary) throw new TypeError('Missing staged scene markup or data.');
  const [label, description] = note.children;
  function show() {
    const i = selected(), stage = spec.stages[i];
    if (!stage) return;
    root.querySelector('[data-va-inspection]').dispatchEvent(new root.ownerDocument.defaultView.Event('va-inspection-reset'));
    parts.forEach(part => part.classList.toggle('p-active', stage.focus.includes(part.dataset.scenePart)));
    frames.forEach((frame,i)=>{frame.hidden=i!==selected();});
    reveals.forEach(el=>el.toggleAttribute('hidden',Number(el.dataset.sceneReveal)>i+1));
    previous.disabled = i === 0;
    next.disabled = i === spec.stages.length - 1;
    root.querySelectorAll('.va-rel-stage-strip li').forEach((el,j)=>j===i?el.setAttribute('aria-current','step'):el.removeAttribute('aria-current'));
    label.textContent = stage.label;
    description.textContent = stage.description+(stage.arrivals?` Now visible: ${stage.arrivals.join(', ')}.`:'');
  }
  const move = delta => {
    control.selectedIndex = Math.max(0, Math.min(spec.stages.length - 1, selected() + delta));
    show();
    if ((delta < 0 ? previous : next).disabled) control.focus();
  };
  const back = () => move(-1), advance = () => move(1);
  control.selectedIndex = 0;
  show(); summary.hidden = true; note.hidden = false; navigation.hidden = false;
  const dispose = runtime?.mountKind('flow',root,null);
  control.addEventListener('change', show);
  previous.addEventListener('click', back); next.addEventListener('click', advance);
  return () => {
    dispose?.();
    control.removeEventListener('change', show);
    control.selectedIndex = 0; show();
    previous.removeEventListener('click', back); next.removeEventListener('click', advance);
    summary.hidden = false; note.hidden = true; navigation.hidden = true;
    previous.disabled = next.disabled = false;
    for (const child of note.children) child.textContent = '';
  };
}
export const styles = stylesFor(id) + canalStyles + visualStyles(id, `
& .p-scene-diagram, & .p-stage-deck { max-inline-size: 36rem; margin-inline:auto; }
& .p-figure { max-inline-size: 31rem; }
& [data-scene-reveal][hidden] { display:none; }
& .p-figure.canal-lock { max-inline-size: 28rem; }
& .p-figure .p-direct { font: 600 19px var(--va-sans); }
@media (min-width: 600px) { & .p-figure .p-direct { font-size:17px; } }
& .p-connector { fill:none; stroke:var(--va-blue-ink); stroke-width:2; stroke-linecap:round; vector-effect:non-scaling-stroke; pointer-events:stroke; }
& .p-connector-tip { fill:var(--va-blue-ink); }
& .p-stage-deck { display:grid; grid-template-columns:36px minmax(0,1fr) 36px; align-items:center; gap:8px; padding-block-end:10px; }
& .p-stage-deck :is(button, select) { min-block-size:36px; min-inline-size:0; border-radius:6px; border:1px solid var(--va-rule); padding-inline:6px; background:var(--va-paper); color:var(--va-ink); font:14px/1.35 var(--va-sans); }
& .p-part { fill: var(--va-paper-2); stroke: var(--va-rule); stroke-width: 1.7; stroke-linejoin: round; transition: fill 180ms ease; }
@media (prefers-reduced-motion: reduce) { & .p-part { transition: none; } }
& .p-active .p-part { fill: var(--va-hue-tint); stroke: var(--va-hue-mark); stroke-width: 3.2; }
& .p-active-dot { display:none; fill:var(--va-blue-mark); }
& .p-active .p-active-dot { display:block; }
& .p-scene-note { border-inline-start: 3px solid var(--va-blue-mark); padding: 8px 10px; margin-block: 5px 0; min-block-size:5em; background:var(--va-paper); }
& .p-scene-note strong { font-weight:650; color:var(--va-blue-ink); }
& .p-scene-note > p { margin-block: .15rem; }
@media (forced-colors: active) {
  & .p-part, & .p-active .p-part { fill: var(--va-paper); stroke: currentColor; }
  & .p-connector { stroke:currentColor; }
  & .p-connector-tip { fill:currentColor; }
  & .p-scene-note { border-color: currentColor; }
}
`);

function example(level, caption, prompt, parts, relations, steps, moves, focus, lock) {
  const order = Object.keys(steps), links = orderedLesson(order, moves);
  return lesson(id, level, { caption, prompt, parts: { ...Object.fromEntries(Object.entries(parts).map(([name, [label, note]]) => [name, [label, note]])), ...steps, ...(lock?{ vessel:['Boat','The same boat travels uphill with the water.'], 'lower-gate':['Lower gate','This gate separates the lower reach from the chamber.'], 'upper-gate':['Upper gate','This gate separates the upper reach from the chamber.'] }: {}) }, links: [...relations, ...links],
    fields: { parts: Object.entries(parts).map(([entity, [, , shape, x, y, width, height]]) => ({ entity, shape, x, y, width, height })),
      relations: relations.map(([id]) => id), order: sequenceOf(order, links), focus, ...(lock?{lock}:{}) } });
}
export const examples = [
  example('introductory', 'Moving a boat through a canal lock', 'Keep the canal layout fixed and trace which area matters in each step of going uphill.', {
    lower: ['Lower reach', 'The approach has the lower water level.', 'channel', 18, 151, 112, 56],
    lock: ['Lock chamber', 'Water in the chamber can be raised or lowered.', 'channel', 181, 108, 124, 86],
    upper: ['Upper reach', 'The exit has the higher water level.', 'channel', 354, 62, 109, 56],
  }, [['enter','lower','lock','A boat enters the chamber at the lower level.'], ['exit','lock','upper','A boat leaves toward the upper reach after the chamber fills.']], {
    approach: ['Approach', 'The boat approaches from the lower reach. The chamber matches its level, the lower gate is open and the upper gate is closed.'],
    lift: ['Raise', 'Both gates are closed while the chamber fills and the boat rises with the water.'],
    leave: ['Leave', 'The lower gate stays closed. Once the levels match, the upper gate opens and the boat enters the upper reach.'],
  }, ['The boat enters before filling begins.', 'The boat leaves only after filling.'], [['lower'], ['lock'], ['upper']],
  { lower:'lower',chamber:'lock',upper:'upper',boat:'vessel',lowerGate:'lower-gate',upperGate:'upper-gate' }),
  example('advanced', 'A feedback loop holds a tank near its setpoint', 'Use the same layout in every stage to distinguish the water path from the measurement and control loop.', {
    reservoir: ['Process tank', 'The tank level is the controlled quantity.', 'rect', 316, 31, 145, 92], inlet: ['Inlet valve', 'Opening the valve increases inflow.', 'diamond', 140, 46, 112, 88],
    sensor: ['Level sensor', 'The transmitter measures the tank level.', 'ellipse', 327, 177, 126, 65], controller: ['Controller', 'The controller compares measured level with the setpoint.', 'rect', 130, 176, 131, 61],
    supply: ['Supply', 'Feed is available upstream of the valve.', 'rect', 10, 67, 78, 46],
  }, [['supply-valve','supply','inlet','Feed reaches the inlet valve.'], ['water-path','inlet','reservoir','Water entering through the valve raises the level.'],
    ['measure','reservoir','sensor','The current level is transmitted by the sensor.'], ['report','sensor','controller','The transmitter sends the level reading to the controller.'],
    ['command','controller','inlet','The controller commands a change in valve opening.']], {
    dip: ['Load changes', 'Increased withdrawal lowers the tank level.'], read: ['Measure the dip', 'The measured level falls below the setpoint.'],
    correct: ['Correct the error', 'The controller calls for more inflow and the valve opens further.'], settle: ['Return toward setpoint', 'With greater inflow, the tank level moves back toward the setpoint.'],
  }, ['The transmitter reports the falling level.', 'The controller acts on the measured error.', 'The inflow change acts on the tank.'], [['reservoir'], ['sensor'], ['controller','inlet'], ['inlet','reservoir']]),
];
