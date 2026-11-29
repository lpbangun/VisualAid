import { sequenceExample } from '../../reference/examples.mjs';
import { bindSequence, sequenceSchema } from '../../reference/sequence.mjs';
import { escape } from '../../drawing.mjs';
import { interfaceFace, labelFace, readingFace, titleFace } from '../../lib/process/figure-type.mjs';

export const id = 'ordered-list';
export const schema = sequenceSchema;
export const compile = (fields, ctx) => bindSequence(fields, ctx, ['flow', 'above']);
export function render({ steps, edges }) {
  return `<div class="ol-sheet"><div class="ol-controls" hidden><span aria-live="polite"></span><button type="button">Previous</button><button type="button">Next</button></div><ol aria-label="Steps in order">${steps.map((s,i)=>`<li data-ol-row><span aria-hidden="true" class="ol-number">${String(i+1).padStart(2,'0')}</span><div class="ol-content"><h3><bdi>${escape(s.label)}</bdi></h3><p><bdi>${escape(s.description)}</bdi></p>${edges[i]?`<p class="ol-link">↳ <bdi>${escape(edges[i])}</bdi></p>`:''}</div></li>`).join('')}</ol></div>`;
}
export function mount(root, { steps }) {
  const control=root.querySelector('.ol-controls'), [status,back,next]=control.children;
  const rows=[...root.querySelectorAll('[data-ol-row]')];
  let cursor=0;
  const show=()=>{
    status.textContent=`Step ${cursor+1} of ${steps.length} · ${steps[cursor].label}`;
    rows.forEach((row,i)=>{ if(i===cursor) row.setAttribute('aria-current','step'); else row.removeAttribute('aria-current'); });
    back.setAttribute('aria-disabled',String(cursor===0)); next.setAttribute('aria-disabled',String(cursor===steps.length-1));
  };
  const prev=()=>{ if(cursor>0){cursor--;show();} }, advance=()=>{if(cursor<steps.length-1){cursor++;show();}};
  back.addEventListener('click',prev); next.addEventListener('click',advance);
  show(); control.hidden=false;
  return ()=>{back.removeEventListener('click',prev);next.removeEventListener('click',advance);control.hidden=true;status.textContent='';rows.forEach(row=>row.removeAttribute('aria-current'));back.removeAttribute('aria-disabled');next.removeAttribute('aria-disabled');};
}
const s = '[data-va-kind="ordered-list"]';
export const styles = `
${s} .ol-sheet { max-inline-size:960px; }
${s} .ol-controls { display:grid; grid-template-columns:minmax(0,1fr) auto auto; align-items:center; gap:6px; background:var(--va-paper-2); border:1px solid var(--va-grid); border-radius:6px; padding:8px; margin-block-end:12px; }
${s} .ol-controls span { font:${labelFace()}; color:var(--va-hue-ink); }
${s} button { font:${interfaceFace()}; min-block-size:32px; }
@media (max-width:480px) { ${s} .ol-controls span { grid-column:1/-1; } ${s} button { grid-row:2; } ${s} button:first-of-type { grid-column:2; } ${s} button:last-of-type { grid-column:3; } }
${s} button[aria-disabled=true] { border-style:dashed; color:var(--va-muted); }
${s} ol { list-style:none; margin:0; padding:0; }
${s} li { display:grid; grid-template-columns:42px minmax(0,1fr); position:relative; padding-block:0 9px; gap:8px; }
${s} li:not(:last-child)::before { content:''; position:absolute; inset-block:17px -16px; inset-inline-start:16px; border-inline-start:2px solid var(--va-rule); }
${s} .ol-number { position:relative; display:grid; place-items:center; inline-size:34px; block-size:32px; background:var(--va-paper); border:1px solid var(--va-rule); border-radius:4px; font:${labelFace()}; }
${s} .ol-content { padding:8px 10px; border:1px solid var(--va-grid); border-radius:5px; }
${s} [aria-current=step] .ol-number { background:var(--va-hue-tint); border:2px solid var(--va-hue-ink); }
${s} [aria-current=step] .ol-content { border-inline-start:3px solid var(--va-hue-mark); background:var(--va-paper-2); }
${s} h3 { margin:0; font:${titleFace()}; }
${s} p { margin:3px 0; font:${readingFace()}; }
${s} .ol-link { margin-block-start:6px; color:var(--va-ink-3); font-style:italic; }
@media (forced-colors:active) { ${s} [aria-current=step] :is(.ol-number,.ol-content) { border-color:currentColor; } }`;

export const examples = [
  sequenceExample(id, 'introductory', { caption: 'Checking out a library book', prompt: 'State the steps in reading order.', kindOfLink: 'flow',
    steps: [['Choose', 'Pick a book.'], ['Scan', 'Scan its barcode.'], ['Borrow', 'Take the checked-out book home.']], links: ['Take the chosen book to the scanner.', 'A successful scan records the loan.'] }),
  sequenceExample(id, 'advanced', { caption: 'Survey data before publication', prompt: 'Keep the dependency between each pair of steps explicit.', kindOfLink: 'flow',
    steps: [['Define the denominator', 'Write down which responses are eligible and how missing answers will be counted.'], ['Collect', 'Record each response without putting names in the analysis table.'], ['Screen', 'Flag duplicates and mark missing answers separately from zero.'], ['Aggregate', 'Use the eligible responses to calculate each count and its denominator.'], ['Review disclosure risk', 'Check whether small counts could identify a respondent before releasing any table.'], ['Publish', 'Release the eligible aggregate results with their denominator and missing-data note.']],
    links: ['Apply the written rule consistently.', 'Screen the collected records before counting.', 'The screening flags determine eligibility.', 'Send only the proposed tables to disclosure review.', 'Release only the aggregates that passed review.'] }),
];
