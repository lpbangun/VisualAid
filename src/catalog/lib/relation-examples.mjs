// Extend the two checked specimens of each eligible kind without changing
// existing replay fixtures. No values or wording come from a proposal.
import { relationKinds } from './relation-fields.mjs';
import { dataExample } from '../reference/examples.mjs';

export function relationExample(kind, example) {
  if (!relationKinds[kind] || !['introductory','advanced'].includes(example.level)) return null;
  const advanced=example.level==='advanced';
  const origin=kind==='stat' ? dataExample(kind,example.level,advanced ? {
    caption:'Enrollment after late registrations',prompt:'Show how 417 learners and 38 late registrations make the final count of 455.',
    category:'Snapshot',measure:'Enrollment',unit:'count',labels:['Before deadline','Late registrations','Final enrollment'],
    series:[['cohort','Winter intake',[417,38,455]]],fields:{dataset:'cohort',headline:2,comparison:0},
  } : {
    caption:'The two garden plots grew 18 kilograms of beans together',prompt:'Show how 12 kilograms and 6 kilograms combine to make the harvest.',
    category:'Plot',measure:'Bean harvest',unit:'kg',labels:['North plot','South plot','Both plots'],
    series:[['harvest','School garden',[12,6,18]]],fields:{dataset:'harvest',headline:2,comparison:0},
  }) : example;
  const copy = structuredClone(origin), { brief, proposal:{ fields } }=copy;
  const primary=brief.datasets?.find(d=>d.id===(fields.dataset ?? fields.datasets?.[0]));
  const add=(id,text)=>{
    const basis=brief.claims.find(c=>c.id===copy.proposal.caption);
    brief.claims.push({...basis,id,text}); return id;
  };
  let relation;
  if (['flow','ordered-list','cycle','staged-scene'].includes(kind)) {
    if (kind==='staged-scene' && advanced) fields.parts.find(p=>p.entity==='sensor').firstStage=2;
    const {sequence,links}=fields.order ?? fields;
    relation=kind==='cycle' ? {type:'cause',from:sequence.length,to:1,relation:fields.restart} :
      {type:'cause',from:advanced?sequence.length-1:1,to:advanced?sequence.length:2,relation:advanced?links.at(-1):links[0]};
  } else if (kind==='stat') {
    relation={type:'derivation',from:1,to:2,operator:'sum',value:primary.rows[2].y};
  } else if (kind==='sequence-strip') {
    relation={type:'landmark',from:fields.starts[0]+1,to:fields.starts[0]+fields.width,label:add('relation-landmark','First window')};
  } else if (kind==='cell-grid') {
    const columns=Number(brief.claims.find(c=>c.id===fields.columns)?.text);
    const values=fields.matrix ? copy.evidence.matrices.find(m=>m.id===fields.matrix).values.map(r=>r.reduce((a,b)=>a+b,0)) :
      primary.rows.map(r=>[...r.y.toString(2).padStart(columns,'0')].filter(c=>c==='1').length);
    const value=values.slice(0,3).reduce((a,b)=>a+b,0);
    relation={type:'group',from:1,to:Math.min(3,values.length),value,...(value>0 && value<=32 && {size:1})};
  } else if (kind==='function-plot') {
    const [a,b]=primary.rows;
    relation=advanced ? {type:'reference',claim:add('relation-value','1'),value:1,label:add('relation-name','Saturation limit')} :
      {type:'slope',from:1,to:2,value:(b.y-a.y)/(b.x-a.x)};
  } else if (kind==='coordinate-plane') {
    const xs=primary.rows, ys=fields.datasets ? brief.datasets.find(d=>d.id===fields.datasets[1]).rows : xs;
    const from=1,to=xs.findIndex((r,i)=>i && (r.x??r.y)!==(xs[0].x??xs[0].y))+1;
    relation={type:'slope',from,to,value:(ys[to-1].y-ys[0].y)/((xs[to-1].x??xs[to-1].y)-(xs[0].x??xs[0].y))};
  } else if (['part-whole','split-diagram'].includes(kind)) {
    const value=primary.rows.reduce((a,b)=>a+b.y,0);
    const size=[1,2,4,5,10,20,25,50].find(n=>value>0 && value/n<=32 && primary.rows.every(r=>Number.isInteger(r.y/n)));
    relation={type:'group',from:1,to:primary.rows.length,value,...(size && {size})};
  } else {
    let list=primary?.rows;
    if (!list && kind==='value-table' && fields.matrix) list=copy.evidence.matrices.find(m=>m.id===fields.matrix).values.map(r=>({y:r[0]}));
    if (!list && kind==='value-table' && fields.textTable) relation={type:'landmark',from:1,label:add('relation-landmark','First entry')};
    else {
      const from=1,to=kind==='line' ? list.findIndex((row,i)=>i>0 && row.y!==list[0].y)+1 : Math.min(advanced?3:2,list.length);
      const value=list[to-1].y-list[from-1].y;
      relation={type:'difference',from,to,value};
    }
  }
  fields.relations=[...(kind==='staged-scene' ? fields.relations : []),relation];
  return {...copy,relationSpecimen:true,writerPrompt:`${copy.writerPrompt}\nMake the checked ${relation.type} visible on the figure.`};
}
