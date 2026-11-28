import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { acquireStyledIllustration, defaultStyle, styledIllustrationRequest, themes } from '@visualaid/core/explorer';
import { createExplainerHost } from '@visualaid/core/explainer/v2';
import { importReplay, inspectReplay } from '@visualaid/core/explorer/replay';

const lesson = async file => JSON.parse(await readFile(new URL(`../v2-host/${file}.json`,import.meta.url),'utf8'));
const claim = (id,text) => ({id,text,scope:'illustrative',sources:[],modelInput:'allow'});
const fixture = (id,passage,writerPrompt,wire) => ({id,origin:{kind:'fixture'},passage,writerPrompt,style:defaultStyle,...wire});
const policy = {visuals:true,interaction:true,preferWords:false,followUp:false,observationConsent:false};
const need = (id,title,objective,task,claims) => ({version:2,id,title,objective,task:{id,...task},policy,sources:[],claims,entities:[],relationships:[]});
function printCounts() {
  const id = 'printing', dataset = 'test-batch', labels = ['Leaf','Wave','Star'];
  const brief = need(id,'Compare a print-room batch','Compare counts in a common unit.',{
    need:'compare',dataset,prompt:'Which stamp made the most legible prints in this batch?',keep:{entities:[],relationships:[],claims:['table']}
  },[claim('table','Legible prints in one fictional test batch.'), ...labels.map((label,i) => claim(`label-${i}`,label))]);
  brief.entities = labels.map((_,i) => ({id:`stamp-${i}`,label:`label-${i}`,description:`label-${i}`}));
  brief.datasets = [{id:dataset,claim:'table',kind:'category',x:{label:'Stamp'},y:{label:'Legible prints',unit:'prints'},rows:[6,11,8].map((y,i)=>({entity:`stamp-${i}`,y}))}];
  const draft = {version:2,task:id,mode:'visual',theme:defaultStyle,rationale:'A shared zero baseline makes the three counts comparable. A value table preserves the exact fictional counts.',views:[{type:'chart',id:'stamp-counts',dataset,encoding:'bars',caption:'table'}]};
  return fixture(id,'At the Alder Print Room, a trial produced six legible Leaf prints, eleven legible Wave prints, and eight legible Star prints. Count each as one print. These are made-up values for one batch.','Using the fictional print-room counts as supplied, author a Field Notes view for comparing which stamp made the most legible prints. Preserve the unit and exact values.',{brief,draft});
}
function waterSamples() {
  const id = 'water', dataset = 'samples';
  const brief = need(id,'Read an irregularly sampled tank','Interpret the change without inventing intermediate values.',{
    need:'trend',dataset,prompt:'Between which supplied observations did the volume drop?',keep:{entities:[],relationships:[],claims:['samples']},assumptions:['No measurements were taken between the supplied times.']
  },[claim('samples','Volume at four supplied times in an invented tank log.')]);
  brief.datasets = [{id:dataset,claim:'samples',kind:'numeric',x:{label:'Elapsed time',unit:'min'},y:{label:'Volume',unit:'L'},rows:[{x:0,y:11},{x:3,y:15},{x:7,y:9},{x:12,y:10}]}];
  const draft = {version:2,task:id,mode:'visual',theme:defaultStyle,rationale:'A numeric time axis preserves the unequal gaps. Only the four sampled values are observations within the exercise.',views:[{type:'chart',id:'tank-samples',dataset,encoding:'line',caption:'samples'}]};
  return fixture(id,'An invented tank log lists 11 L at 0 min, 15 L at 3 min, 9 L at 7 min, and 10 L at 12 min. There are no other observations.','Show the four supplied tank samples and their real spacing. Make the measured pairs available in text and do not infer any extra observations. Use Field Notes.',{brief,draft});
}

