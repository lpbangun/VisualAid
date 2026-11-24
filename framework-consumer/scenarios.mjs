// Hand-authored, rights-cleared task facts, not writer-agent output.
const policy = { visuals:true, interaction:true, preferWords:false, observationConsent:false, followUp:true };
const claim = (id,text,extra={}) => ({id,text,scope:'illustrative',sources:[],modelInput:'allow',...extra});
function scenario(id,title,objective,need,prompt) {
  const claims=[],entities=[],relationships=[];
  const c=(id,text,extra)=>{claims.push(claim(id,text,extra));return id;};
  const e=(id,label,description,extra)=>{entities.push({id,label:c(`${id}-name`,label,extra),description:c(`${id}-description`,description,extra)});return id;};
  const r=(id,kind,from,to,meaning)=>{relationships.push({id,kind,from,to,claim:c(`${id}-claim`,meaning)});return id;};
  const task={id,need,prompt,keep:{entities:[],relationships:[],claims:[]}};
  const brief={version:2,id,title,objective,task,policy:{...policy},claims,entities,relationships,sources:[]};
  const draft={version:2,task:id,mode:'visual',rationale:'Use a representation that exposes the particular relationship the task asks the reader to inspect.',views:[]};
  return {brief,draft,c,e,r,task};
}
const rect=(width,height,anchors)=>({shape:{type:'rect',width,height},...(anchors?{anchors}:{})});
const move=(x,y,extra)=>({move:[x,y],...extra});
const port={left:[0,.5],right:[1,.5],bottom:[.5,1],top:[.5,0]};
const link=(relation,from,a,to,b,via,role)=>({relation,from:{object:from,...(a?{anchor:a}:{})},to:{object:to,...(b?{anchor:b}:{})},...(via?{via}:{}),...(role?{role}:{})});

