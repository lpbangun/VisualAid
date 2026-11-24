// Independently authored synthetic inputs. Exact strings are never normalized in the wire.
export const widths = [320, 390, 1280];
const c = (id, group, names, extra = {}) => ({id, group, names, values:names.map((_,i)=>[60,48,20,32,-12,0,7,18,40,15,3,-6,23,11,5,29][i]), ...extra});
export const cases = [
  c('ordinary', 'control', ['Warm inlet','Warm outlet','Cool inlet','Cool outlet']),
  c('varied', 'control', ['Oak','Café','ΔT','10–20']),
  c('numeric-distinct', 'control', ['1','01','2','10']),
  c('accent-distinct', 'control', ['Cafe','Café','Caffè','CAFETERIA']),
  c('han', 'control', ['入口','出口','温度','流量']),
  c('arabic', 'control', ['مدخل 1','مخرج 2','قياس 3','حرارة 4']),
  c('hebrew', 'control', ['כניסה 1','יציאה 2','מדידה 3','טמפרטורה 4']),
  c('cyrillic', 'control', ['Вход','Выход','Тепло','Поток']),
  c('indic', 'control', ['प्रवेश','निकास','तापमान','प्रवाह']),
  c('legitimate-joiner', 'control', ['می\u200cرود','نمی\u200cرود','درگاه','خروج']),
  c('bidi-embedded', 'regression', ['שלב 1: inlet','مرحلة 2: outlet','3 cool side','4 warm side']),
  c('bidi-controls', 'regression', ['A\u202e12\u202c','B\u206712\u2069','مرحلة 3','שלב 4']),
  c('literal-one', 'regression', ['An exceptionally long category label','1','Cool inlet','Cool outlet']),
  c('literal-two', 'regression', ['A lengthy first category name','A lengthy second category name','2','Cool outlet']),
  c('symbol-namespace', 'regression', ['①','#1','Bar 1','1.']),
  c('nfd-equivalent', 'regression', ['Café','Cafe\u0301'], {equivalent:true, diagnosticAlternative:true}),
  c('nbsp-equivalent', 'regression', ['Cool inlet','Cool\u00a0inlet'], {equivalent:true, diagnosticAlternative:true}),
  c('ignorable-equivalent', 'regression', ['Coolinlet','Cool\u200binlet'], {equivalent:true, diagnosticAlternative:true}),
  c('case-variant', 'control', ['Inlet','INLET']),
  c('cross-script-a', 'regression', ['A','\u0410'], {rasterProbe:true, diagnosticAlternative:true}),
  c('cross-script-o', 'regression', ['o','\u043e'], {rasterProbe:true, diagnosticAlternative:true}),
  c('braille-blank', 'regression', ['\u2800','cat'], {blank:true, diagnosticAlternative:true, rasterProbe:true}),
  c('zero-width-blank', 'regression', ['\u200b','cat'], {blank:true, diagnosticAlternative:true, rasterProbe:true}),
  c('invisible-separator', 'regression', ['\u2063','cat'], {blank:true, diagnosticAlternative:true, rasterProbe:true}),
  c('empty-name', 'regression', ['','cat'], {blank:true, diagnosticAlternative:true, diagnosticOnly:true}),
  c('spaces-only', 'regression', ['   ','cat'], {blank:true, diagnosticAlternative:true, diagnosticOnly:true}),
  c('long-labels', 'regression', ['A detailed category name for the first stream','A detailed category name for the second stream','A detailed category name for the third stream','A detailed category name for the fourth stream']),
  c('dense-sixteen', 'regression', Array.from({length:16},(_,i)=>`Stream ${String(i+1).padStart(2,'0')}: extended category description`)),
];
export function wire(test) {
  const claims=[];
  const claim=(id,text)=>{claims.push({id,text,scope:'illustrative',sources:[],modelInput:'allow'});return id;};
  const entities=test.names.map((name,i)=>({id:`sample-${i}`,label:claim(`name-${i}`,name),description:claim(`desc-${i}`,`Synthetic reading at position ${i+1}.`)}));
  const rows=entities.map((e,i)=>({entity:e.id,y:test.values[i]}));
  const brief={version:2,id:`suite-${test.id}`,title:'Synthetic category comparison',objective:'Associate every category with its supplied value.',task:{id:'compare',need:'compare',prompt:'Read the value for each category using its visible identifier.',dataset:'readings',keep:{entities:entities.map(e=>e.id),relationships:[],claims:[]}},policy:{visuals:true,interaction:true,preferWords:false,observationConsent:false,followUp:false},sources:[],claims,entities,relationships:[],datasets:[{id:'readings',claim:claim('dataset','Fictional readings'),kind:'category',x:{label:'Category'},y:{label:'Temperature',unit:'°C'},rows}]};
  const draft={version:2,task:'compare',mode:'visual',rationale:'Compare synthetic category values without changing their order or spelling.',views:[{id:'readings',type:'chart',encoding:'bars',dataset:'readings',caption:claim('caption','Compare the supplied values on the zero baseline.')}],stages:[{id:'overview',label:claim('overview','Overview'),note:claim('all','Read every category.'),entities:[],relations:[]},{id:'focus',label:claim('focus','Inspect the second reading'),note:claim('second','Read the highlighted category.'),entities:[rows[1].entity],relations:[]}]};
  return {brief,draft};
}
