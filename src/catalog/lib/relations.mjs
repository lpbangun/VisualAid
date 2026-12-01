import { paragraph, requireAt } from '../contracts.mjs';
import { relationValue } from './relation-drawing.mjs';
import { validateFields } from '../schema.mjs';
import { compileExpression, evaluateExpression } from '../expr/index.mjs';
import { relationKinds, relationRules, schemaWithRelations } from './relation-fields.mjs';

const close = (a,b) => Number.isFinite(a) && Number.isFinite(b) && Math.abs(a-b) <= 1e-8 * Math.max(1, Math.abs(a), Math.abs(b));
const numberLiteral = s => /^[−+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s) ? Number(s.replace('−','-')) : NaN;
const plain = n => String(Number(n.toPrecision(12))).replace(/^-/,'−');
const amount = relationValue;
const joined = (name,value) => `${name.replace(/[.!?]+$/u,'')} · ${value}`;
const plus = (n,unit) => (n>0 ? '+' : '') + amount(n,unit);
const lineOf = (list, unit, title, xUnit) => ({ list, unit, title, xUnit });

// Addresses refer to source order, never renderer sort, visual ranks or pixels.
function operands(kind, fields, spec, ctx) {
  if (kind === 'coordinate-plane') return [lineOf(spec.points.map((p,i)=>({ name:p.label ?? `Point ${i+1}`, x:p.x, value:p.y })), spec.y.unit, spec.y.label, spec.x.unit)];
  if (['flow','ordered-list','cycle','staged-scene','sequence-strip'].includes(kind)) {
    return [lineOf((spec.steps ?? spec.stages ?? spec.row).map((r,i)=>({ id:r.id, name:r.label, x:i+1,
      ...(Number.isFinite(numberLiteral(r.value ?? r.label)) && {value:numberLiteral(r.value ?? r.label)}) })), '1', 'Items', '1')];
  }
  if (kind === 'cell-grid') return [lineOf(spec.rows.map((r,i)=>({ name:!r.label || r.label===String(i+1) ? `Row ${i+1}` : r.label, x:i+1,
    value:[...r.bits].filter(b=>b==='1').length })), 'count', spec.labels[1], '1')];
  if (kind === 'value-table' && fields.matrix) {
    const d=ctx.matrix(fields.matrix,'/fields/matrix');
    return d.columnLabels.map((title,j)=>lineOf(d.values.map((row,i)=>({ name:d.rowLabels[i], value:row[j] })), d.unit,title,'1'));
  }
  if (kind === 'value-table' && fields.textTable) {
    const d=ctx.textTable(fields.textTable,'/fields/textTable');
    return d.headers.map((title,j)=>lineOf(d.rows.map((row,i)=>({ name:j===0 ? `Row ${i+1}` : row[0],
      ...(Number.isFinite(numberLiteral(row[j])) && {value:numberLiteral(row[j])}) })), '1',title,'1'));
  }
  const ids = fields.datasets ?? [fields.dataset];
  const series = ids.map((id,i)=>{
    const d = ctx.dataset(id,fields.datasets ? `/fields/datasets/${i}` : '/fields/dataset');
    return {...lineOf(d.rows.map(r=>({name:r.object?.label ?? `${d.x.label} ${amount(r.x,d.x.unit)}`,value:r.y,...(d.kind==='numeric' && {x:r.x})})),d.y.unit,d.title,d.x.unit ?? '1'),measure:d.y.label};
  });
  if (kind !== 'function-plot') return series;
  return spec.plots.map(({label,text})=>{
    const {program} = compileExpression(text,{variables:['x']});
    return { ...series[0], title:label, list:series[0].list.map(r=>{
      const result = evaluateExpression(program,{variables:{x:r.x}});
      return {...r,value:result.ok && result.value>=spec.ys[0] && result.value<=spec.ys[1] ? result.value : null};
    }) };
  });
}
const opTitle = {lt:'<',lte:'≤',gt:'>',gte:'≥'};
const cmp = {lt:(a,b)=>a<b,lte:(a,b)=>a<=b,gt:(a,b)=>a>b,gte:(a,b)=>a>=b};
const compare = {equal:[(a,b)=>a===b,'='],unequal:[(a,b)=>a!==b,'≠'],less:[(a,b)=>a<b,'<'],greater:[(a,b)=>a>b,'>']};
const derive = {sum:[(a,b)=>a+b,'+'],difference:[(a,b)=>a-b,'−'],product:[(a,b)=>a*b,'×'],quotient:[(a,b)=>a/b,'÷']};
const logs = { log2:Math.log2, ln:Math.log, log10:Math.log10 };