export function exchanger() {
  const {brief:b,draft:d,c,e,r,task:t}=scenario('counterflow','Two streams, one exchange','Trace the two streams through a counterflow heat exchanger and distinguish heat transfer from mixing.','spatial','Where does the heat go? Trace each stream from inlet to outlet. Find the barrier that keeps them apart.');
  d.rationale='A cutaway keeps the barrier and opposing paths in the same frame. A linked bar chart gives illustrative outlet and inlet values without making the cutaway quantitative.';
  t.assumptions=['Synthetic cutaway · not to scale. The arrows show direction, not flow rate.'];
  t.gaps=['Real outlet temperatures or exchanger efficiency.'];
  t.reflection='Which path takes in heat, and why does that not mean the two fluids meet?';
  const box=e('shell','Housing','The housing contains both ducts and the dividing wall.');
  const hotIn=e('hot-in','Warm inlet','Warm fluid enters the upper path on the left.');
  const hot=e('warm','Warm duct','This path runs left to right along the upper face of the wall.');
  const hotOut=e('hot-out','Warm outlet','The warm stream leaves on the right, cooler than it entered.');
  const coldIn=e('cold-in','Cool inlet','Cool fluid enters the lower path on the right.');
  const cold=e('cool','Cool duct','This path runs right to left along the lower face of the wall.');
  const coldOut=e('cold-out','Cool outlet','The cool stream leaves on the left, warmer than it entered.');
  const wall=e('wall','Dividing wall','A solid wall separates the fluids; thermal energy can cross it.');
  const heat=e('heat','Heat: warm → cool','The direction of net heat transfer across the wall, not a route that either fluid takes.');
  const duct={...port,'heat-in':[.485,0],'heat-out':[.485,1]};
  const a=r('warm-enter','flow',hotIn,hot,'Warm fluid follows the solid path from the left.');
  const b1=r('warm-leave','flow',hot,hotOut,'Warm fluid leaves through the right-hand warm outlet.');
  const c1=r('cool-enter','flow',coldIn,cold,'Cool fluid follows the dashed path from the right.');
  const d1=r('cool-leave','flow',cold,coldOut,'Cool fluid leaves through the left-hand cool outlet.');
  const e1=r('warm-in-shell','inside',hot,box,'The top duct sits inside the housing.');
  const f=r('cool-in-shell','inside',cold,box,'The bottom duct sits inside the housing.');
  const g=r('wall-in-shell','inside',wall,box,'The wall is part of the cutaway inside the housing.');
  const h=r('wall-under-warm','above',hot,wall,'The upper duct sits above the dividing wall.');
  const i=r('isolated','separate',hot,cold,'The two ducts do not share fluid.');
  const j=r('energy','linked',hot,cold,'The dotted link denotes thermal exchange through the wall, not a pipe. Net heat goes from warm to cool in this example.');
  t.keep.entities=[box,hotIn,hot,hotOut,coldIn,cold,coldOut,wall,heat];
  t.keep.relationships=[a,b1,c1,d1,e1,f,g,h,i,j];
  t.correspondence=c('same-ports','Port names identify the same parts in the cutaway and the chart. The chart is illustrative, not a measurement of this diagram.');
  const caption=c('cutaway-caption','Solid path: warm fluid moves left to right. Dashed path: cool fluid moves right to left. The dotted link across the wall is heat transfer, not fluid flow.');
  t.keep.claims=[caption];
  d.views=[{
    type:'scene',id:'cutaway',caption,size:[790,350],symbols:{port:rect(68,38,port),bolt:{shape:{type:'polygon',points:[[0,6],[5,0],[14,0],[19,6],[14,12],[5,12]]}}},
    objects:[
      {id:'case',entity:box,geometry:rect(352,202),transform:move(220,77),labelAt:[221,63]},
      {id:'mount',parent:'case',transform:move(8,8,{scale:.8})},
      {id:'pin-a',parent:'mount',symbol:'bolt',transform:move(2,0,{turn:18})},
      {id:'pin-b',parent:'mount',symbol:'bolt',transform:move(410,6,{turn:-16})},
      {id:'pin-c',parent:'mount',symbol:'bolt',transform:move(4,224,{turn:19})},
      {id:'pin-d',parent:'mount',symbol:'bolt',transform:move(407,222,{turn:-12})},
      {id:'warm',entity:hot,parent:'case',geometry:rect(272,50,duct),transform:move(41,28),labelAt:[284,136],role:'primary'},
      {id:'plate',entity:wall,parent:'case',geometry:rect(272,21),transform:move(41,91),labelAt:[278,184]},
      {id:'cool',entity:cold,parent:'case',geometry:rect(272,50,duct),transform:move(41,125),labelAt:[282,232],role:'secondary'},
      {id:'in-a',entity:hotIn,symbol:'port',transform:move(31,40),labelAt:[30,28],role:'primary'},
      {id:'out-a',entity:hotOut,symbol:'port',transform:move(717,29,{turn:90,scale:.8}),labelAt:[647,19],role:'primary'},
      {id:'in-b',entity:coldIn,symbol:'port',transform:move(689,282,{turn:-90,scale:.8}),labelAt:[670,308],role:'secondary'},
      {id:'out-b',entity:coldOut,symbol:'port',transform:move(32,280),labelAt:[32,342],role:'secondary'},
      {id:'heat-note',entity:heat,geometry:rect(151,21),transform:move(399,168),labelAt:[404,183],role:'neutral'}
    ],
    relations:[link(a,'in-a','right','warm','left',[[145,59],[145,130]],'primary'),link(b1,'warm','right','out-a','bottom',[[635,130],[635,56.2]],'primary'),
      link(c1,'in-b','right','cool','right',[[616,227]],'secondary'),link(d1,'cool','left','out-b','right',[[146,227],[146,299]],'secondary'),
      link(e1,'warm',null,'case'),link(f,'cool',null,'case'),link(g,'plate',null,'case'),link(h,'warm',null,'plate'),link(i,'warm',null,'cool'),link(j,'warm','heat-out','cool','heat-in',null,'tertiary')]
  },{type:'chart',id:'temperatures',dataset:'ports',encoding:'bars',caption:c('temperature-caption','Compare each outlet with its own inlet, not with the other stream’s inlet.')}];
  b.datasets=[{id:'ports',kind:'category',claim:c('temperature-title','Illustrative port temperatures'),x:{label:'Port'},y:{label:'Temperature',unit:'°C'},rows:[{entity:hotIn,y:60},{entity:hotOut,y:48},{entity:coldIn,y:20},{entity:coldOut,y:32}]}];
  d.stages=[{id:'overview',label:c('overview-label','Overview — both streams'),note:c('overview-note','Start with the full path of each fluid and the wall between them.'),entities:[],relations:[]},
    {id:'warm-pass',label:c('warm-label','Follow the warm stream'),note:c('warm-note','The solid left-to-right path matches Warm inlet and Warm outlet in the chart.'),entities:[hotIn,hot,hotOut],relations:[a,b1]},
    {id:'cool-pass',label:c('cool-label','Follow the cool stream'),note:c('cool-note','The dashed right-to-left path matches Cool inlet and Cool outlet in the chart.'),entities:[coldIn,cold,coldOut],relations:[c1,d1]},
    {id:'exchange',label:c('exchange-label','Look at the wall'),note:c('exchange-note','The dotted link crosses the solid wall without joining the ducts.'),entities:[wall,heat],relations:[j]}];
  d.followUp=true;
  b.supports={hint:c('hint','Trace a single path from an inlet before looking at the other one. No fluid arrow runs across the wall.'),example:c('example','Compare Cool inlet at 20 °C and Cool outlet at 32 °C. In this example the same stream gains thermal energy.'),detail:c('detail','The path arrangement and four example values alone do not specify heat capacity, mass flow, or exchanger efficiency.')};
  return {brief:b,draft:d};
}

