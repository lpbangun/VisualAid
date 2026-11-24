// Public author inputs only. No imports from product internals or previous suites.
export function fixture({kind='chart',variant='ordinary',permission='allow'}={}) {
  const claims=[],claim=(id,text)=>(claims.push({id,text,scope:'illustrative',sources:[],modelInput:'allow'}),id);
  const names=variant==='dense'?Array.from({length:16},(_,i)=>`Reading ${i+1}: extended independent category`):variant==='font'?['\u2800','Birch']:variant==='han'?['入口','出口']:variant==='hebrew'?['כניסה','יציאה']:['Saffron','Quartz'];
  const entities=names.map((name,i)=>({id:`part-${i+1}`,label:claim(`name-${i+1}`,name),description:claim(`description-${i+1}`,`Fictional part number ${i+1}.`)}));
  if(permission!=='allow') {
    claims[0].text=`SYNTHETIC_RESTRICTED_${permission.toUpperCase()}_7831`;
    Object.assign(claims[0],{scope:'source-backed',sources:['record'],modelInput:permission});names[0]=claims[0].text;
  }
  const values=names.map((_,i)=>i%3===0?23+i:i%3===1?9+i:-3-i);
  const relationships=kind==='scene'?[{id:'route-1',kind:'flow',from:entities[0].id,to:entities[1].id,claim:claim('route-claim','The selected fictional instance connects to the other part.')}]:[];
  const brief={version:2,id:`style-${kind}-${variant}-${permission}`,title:'Synthetic association study',objective:'Keep the supplied identities and relationships intact.',task:{id:'study',need:kind==='chart'?'compare':'process',prompt:'Identify the supplied parts without guessing.',keep:{entities:entities.map(e=>e.id),relationships:relationships.map(r=>r.id),claims:[]},...(kind==='chart'?{dataset:'readings'}:{})},policy:{visuals:true,interaction:true,preferWords:false,observationConsent:false,followUp:false},claims,sources:permission==='allow'?[]:[{id:'record',status:'checked',label:'Synthetic privacy record',locator:'urn:synthetic:association',revision:'1'}],entities,relationships};
  const views=[];
  if(kind==='chart') {
    brief.datasets=[{id:'readings',claim:claim('data-claim','Fictional values'),kind:'category',x:{label:'Part'},y:{label:'Reading',unit:'units'},rows:entities.map((e,i)=>({entity:e.id,y:values[i]}))}];
    views.push({id:'view-1',type:'chart',encoding:'bars',dataset:'readings',caption:claim('caption','Compare the supplied fictional readings.')});
  } else {
    const objects=[{id:'object-1',entity:'part-1',symbol:'block',transform:{move:[25,100]},labelAt:[25,83]}];
    if(variant==='repeated'||variant==='text') objects.push({id:'object-2',entity:'part-1',symbol:'block',transform:{move:[370,190]},labelAt:variant==='text'?[25,83]:[370,173]});
    objects.push({id:'object-3',entity:'part-2',symbol:'block',transform:{move:[660,100]},labelAt:[660,83]});
    views.push({id:'view-1',type:'scene',size:[760,330],caption:claim('caption','A fictional connection with authored positions.'),symbols:{block:{shape:{type:'rect',width:38,height:20},anchors:{in:[0,.5],out:[1,.5]}}},objects,relations:[{relation:'route-1',from:{object:objects.length===3?'object-2':'object-1',anchor:'out'},to:{object:'object-3',anchor:'in'},via:objects.length===3?[[500,200],[610,110]]:[[140,110],[330,110]]}]});
  }
  const draft={version:2,task:'study',mode:'visual',rationale:'Retain authored data and distinguish the exact instances.',views,stages:[{id:'overview',label:claim('overview','Overview'),note:claim('overview-note','Read the supplied mapping.'),entities:[],relations:[]},{id:'focus',label:claim('focus','Focus'),note:claim('focus-note','Follow the highlighted part.'),entities:['part-1'],relations:relationships.map(r=>r.id)}]};
  return {brief,draft,names,values};
}
export const widths=[320,390,1280];
export const controls=[
  ...['ordinary','dense','han','hebrew'].flatMap(variant=>widths.map(width=>({id:`chart-${variant}-${width}`,kind:'chart',variant,width,control:true}))),
  ...['ordinary','repeated','text'].flatMap(variant=>widths.map(width=>({id:`scene-${variant}-${width}`,kind:'scene',variant,width,control:true}))),
  ...['chart','scene'].flatMap(kind=>['theme','shadow','stylesheet','transition-reset'].map(stress=>({id:`${kind}-safe-${stress}`,kind,variant:kind==='scene'?'repeated':'ordinary',width:390,stress,control:true}))),
  ...['deny','unknown'].flatMap(permission=>['chart','scene'].map(kind=>({id:`privacy-${kind}-${permission}`,kind,permission,width:390,control:true}))),
  ...['chart','scene'].flatMap(kind=>['destroy','remove','hidden'].map(lifecycle=>({id:`lifecycle-${kind}-${lifecycle}`,kind,width:390,lifecycle,control:true})))
];
export const stressors=['svg-fill-opacity','svg-transparent','key-transparent','key-webkit','key-badge-transparent','svg-badge-transparent','value-transparent','low-contrast','ancestor-opacity','ancestor-hidden','gradient','filter','blend','mask','clip','style-throws','style-null','bbox-throws','canvas-null','insert-paint','adopted-paint','shadow-paint','transition'];
export const adversarial=[...['chart','scene'].flatMap(kind=>stressors.filter(s=>kind==='chart'||s!=='value-transparent').map(stress=>({id:`${kind}-${stress}`,kind,variant:kind==='scene'?'repeated':stress.includes('badge')?'dense':'ordinary',width:390,stress}))),{id:'chart-cssom-font',kind:'chart',variant:'font',width:1280,stress:'insert-font'},{id:'scene-cssom-font',kind:'scene',variant:'font',width:1280,stress:'insert-font'}];
export const cases=[...controls,...adversarial];
