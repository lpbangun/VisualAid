import { attention, distribution, drawToken, fixed, fmt, tokenize } from './models.mjs';
import { button, chips, describe, e, f, line, link, panel, plot, readout, slider, slot, sync, text, update, values, wire } from './ui.mjs';

const base = {model:['lexicon','decoder','lexiconExtra']};
const display = t => t.type === 'space' ? '␣'.repeat(t.raw.length) : t.raw;
const pct = v => `${fixed(v * 100, 1)}%`;
const barScale = '<div class="gx-bar-row gx-bar-scale" aria-hidden="true"><span></span><div><span>0%</span><span>50%</span><span>100%</span></div></div>';
const banner = (name, detail) => `<div class="gx-chart-cap"><strong>${e(name)}</strong><span>${e(detail)}</span></div>`;
const current = (m,s) => tokenize(s.sentence,m.lexicon).filter(t => t.type !== 'space').slice(-16);
const promptChoices = m => chips('Example sentences',m.decoder.samples.map((s,i) => button(e(s),`example:${i}`)).join(''));
function tokenFigure(m,s) {
  const ts = tokenize(s.sentence,m.lexicon), n = ts.filter(t => t.type === 'word').length, blanks = ts.filter(t => t.type === 'space').length;
  const cards = ts.length ? ts.map(t => `<li data-link="pieces" class="gx-token gx-${t.type}"><bdi>${e(display(t))}</bdi><small>ID ${t.id}</small></li>`).join('') : '<li>Type a sentence to see its pieces.</li>';
  return [banner('Text → pieces → IDs','Read left to right')+`<ol class="gx-tokens">${cards}</ol><div class="gx-token-count"><span><b>${n}</b> known words</span><span><b>${blanks}</b> spaces</span><span><b>${ts.length-n-blanks}</b> other</span></div>`,`${ts.length} tokens · repeated words reuse the same ID`,ts.length ?
    [describe(`${ts.length} tokens. Space runs are shown as ␣.`), values(['#','Piece','Type','ID'],ts.map((t,i) => [i+1,display(t),t.type,t.id]))] : [describe('No tokens.')]];
}
export const tokensStage = {
  ...base,hue:'magenta',family:'Language and notation',glyph:'▮',params:['sentence'],targets:['pieces'],
  render(m,s) {
    const [chart,status,alt] = tokenFigure(m,s);
    return panel(`<label class="gx-field">Sentence <input type="text" data-input="sentence" maxlength="96" value="${e(s.sentence)}" autocomplete="off" spellcheck="false" dir="auto"></label>${promptChoices(m)}`,chart,status,alt,
      `<div class="gx-keys">${link('pieces','▮ Token pieces')}<span>␣ marks a space</span></div>`);
  },
  mount(root,m,ctx) {
    const set = sentence => ctx.set({sentence:sentence.slice(0,96),trail:[],replay:-1,query:-1,neighbor:'',probe:null});
    return wire(root,ctx,() => {
      const [chart,status,alt] = tokenFigure(m,ctx.state);
      sync(root,'sentence',ctx.state.sentence);update(root,'chart',chart);readout(root,'status',status);update(root,'alt',alt);
    },{actions:{example:i => set(m.decoder.samples[+i])},input:{sentence:set}});
  },
};
function attentionFigure(m,s) {
  const ts = current(m,s), i = s.query < 0 ? ts.length-1 : Math.min(s.query,ts.length-1);
  const weights = attention(ts,i,m.decoder.heads[s.head]);
  const status = ts.length ? `Query: ${i+1} · ${ts[i].raw} · layer ${1+Math.floor(s.head/2)}, head ${1+s.head%2}` : 'No query';
  if (!ts.length) return [banner('No tokens to attend to','Enter a sentence in step 02'),status,[describe('No keys or query.')]];
  const count = ts.length, cell = 62, width = Math.max(420,count*cell+28), xx = j => (width-count*cell)/2+cell*(j+.5);
  const maxSpan = Math.max(1,i), y = 147;
  const arc = (j,w) => {
    const x = xx(j), q = xx(i), distance = i-j;
    const size = f(1.2+w*5.5), top = f(116-distance*103/maxSpan);
    const start = q-26+23*(distance-1)/maxSpan;
    const d = j === i ? `M${x+24} ${y}C${x+24} 109 ${x+8} 109 ${x+8} ${y}` : `M${start} ${y}C${start} ${top} ${x} ${top} ${x} ${y}`;
    return `<path class="gx-att-arc" data-link="weights" d="${d}" pathLength="1" stroke-width="${size}"/><circle cx="${x}" cy="${y}" r="3" class="gx-att-end"/>`;
  };
  const percent = weights.map((w,j) => text(xx(j),224,j > i ? 'Masked' : pct(w),'att-value','text-anchor="middle"')).join('');
  const staticNames = ts.map((t,j) => text(xx(j),180,[...t.raw].length>7?[...t.raw].slice(0,6).join('')+'…':t.raw,'att-name','text-anchor="middle"')).join('');
  const svg = `<svg class="gx-plot" viewBox="0 0 ${width} 236" aria-hidden="true">${line(9,153,width-9,153,'grid')}${weights.map((w,j) => j <= i ? arc(j,w) : '').join('')}${percent}${staticNames}</svg>`;
  const qs = ts.map((t,j) => button(`<bdi>${e(t.raw)}</bdi>`,`query:${j}`,`aria-label="Token ${j+1}: ${e(t.raw)}" aria-pressed="${j===i}" ${j>i ? 'data-masked' : ''}`)).join('');
  return [banner('From query to keys','Thicker arc = more weight')+`<div class="gx-att-scroll" ${count>6?'tabindex="0" role="region" aria-label="Attention diagram; scroll across tokens"':''}><div class="gx-att-canvas" style="min-width:${count>6?count*51+10:0}px">${svg}<div class="gx-att-tokens" style="--count:${count};--share:${100*count*cell/width}%">${qs}</div></div></div>`,status,
    [describe(`${status}. Arcs run from the selected query to allowed keys. Later positions have no connection.`),values(['Key token','Weight'],ts.map((t,j) => [`${j+1} · ${t.raw}`,j>i?'Masked (0%)':pct(weights[j])]))]];
}
export const attentionStage = {
  ...base,hue:'violet',family:'Structure',glyph:'◆',params:['sentence','query','head'],targets:['weights'],
  render(m,s) {
    const [chart,status,alt] = attentionFigure(m,s);
    return panel(`<div class="gx-control-label">Layer and head</div>${chips('Layer and head', m.decoder.heads.map((_,i) => button(`Layer ${1+Math.floor(i/2)} · Head ${1+i%2}`, `head:${i}`, `aria-pressed="${i===s.head}"`)).join(''))}`,chart,status,alt,
      `<div class="gx-keys">${link('weights','◆ Attention arcs')}<span>No arc to later tokens</span></div>`);
  },
  mount(root,m,ctx) {
    return wire(root,ctx,() => {
      const [chart,status,alt] = attentionFigure(m,ctx.state);
      update(root,'chart',chart);readout(root,'status',status);update(root,'alt',alt);
      root.querySelectorAll('[data-action^="head:"]').forEach((b,i)=>b.setAttribute('aria-pressed', String(i===ctx.state.head)));
    },{actions:{query:i => ctx.set({query:+i}),head:i => ctx.set({head:+i})}});
  },
};
const contextSentence = s => [s.sentence.trim(),...s.trail.map(t => t.word)].filter(Boolean).join(' ');
const odds = (m,s,sampling) => distribution(sampling?contextSentence(s):s.sentence,m.lexicon,m.decoder,s.temperature,s.topK);
const barsFor = (rows,drawn) => barScale+rows.map(r => `<div class="gx-bar-row ${r.kept?'':'gx-excluded'} ${r.word===drawn?'gx-drawn':''}" data-link="${r.kept?'probability':'cutoff'}"><span>${e(r.word)}${r.word===drawn?' ★':''}</span><span class="gx-bar-track"><i style="--amount:${r.probability*100}%"></i></span><strong>${r.kept?pct(r.probability):'Excluded'}</strong></div>`).join('');
const distTable = rows => values(['Token','Score','Probability'],rows.map(r => [r.word,fmt(r.score,5),r.kept?pct(r.probability):'Excluded (0%)']));
function probabilityFigure(m,s,sampling) {
  const now = odds(m,s,sampling), last = sampling ? s.trail.at(-1) : null, rows = last?.rows ?? now;
  const bars = banner(last?`Odds used for draw ${s.trail.length}`:'Odds for the next piece',last?`★ Drew ${last.word}`:`${s.topK} of ${now.length} kept`)+`<div class="gx-bars">${barsFor(rows,last?.word)}</div>`;
  const status = last ? `Draw ${s.trail.length}: ${last.word} · chance ${pct(last.probability)}. Next leader: ${now[0].word} (${pct(now[0].probability)}).` :
    `${s.topK} of ${now.length} candidates retained · T = ${fmt(s.temperature)}`;
  const alt = [describe(`${status}${sampling?` Context: ${contextSentence(s)||'(empty)'}.`:''}`),distTable(rows)];
  if (last) alt.push(describe('Updated odds for the next draw.'),distTable(now));
  const trail = `<p class="gx-continuation"><bdi>${e(s.sentence.trim()||'(empty prompt)')}</bdi>${s.trail.map((t,i) => ` <strong ${i===s.trail.length-1?'class="gx-new-token"':''}>${e(t.word)}</strong>`).join('')}</p>`;
  return [bars,status,alt,trail];
}
function probabilityStage(sampling) {
  return { ...base,hue:sampling?'red':'blue',family:sampling?'Probe':'Quantity',glyph:sampling?'▲':'■',params:['sentence','temperature','topK',...(sampling?['trail']:[])],targets:['probability','cutoff'],
    render(m,s) {
      const [chart,status,alt,trail] = probabilityFigure(m,s,sampling);
      const controls = sampling ? '<span class="gx-control-label">Prompt → continuation</span>'+slot('trail',trail)+chips('Continuation',button('Draw one token →','draw')+button('Reset draws','reset')) :
        `<div class="gx-controls-grid">${slider('temperature','Temperature',.4,2,.05,s.temperature,'T multiplier')}${slider('topK','Top-k',1,m.decoder.outputs.length,1,s.topK,'tokens')}</div>`;
      return panel(controls,chart,status,alt,`<div class="gx-keys">${link('probability','Kept odds')}${link('cutoff','Top-k cutoff')}</div>`);
    },
    mount(root,m,ctx) {
      return wire(root,ctx,() => {
        const [chart,status,alt,trail] = probabilityFigure(m,ctx.state,sampling);
        sync(root,'temperature',ctx.state.temperature);sync(root,'topK',ctx.state.topK);
        update(root,'chart',chart);readout(root,'status',status);update(root,'alt',alt);update(root,'trail',trail);
        root.querySelector('[data-action="draw"]')?.setAttribute('aria-disabled',String(ctx.state.trail.length>=12));
      },{input:{temperature:v => ctx.set({temperature:+v}),topK:v => ctx.set({topK:+v})},actions:{reset:()=>ctx.set({trail:[],replay:-1}),draw:()=>{
        const {trail} = ctx.state;
        if (trail.length>=12) return;
        const rows = odds(m,ctx.state,true);
        ctx.set({trail:[...trail,{...drawToken(rows,trail.at(-1)?.next ?? m.decoder.seed),rows}],replay:-1});
      }}});
    },
  };
}
export const probabilitiesStage = probabilityStage(false);
export const samplingStage = probabilityStage(true);