export function editorial() {
  const {brief,draft,c,e,r,task}=scenario('proof-loop','The print-proof loop','Trace a correction back to layout without confusing it with an approved proof.','process','Where does a proof go when it needs corrections? What changes when it is approved?');
  const lay=e('layout','Layout','Pages are assembled or corrected here.');
  const proof=e('proof','Proof','A proof is made from the current layout.');
  const check=e('review','Review','The proof is compared with the supplied checklist.');
  const print=e('print','Print','Printing starts after the proof is approved.');
  const a=r('make-proof','flow',lay,proof,'Layout produces a proof.');
  const b=r('inspect','flow',proof,check,'The proof moves to review, not directly to print.');
  const c1=r('approved','flow',check,print,'Approval continues to print.');
  const d1=r('correction','flow',check,lay,'Requested changes return to layout, and a fresh proof is made.');
  const approval=e('approval-label','Approved','This is the condition for taking the arrow from Review to Print.'),
    changes=e('changes-label','Corrections','This is the condition for returning from Review to Layout.');
  task.keep={entities:[lay,proof,check,print,approval,changes],relationships:[a,b,c1,d1],claims:[]};
  task.words=[c('word-route','Layout → Proof → Review. An approved proof moves to Print; a correction goes back to Layout and requires a new proof.')];
  draft.theme='mineral';
  draft.views=[{type:'x-feedback-strip',id:'workflow',revision:'strip-2',props:{entities:[lay,proof,check,print],forward:[a,b,c1],back:d1,labels:[approval,changes],caption:c('loop-caption','The dotted return arrow reopens layout. The straight path reaches print only through review and approval.')}}];
  draft.stages=[{id:'overview',label:c('all-label','Read the whole process'),note:c('all-note','Read left to right until you reach Review.'),entities:[],relations:[]},
    {id:'return',label:c('return-label','Trace a correction'),note:c('return-note','Follow the dotted return from Review back to Layout.'),entities:[check,lay,changes],relations:[d1]},
    {id:'printing',label:c('print-label','Trace an approval'),note:c('print-note','Follow approval from Review straight to Print.'),entities:[check,print,approval],relations:[c1]}];
  return {brief,draft};
}
export function trend() {
  const {brief,draft,c,task}=scenario('afternoon','Uneven sampling intervals','Compare changes over unequal observation intervals.','trend','Which two consecutive sampled times are farthest apart? Are there any observations between the dots?');
  task.dataset='samples';
  brief.datasets=[{id:'samples',kind:'numeric',claim:c('tally-title','Synthetic tray observations'),x:{label:'Elapsed time',unit:'min'},y:{label:'Change in tally',unit:'1'},rows:[{x:0,y:-2},{x:1,y:0},{x:4,y:3},{x:10,y:1}]}];
  draft.views=[{type:'chart',id:'sampling',dataset:'samples',encoding:'line',caption:c('chart-note','Each dot marks one supplied observation. Compare the horizontal gaps between consecutive dots.')}];
  return {brief,draft};
}
export function earthrise(basis,mode='annotated') {
  const {brief,draft,c,e,task}=scenario(`earthrise-${mode}`,mode==='plain'?'Earthrise, unmarked':'Locate Earth and the lunar horizon','Describe relative positions within Apollo 8 frame AS08-14-2383 without inferring distance.','photo',
    mode==='plain'?'Look for the blue-white disk and the edge of the gray foreground in the unmarked frame. What lies between them?':'Locate both features. What separates them in the frame?');
  task.asset='earthrise';task.imageMode=mode==='plain'?'plain':'annotated';
  task.assumptions=['The admitted source is a published reoriented view; this is not an inference about physical distance.'];
  brief.sources=[{id:'apollo',status:'checked',label:'Apollo 8 · Bill Anders / NASA',locator:'Frame AS08-14-2383; Commons revision 1301252720',revision:'1301252720',url:'https://commons.wikimedia.org/w/index.php?title=File:NASA-Apollo8-Dec24-Earthrise.jpg&oldid=1301252720'}];
  const sourced={scope:'source-backed',sources:['apollo']};
  const A=e('earth','Earth','The small blue-white disk sits in the black region, away from the lunar foreground.',sourced);
  const B=e('edge','Lunar horizon','The boundary between the textured gray foreground and black space.',sourced);
  const pins=[{entity:A,at:[.608,.520]},{entity:B,at:[.42,.784]}];
  const view={type:'image',id:'frame',asset:'earthrise',basis,caption:c('frame-caption','Earth is a small illuminated disk separated by black space from the gray lunar foreground.',sourced)};
  if (mode!=='plain') { view.pins=pins; task.keep.entities=[A,B]; }
  if (mode==='turned') { view.turn=90;view.crop={origin:[.23,.35],size:[.61,.6]};task.assumptions.push('The viewport is cropped and turned to test correspondence; compare with the plain original for context.'); }
  draft.views.push(view);
  return {brief,draft};
}
export function words() {
  const {brief,draft,c,task}=scenario('units','A reading rule, not a picture','Interpret the reference unit without inventing a quantity.','words','What does “per minute” tell you about the measure?');
  task.words=[c('rule','“Per minute” names the interval in the rate’s denominator. It does not name the total amount or show how the rate changes.')];
  draft.mode='words';delete draft.views;
  draft.rationale='A sentence gives the needed relationship without implying a specific rate or time series.';
  return {brief,draft};
}