export function bindKind(kind, module, fields, ctx) {
  if (!Object.hasOwn(relationKinds,kind)) return module.compile(fields,ctx);
  const raw = fields.relations?.filter(r=>typeof r==='object') ?? [];
  const base = raw.length ? (kind==='staged-scene' ? {...fields,relations:fields.relations.filter(r=>typeof r==='string')} :
    Object.fromEntries(Object.entries(fields).filter(([k])=>k!=='relations'))) : fields;
  if (kind==='staged-scene' && raw.length) requireAt(base.relations.length<=20,'/fields/relations','Use at most twenty scene edges.');
  const result = module.compile(Object.freeze(base),ctx);
  if (!raw.length) return result;
  const data = operands(kind,base,result.spec,ctx);
  const path = '/fields/relations';
  requireAt(raw.length<=5,path,'Supply at most five relation marks.',{code:'relation-limit'});
  const relations = raw.map((r,i)=>{
    const at = `${path}/${fields.relations.indexOf(r)}`;
    const rule=relationRules[r.type];
    const check=(test,key,message,code='relation-mismatch')=>requireAt(test,key ? `${at}/${key}` : at,message,
      {code,repair:'Use the referenced source rows and the type-specific fields in discovery.'});
    for (const k of Object.keys(rule.required)) check(Object.hasOwn(r,k),k,`Required for ${r.type}.`,'invalid-relation');
    for (const [k,v] of Object.entries(r)) if (k!=='type') {
      const schema=rule.required[k] ?? rule.optional[k];
      check(Object.hasOwn(rule.required,k) || Object.hasOwn(rule.optional,k),k,`Not used by ${r.type}.`,'invalid-relation');
      validateFields(v,schema,`${at}/${k}`);
    }
    const series=(r.series ?? 1)-1, otherSeries=(r.otherSeries ?? r.series ?? 1)-1;
    const src=data[series], dest=data[otherSeries];
    check(src,'series','No such displayed series.'); check(dest,'otherSeries','No such displayed series.');
    const row=(s,k)=>{
      const point=s.list[r[k]-1]; check(point,k,'No such source row in this series.');
      return {...point, row:r[k], series:data.indexOf(s), ...(data.length>1 && {seriesName:s.title})};
    };
    const a=r.from ? row(src,'from') : null, b=r.to ? row(dest,'to') : null;
    const label=r.label ? ctx.claim(r.label,`${at}/label`) : '';
    const unit=src.unit, deltaUnit=unit==='%'?'pp':unit;
    const f=(n,u=unit)=>amount(n,u);
    const val=point=>check(Number.isFinite(point.value),point===a?'from':'to','The relation needs a checked numeric value at this row.');
    const sameUnits=()=>check(unit===dest.unit,'otherSeries','Compare amounts with the same unit.');
    const verify=(expected,display=plain(expected))=>check(close(r.value,expected),'value',`Expected ${display} from the bound evidence; received ${plain(r.value)}.`);
    const range=()=>{
      check(r.to>=r.from,'to','The end must be at or after the start of the range.');
      return src.list.slice(r.from-1,r.to).map((p,j)=>({...p,row:r.from+j,series}));
    };
    const endpoints=()=>{
      check(series!==otherSeries || r.from!==r.to,'to','Choose distinct operands.');
      val(a); val(b);
    };
    const describe=p=>`${p.name}${p.seriesName ? ` (${p.seriesName})` : ''}`;
    let short, text, extra={};
    switch(r.type) {
      case 'difference': {
        endpoints(); sameUnits(); const delta=b.value-a.value;
        verify(delta); short=plus(delta,deltaUnit);
        text=`${src.measure ? `${src.measure}: ` : ''}${describe(a)}: ${f(a.value)} → ${describe(b)}: ${f(b.value)}. Change: ${short}.`; break;
      }
      case 'comparison': {
        endpoints(); sameUnits(); const [test,symbol]=compare[r.operator];
        check(test(a.value,b.value),'operator',`${plain(a.value)} and ${plain(b.value)} are not ${r.operator} in that order.`);
        short=`${f(a.value)} ${symbol} ${f(b.value)}`;
        text=`${describe(a)} compared with ${describe(b)}: ${short}.`; break;
      }
      case 'ratio': {
        endpoints(); sameUnits(); check(a.value!==0,'from','A ratio needs a nonzero base.'); const factor=b.value/a.value;
        verify(factor); short=`×${plain(factor)}`;
        text=`${describe(b)} (${f(b.value)}) is ${plain(factor)} times ${describe(a)} (${f(a.value)}).`; break;
      }
      case 'increment': {
        const points=range(); check(points.length>=2,'to','An increment needs at least two consecutive rows.');
        check(points.every(p=>Number.isFinite(p.value)),'from','Every row in the range needs a checked number.');
        const delta=points[1].value-points[0].value;
        verify(delta); points.slice(1).forEach((p,j)=>check(close(r.value,p.value-points[j].value),'value',`Rows ${p.row-1}–${p.row} change by ${plain(p.value-points[j].value)}, not ${plain(r.value)}.`));
        short=`${plus(delta,deltaUnit)} each step`;
        text=`${short}: ${points.map(p=>`${p.name} (${f(p.value)})`).join(' → ')}.`; extra={points}; break;
      }
      case 'slope': {
        endpoints(); sameUnits(); const run=b.x-a.x,rise=b.value-a.value;
        check(Number.isFinite(run) && run!==0,'to','A secant needs distinct numeric x coordinates.');
        check(src.xUnit===dest.xUnit,'otherSeries','Both x coordinates need the same unit.');
        const slope=rise/run, compact=Number(slope.toPrecision(5));
        const rounded=Math.abs(compact-slope)>1e-9;
        verify(slope); short=`Slope ${rounded?'≈ ':''}${plain(compact)}`;
        text=`From (${plain(a.x)}, ${plain(a.value)}) to (${plain(b.x)}, ${plain(b.value)}): rise ${f(rise,deltaUnit)} ÷ run ${f(run,src.xUnit)} ${rounded?'≈':'='} ${plain(compact)}.`;
        extra={rise,run,xUnit:src.xUnit}; break;
      }
      case 'landmark': {
        if (b) range();
        check(a.value!==null,'from','The point is outside the visible plot window.');
        short=label.replace(/[.!?]+$/u,''); text=`${joined(label,describe(a))}${Number.isFinite(a.value) ? ` (${f(a.value)})` : ''}${b ? ` through ${describe(b)}${Number.isFinite(b.value) ? ` (${f(b.value)})` : ''}` : ''}.`; break;
      }
      case 'reference':
      case 'exclude': {
        const evidence=ctx.claim(r.claim,`${at}/claim`);
        let checked=numberLiteral(evidence);
        if (r.high!==undefined) {
          let pair; try { pair=JSON.parse(evidence); } catch { /* Report at the claim. */ }
          check(Array.isArray(pair)&&pair.length===2&&pair.every(Number.isFinite),'claim','Use a checked claim containing exactly [low, high].');
          check(close(r.high,pair[1])&&r.high>r.value,'high','Use the checked upper endpoint, above the lower endpoint.'); checked=pair[0];
        }
        check(Number.isFinite(checked),'claim','Use a checked numeric literal claim.'); verify(checked);
        if (r.type==='reference') {
          if (kind==='function-plot') check(checked>=result.spec.ys[0]&&(r.high??checked)<=result.spec.ys[1],'value','Reference must fit the visible y window.');
          else check(src.list.every(p=>Number.isFinite(p.value)),'series','A numeric reference needs numeric source values.');
          short=r.high===undefined ? f(checked) : `${f(checked)}–${f(r.high)}`;
          text=`${r.high===undefined?'Reference':'Reference band'}: ${short}.`;
          extra={threshold:checked,...(r.high!==undefined && {high:r.high}),points:src.list};
        } else {
          const points=range();
          src.list.forEach((p,j)=>check(Number.isFinite(p.value)&&cmp[r.operator](p.value,checked)===(j>=r.from-1&&j<r.to),
            'operator',`Row ${j+1} (${p.name}) contradicts the claimed excluded range at ${opTitle[r.operator]} ${f(checked)}.`));
          short=`Ruled out: ${opTitle[r.operator]} ${f(checked)}`;
          text=`${short}. Excluded: ${points.map(p=>`${p.name} (${f(p.value)})`).join(', ')}. Kept: ${src.list.filter((_,j)=>j<r.from-1||j>=r.to).map(p=>`${p.name} (${f(p.value)})`).join(', ') || 'none'}.`;
          extra={points:src.list.map((p,j)=>({...p,row:j+1,series,excluded:j>=r.from-1&&j<r.to})),threshold:checked};
        } break;
      }
      case 'group': {
        const points=range(); check(points.every(p=>Number.isFinite(p.value)&&p.value>=0),'from','Every selected part needs a nonnegative amount.');
        const total=points.reduce((acc,p)=>acc+p.value,0); verify(total);
        if (r.size!==undefined) check(total>0 && total/r.size<=64 && points.every(p=>Number.isInteger(p.value/r.size)),
          'size','Equal units must divide every part exactly; use at most 64 visible units.');
        short=kind==='cell-grid' ? `${points.map(p=>plain(p.value)).join(' + ')} = ${plain(total)} ${result.spec.mode==='dot'?'lit dots':'active cells'}` :
          r.size===undefined ? `${points.map(p=>plain(p.value)).join(' + ')} = ${f(total)}` : `${plain(total/r.size)} × ${f(r.size)} = ${f(total)}`;
        text=`${points.map(p=>`${p.name} (${f(p.value)})`).join(' + ')} = ${f(total)}.${r.size===undefined?'':` ${short}.`}`;
        extra={points,total,...(r.size!==undefined && {size:r.size})}; break;
      }
      case 'cause': {
        const edge=ctx.relation(r.relation,`${at}/relation`);
        check(edge.kind==='flow'&&edge.from===a.id&&edge.to===b.id,'relation','Choose the checked flow relationship from the displayed start to the displayed destination.');
        const restart=kind==='cycle'&&r.from===src.list.length&&r.to===1;
        check(r.to===r.from+1 || restart,'to','A causal mark must name a displayed adjacent transition or cycle restart.');
        check(r.relation===(restart ? base.restart : (base.order ?? base).links[r.from-1]),'relation','Use the relationship already bound to this displayed transition.');
        text=`${a.name} → ${b.name}: ${edge.text}`; short=edge.text; break;
      }
      case 'derivation': {
        endpoints(); check(r.from!==base.headline+1 && r.to!==base.headline+1,'from','Use two operand rows distinct from the headline.');
        check(unit==='1'||unit==='count'||['sum','difference'].includes(r.operator),'operator','Product and quotient derivations require a dimensionless dataset.');
        const [op,symbol]=derive[r.operator], expected=op(a.value,b.value);
        check(Number.isFinite(expected),'operator','The operation needs a finite result.'); verify(expected);
        check(close(expected,result.spec.current.value),'value','The derivation does not produce the bound headline value.');
        short=`${f(a.value)} ${symbol} ${f(b.value)} = ${f(expected)}`;
        text=`${a.name} ${symbol} ${b.name}: ${short}.`; break;
      }
      case 'paired-scale': {
        check(series!==otherSeries&&dest.unit==='1'&&src.list.length===dest.list.length&&src.xUnit===dest.xUnit,
          'otherSeries','Use a second, dimensionless series with the same numeric x axis and row count.');
        src.list.forEach((p,j)=>{
          const q=dest.list[j]; const expected=logs[r.operator](p.value);
          check(Number.isFinite(p.x)&&p.x===q.x&&Number.isFinite(expected)&&Math.abs(expected-q.value)<=0.00000051,
            'otherSeries',`Row ${j+1} is not the ${r.operator} of the original amount at the same x.`);
        });
        short=`${r.operator} comparison`;
        text=`${src.title} on the original scale and ${dest.title} on the ${r.operator} scale: ${src.list.map((p,j)=>`${p.name}: ${f(p.value)} ↔ ${plain(dest.list[j].value)}`).join('; ')}.`;
        extra={original:src, transformed:dest}; break;
      }
    }
    return { key:`relation-${i}`,type:r.type,short,label:label.replace(/[.!?]+$/u,''),text:label && r.type!=='landmark' ? joined(label,text) : text,
      a,b,series,otherSeries,unit,...extra };
  });
  return {...result,spec:{...result.spec,relationMarks:relations},alt:[...result.alt,...relations.map(r=>paragraph(r.text))]};
}

export { schemaWithRelations };
