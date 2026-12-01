import { escape } from '../../drawing.mjs';
import { operandEdge, relationOperand, relationPart } from '../relation-drawing.mjs';
import { diagram, domPlot, glyph, palette, part, stylesFor } from './inspection.mjs';

export function sequenceLedger({ steps, edges, relationMarks = [] }, { layer = false, prose = false } = {}) {
  return diagram(`<ol class="seq-ledger${layer ? ' seq-layer' : prose ? ' seq-prose' : ' seq-flow'}" ${domPlot}>${steps.map(({label,description},i) => {
    const color=palette(i,layer?steps.length:1), note=edges[i];
    const related=relationOperand(relationMarks,i);
    const unit=part(`<div class="seq-unit" data-va-hue="${color.id}"${operandEdge(related)}> ${layer ? glyph(color) : `<span class="seq-index">${i+1}</span>`}<div><strong><bdi>${escape(label)}</bdi></strong><p><bdi>${escape(description)}</bdi></p></div></div>`, `step-${i}`, label, [['Description',description], ...(layer && note ? [['Next layer', note]] : [])], {order:2*i,hue:color.id,readoutOnly:!layer || !note});
    const cause=relationMarks.find(r=>r.type==='cause'&&r.a.row===i+1);
    const transition=cause ? `<div class="va-rel-transition">${relationPart(cause)}</div>` : note&&!layer ? part(`<div class="seq-transition">${prose?'':'<span aria-hidden="true">↓</span>'}<bdi>${escape(note)}</bdi></div>`, `edge-${i}`, `${label} → ${steps[i+1]?.label ?? ''}`, [['Transition',note]], {order:2*i+1,readoutOnly:true}) : '';
    return `<li>${unit}${related.filter(r=>r.type==='landmark'&&r.a.row===i+1).map(r=>relationPart(r)).join('')}${transition}</li>`;
  }).join('')}</ol>`,layer?'Inspect the layers':'Inspect the steps', 'seq-diagram');
}
export function ledgerStyles(id) {
  const s=`[data-va-kind="${id}"]`;
  return stylesFor(id)+`
${s} .seq-diagram { max-inline-size:39rem; }
${s} .seq-ledger { list-style:none; margin:0; padding:0; }
${s} .seq-unit { display:grid; grid-template-columns:24px minmax(0,1fr); align-items:baseline; gap:10px; padding:9px 12px; border:1px solid var(--va-rule); border-radius:6px; background:var(--va-paper); }
${s} .seq-index { font-size:14px; color:var(--va-blue-ink); font-weight:650; }
${s} .seq-unit strong { font-size:17px; font-weight:650; }
${s} .seq-unit p { margin:3px 0 0; }
${s} .seq-transition { display:flex; align-items:center; gap:13px; padding:5px 12px; min-block-size:32px; color:var(--va-ink-3); }
${s} .seq-transition span { flex:0 0 21px; inline-size:21px; text-align:center; font-size:19px; font-weight:650; color:var(--va-blue-ink); }
${s} .seq-prose .seq-unit { background:transparent; border-color:transparent; }
${s} .seq-prose .seq-transition { margin-inline-start:34px; padding-block-start:0; }
${s} .seq-prose li+li { border-block-start:1px solid var(--va-grid); }
${s} .seq-layer .seq-unit { margin-block-start:-1px; border-radius:0; border-inline-start:4px solid var(--va-hue-mark); background:var(--va-hue-tint); }
${s} .seq-layer li:first-child .seq-unit { border-radius:6px 6px 0 0; }
${s} .seq-layer li:last-child .seq-unit { border-radius:0 0 6px 6px; }
@media (forced-colors:active) { ${s} .seq-layer .seq-unit { border-color:currentColor; } }
`;
}