export const imageInput = {id:'observatory',subject:'A fictional hilltop observatory at dusk. A pale path tapers from the foreground toward the observatory.',style:defaultStyle};
const rasterDigest = '028d55b2237ea05ca059f2b1f9cc861c5e49143c209a5de2619cdde74e0e384a';
async function illustration() {
  const bytes = await readFile(new URL('../../fixtures/observatory.png',import.meta.url));
  const request = styledIllustrationRequest(imageInput);
  const noRoute = await acquireStyledIllustration(imageInput);
  const id = 'local-fixture';
  const result = await acquireStyledIllustration(imageInput,{route:'simulated',capability:{status:'verified',adapterId:id},
    authorization:{route:'simulated',adapterId:id,sceneId:request.sceneId},adapter:{id,route:'simulated',async request(){return {bytes,mime:'image/png',provenance:{requestId:'fixed-observatory',model:'premade-fixture'}};}}},
  (_bytes,{basis,style}) => {
    // Trust the identity of the existing authored fixture only, not a generated style match.
    if (createHash('sha256').update(bytes).digest('hex') !== rasterDigest || basis.sha256 !== rasterDigest) throw new Error('Unexpected fixture bytes.');
    return {basis:'fixture-identity-only',style,sha256:basis.sha256,reviewer:'Local fixture host',alt:'An illustrated observatory stands at the end of a path tapering into the distance.'};
  });
  if (result.status !== 'admitted') throw new Error(`Illustration fixture: ${result.status}`);
  const basis = Object.fromEntries(['sha256','width','height'].map(key=>[key,result.admission.basis[key]]));
  const assets = [{id:'observatory',kind:'illustration',admission:result.admission,rights:{display:{status:'allow',evidence:'Pre-existing locally authored illustrative fixture.'},adaptation:{status:'unknown'},modelIngestion:{status:'deny'}}}];
  const brief = need('image','Imagine the hilltop approach','Use perspective to think about apparent depth.',{
    need:'illustrate',asset:'observatory',prompt:'Where does the path appear widest?',keep:{entities:[],relationships:[],claims:['view']}
  },[claim('view','An invented hilltop scene. Apparent width changes with depth; this is not documentary evidence.')]);
  const draft = {version:2,task:'image',mode:'visual',theme:defaultStyle,rationale:'A fictional image can convey an impression of depth; no precise scale or evidence is intended.',views:[{type:'image',id:'hill-illustration',caption:'view',asset:'observatory',basis}]};
  const replay = fixture('image','Imagine a hilltop observatory at dusk. From the foot of the hill you can follow a pale path up toward the building. Think about how the path might look from where you stand.','Request an unlabelled fictional illustration using Field Notes. Keep the exact question and text description in trusted components. Use text if no authorized adapter is available.',{brief,draft});
  return {replay,assets,request,noRoute};
}

function fixtureRelease(replay,options) {
  // This lane explicitly admits its own fictional fixtures for the local demo only.
  // Never use this helper on externally authored media or on an external writer bundle.
  if (replay.origin.kind !== 'fixture') throw new Error('Fixture releases only.');
  const {digest,revision,outcome} = inspectReplay(replay,options);
  return importReplay({version:1,replay,review:{replaySha256:digest,revision,reviewer:'Local demo fixture admission (not independent review)',display:'cleared',writerPrompt:'cleared',sourceFit:'checked',pixels:outcome==='visual'?'checked':'not-applicable',instruction:'checked'}},options);
}
export async function demoFixtures() {
  const wire = await lesson('lesson');
  wire.brief.task.reflection = 'Explain why the tag cannot go from the tray directly to the rail.';
  wire.draft.theme = defaultStyle;
  const workshop = fixture('workshop','In the fictional Moonpost workshop, a blank tag arrives in the intake tray. Workers move it to a press that stamps a crescent. Only a stamped tag can go onto the hanging rail. The passage gives the order, not the time each step takes.','Use only the Moonpost passage and its supplied claims. Author a directed schematic in Field Notes with an optional focus on the handoff before hanging. Do not invent time or distance.',wire);
  const otherStyle = 'technical-plate';
  const counterpart = {...workshop,style:otherStyle,draft:{...workshop.draft,theme:otherStyle},writerPrompt:workshop.writerPrompt.replace('Field Notes','Technical Plate')};
  const waiting = fixture('waiting','The fictional Moonpost notes tell us the order of the stations. They give no start times, end times, wait times or measured durations.','Decide whether the passage supports an answer about waiting time. If not, return no-fit and explain what evidence is missing.',await lesson('waiting-time'));
  const chart = printCounts(), trend = waterSamples(), art = await illustration();
  const replays = {workshop,printing:chart,water:trend,image:art.replay,waiting};
  const examples = Object.fromEntries(Object.entries(replays).map(([key,replay])=>[key,{
    input:{brief:replay.brief,draft:replay.draft}, variants:{[defaultStyle]:fixtureRelease(replay,key==='image'?{assets:art.assets}:undefined)}
  }]));
  for (const replay of [counterpart,chart,trend]) {
    const variant = replay===counterpart ? replay : {...replay,style:otherStyle,draft:{...replay.draft,theme:otherStyle},writerPrompt:replay.writerPrompt.replace('Field Notes','Technical Plate')};
    examples[replay.id].variants[otherStyle] = fixtureRelease(variant);
  }
  const profileBrief = structuredClone(wire.brief);
  profileBrief.policy.observationConsent = true;
  profileBrief.observation = {task:wire.brief.task.id,conditions:{help:'none',setup:'comparable'},outcome:'matched'};
  const recommendation = createExplainerHost(profileBrief,{themes}).compile(wire.draft).receipt.timing.support;
  return {examples, recommendation, image:{request:art.request,noRoute:art.noRoute}};
}