function replayFigure(m,s) {
  const i = s.replay < 0 ? s.trail.length-1 : Math.min(s.replay,s.trail.length-1), draw = s.trail[i];
  const rows = draw?.rows ?? odds(m,s,false);
  const r = draw ?? drawToken(rows,m.decoder.seed);
  const segments = rows.filter(t => t.kept).map((t,j) => `<span class="seg-${j%2}${r.word===t.word?' gx-chosen':''}" data-link="segment" style="flex:${t.probability}">${pct(t.probability)}</span>`).join('');
  const title = draw ? `Draw ${i+1} of ${s.trail.length}` : 'Seeded preview';
  const note = `Draw point ${fixed(r.draw,3)} landed in ${r.word}’s ${pct(r.probability)} slice.`;
  const chart = banner(title,'The strip is one whole')+`<div class="gx-strip"><div class="gx-segments">${segments}</div><div class="gx-pin" style="left:${r.draw*100}%" data-link="segment"></div><div class="gx-strip-ends"><span>0</span><span>1</span></div></div>`+
    `<div class="gx-replay-rows">${rows.filter(t=>t.kept).map(t=>`<span ${t.word===r.word?'class="gx-chosen"':''}>${t.word===r.word?'★ ':''}${e(t.word)} <b>${pct(t.probability)}</b></span>`).join('')}</div>`;
  return [chart,note,[describe(`${title}. ${note} Slices are ordered from highest to lowest score.`),distTable(rows)],i];
}
export const replayStage = {
  ...base,hue:'red',family:'Probe',glyph:'▲',params:['sentence','temperature','topK','trail','replay'],targets:['segment'],
  render(m,s) {
    const [chart,status,alt] = replayFigure(m,s);
    return panel(chips('Draw playback',button('← Earlier draw','prev')+button('Later draw →','next')),chart,status,alt,`<div class="gx-keys">${link('segment','Probability slices')}</div>`);
  },mount(root,m,ctx) {
    const by = delta => { const {trail,replay} = ctx.state; if (trail.length) ctx.set({replay:Math.min(trail.length-1,Math.max(0,(replay<0?trail.length-1:replay)+delta))}); };
    return wire(root,ctx,()=>{
      const [chart,status,alt,i] = replayFigure(m,ctx.state);
      update(root,'chart',chart);readout(root,'status',status);update(root,'alt',alt);
      for (const [a,blocked] of [['prev',i<=0],['next',i>=ctx.state.trail.length-1]]) root.querySelector(`[data-action="${a}"]`).setAttribute('aria-disabled',String(blocked));
    },{actions:{prev:()=>by(-1),next:()=>by(1)}});
  },
};
