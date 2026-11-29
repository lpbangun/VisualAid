import { escape } from '../../drawing.mjs';
import { labelFace, readingFace, titleFace } from './figure-type.mjs';

export function sequenceLedger({ steps, edges }, { layer = false, flow = true, prose = false } = {}) {
  return `<ol class="seq-ledger${layer ? ' seq-layer' : prose ? ' seq-prose' : ''}" role="list">${steps.map(({ label, description }, i) => {
    const note = edges[i];
    return `<li><div class="seq-unit"><span class="seq-ordinal" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><div class="seq-content"><h3><bdi>${escape(label)}</bdi></h3><p><bdi>${escape(description)}</bdi></p></div></div>${note ? `<div class="seq-transition"${flow ? ' data-seq-arrow' : ''}><bdi>${escape(note)}</bdi></div>` : ''}</li>`;
  }).join('')}</ol>`;
}
export function ledgerStyles(id) {
  const s = `[data-va-kind="${id}"]`;
  return `
${s} .seq-ledger { list-style: none; max-inline-size: 960px; margin: 0 auto; padding: 0; }
${s} .seq-unit { display: grid; grid-template-columns: 3rem minmax(0, 1fr); align-items: stretch; border: 1px solid var(--va-rule); border-radius: 6px; background: var(--va-paper-2); }
${s} .seq-ordinal { display: grid; place-content: center; border-inline-end: 1px solid var(--va-hue-mark); background: var(--va-hue-tint); color: var(--va-hue-ink); font: ${labelFace()}; }
${s} .seq-content { padding: 10px 13px; }
${s} .seq-content h3 { font: ${titleFace()}; margin: 0; }
${s} .seq-content p { font: ${readingFace()}; margin: 4px 0 0; }
${s} .seq-transition { position: relative; min-block-size: 36px; padding: 7px 0 7px 3.2rem; }
${s} .seq-transition bdi { display: inline-block; background: var(--va-paper); padding: 3px 8px; font: ${readingFace(14)}; }
${s} .seq-transition::before { content: ''; position: absolute; inset-block: 0; inset-inline-start: 1.5rem; border-inline-start: 2px solid var(--va-hue-mark); }
${s} .seq-transition[data-seq-arrow]::after { content: ''; inline-size: 9px; block-size: 9px; position: absolute; inset-block-end: 2px; inset-inline-start: calc(1.5rem - 3.5px); border-inline-end: 2px solid var(--va-hue-mark); border-block-end: 2px solid var(--va-hue-mark); transform: rotate(45deg); }
${s} .seq-prose .seq-unit { border: 0; background: var(--va-paper); }
${s} .seq-prose .seq-ordinal { border: 0; border-radius: 4px; }
${s} .seq-prose .seq-transition::before { border-inline-start: 1px dashed var(--va-rule); }
${s} .seq-prose .seq-transition bdi { color: var(--va-ink-3); font-style: italic; }
${s} .seq-layer .seq-unit { border-inline-start: 5px solid var(--va-hue-mark); }
${s} .seq-layer .seq-ordinal { background: var(--va-paper-3); }
${s} .seq-layer li:nth-child(2n) .seq-ordinal { background: var(--va-hue-tint); }
${s} .seq-layer .seq-transition::before { border-inline-start-style: dashed; }
@media (forced-colors: active) { ${s} .seq-transition::before, ${s} .seq-transition::after, ${s} .seq-ordinal, ${s} .seq-unit { border-color: currentColor; } }`;
}
