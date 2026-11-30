import { identifier, items, list, object, paragraph, requireAt } from '../../contracts.mjs';
import { axisName, escape, formatValue } from '../../drawing.mjs';
import { reading, plate, inspectionStyles } from '../language/inspection.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindView, compactPlots, renderView, view, viewSchema } from '../../lib/probe/inner.mjs';

export const id = 'predict-reveal';
export const schema = object({ question: identifier, choices: list(identifier, 2, 5), explanation: identifier, view: viewSchema, answerChoice: identifier, measure: {type:'string',enum:['value','absolute-gap']} }, ['question','choices','explanation','view']);

export function compile({ question, choices, explanation, view, answerChoice, measure }, ctx) {
  const prompt = ctx.claim(question, '/fields/question');
  const options = choices.map((key, i) => ctx.claim(key, `/fields/choices/${i}`));
  requireAt(new Set(options).size === options.length, '/fields/choices', 'Use distinct choices.');
  const answer = ctx.claim(explanation, '/fields/explanation');
  const child = bindView(view, ctx, '/fields/view');
  requireAt(answerChoice === undefined || choices.includes(answerChoice), '/fields/answerChoice', 'Choose one of the checked choice claims.');
  const outcome = answerChoice === undefined ? null : choices.indexOf(answerChoice);
  let plot;
  if (measure) {
    const { kind, spec } = child.inner;
    const gap = measure === 'absolute-gap';
    requireAt(gap ? kind==='grouped-bar' && spec.series.length===2 : kind==='bar','/fields/measure','Choose one bar series for value, or two grouped series for an absolute gap.');
    const rows=options.map(option=>spec.rows.find(row=>row.label===option));
    requireAt(rows.every(Boolean),'/fields/choices','Each choice must name one of the chart rows.');
    const values=rows.map(row=>gap ? +Math.abs(row.values[0]-row.values[1]).toFixed(6) : row.values[0]);
    requireAt(values.every(x=>x>=0) && values[outcome]===Math.max(...values) && values[outcome]>0,'/fields/answerChoice','The marked answer must have a largest positive observation among nonnegative values.');
    const unit=gap && spec.y.unit==='%' ? 'pp' : spec.y.unit;
    const title=gap ? `Absolute gap · ${spec.y.label}${unit==='pp' ? ' (percentage points)' : unit==='1' ? '' : ` (${unit})`}` : axisName(spec.y);
    plot={title,unit,values};
  }
  return { spec: { prompt, options, answer, answerChoice: outcome, view: child.inner, ...(plot && {plot}) }, diagnostics: child.diagnostics,
    alt: [paragraph(prompt), items(options, false), ...(outcome === null ? [] : [paragraph(`Observed choice: ${options[outcome]}.`)]), ...(plot ? [paragraph(`${plot.title}: ${options.map((s,i)=>`${s}: ${formatValue(plot.values[i],plot.unit)}`).join('; ')}.`)] : []), paragraph(answer), ...child.alt] };
}

export function render({ prompt, options, answer, view, plot }, ctx) {
  const measurement = plot && Math.max(...plot.values);
  return `<section class="va-prediction va-control-panel"><strong>Predict</strong><p>${escape(prompt)}</p>
    <ul data-va-static-choices>${options.map(option => `<li><bdi>${escape(option)}</bdi></li>`).join('')}</ul>
    <div class="va-predict-controls" data-va-predict-controls hidden>
      ${measurement ? `<p class="va-predict-axis">${escape(plot.title)}</p>` : ''}
      ${plate('Inspect observed outcomes',`<div role="group" aria-label="Prediction candidates" class="va-predict-plot${measurement ? ' va-predict-bars' : ''}">${options.map((option,i) => `<button type="button" data-va-choice="${i}" aria-pressed="false"><bdi>${escape(option)}</bdi>${measurement ? `<span aria-hidden="true" class="va-predict-track"><span hidden data-va-measured ${reading(`observation-${i}`,option,[['Absolute gap',formatValue(plot.values[i],plot.unit)]])} data-va-hue="blue" style="inline-size:${100*plot.values[i]/measurement}%"></span></span><span class="va-predict-value" hidden data-va-measured>${escape(formatValue(plot.values[i],plot.unit))}</span>` : '<span aria-hidden="true" class="va-predict-symbol">◇</span>'}<small data-va-result></small></button>`).join('')}</div>`)}
      <div><button type="button" data-va-reveal class="va-primary" disabled>Reveal answer</button></div>
      <p data-va-predict-status role="status" aria-atomic="true" class="va-probe-sr"></p>
    </div></section>
    <section class="va-revelation" data-va-answer${measurement && view.kind === 'bar' ? ' data-va-plotted' : ''}><h3>Answer</h3><p>${escape(answer)}</p>${renderView(view, ctx)}</section>`;
}

export function mount(root, spec, runtime) {
  const controls = root.querySelector('[data-va-predict-controls]');
  const choices = root.querySelector('[data-va-static-choices]');
  const answer = root.querySelector('[data-va-answer]');
  const status = controls.querySelector('[data-va-predict-status]');
  const button = controls.querySelector('[data-va-reveal]');
  const candidates = [...controls.querySelectorAll('[data-va-choice]')];
  let dispose, disposeObservations, prediction = null;
  const measurements = [...controls.querySelectorAll('[data-va-measured]')];
  function pick(event) {
    if (!answer.hidden) return;
    prediction = Number(event.currentTarget.dataset.vaChoice);
    candidates.forEach((item,i) => item.setAttribute('aria-pressed',String(i===prediction)));
    button.disabled = false;
    status.textContent = `Prediction selected: ${spec.options[prediction]}`;
  }
  function toggle() {
    if (answer.hidden) {
      answer.hidden = false;
      button.textContent = 'Hide answer';
      button.setAttribute('aria-expanded', 'true');
      answer.classList.add('va-control-enter');
      measurements.forEach(el => {el.hidden=false; el.classList.add('va-control-enter');});
      candidates.forEach((item,i) => {
        item.setAttribute('aria-disabled','true');
        item.querySelector('[data-va-result]').textContent = [i===prediction && 'Predicted',i===spec.answerChoice && 'Observed'].filter(Boolean).join(' · ');
      });
      const chosen = `Your prediction: ${spec.options[prediction]}. `;
      const observed = spec.answerChoice === null ? '' : `Observed: ${spec.options[spec.answerChoice]}. `;
      const delta=spec.plot && +(spec.plot.values[spec.answerChoice]-spec.plot.values[prediction]).toFixed(6);
      const difference=spec.plot ? ` Difference: ${delta}${spec.plot.unit==='1' ? '' : ' '+spec.plot.unit}.` : '';
      status.textContent = `${chosen}${observed}${difference}`;
      if (spec.plot) disposeObservations = runtime?.mountKind?.('bar',controls.querySelector('[data-va-inspection]'),spec);
      if (!answer.hasAttribute('data-va-plotted')) dispose = runtime?.mountKind?.(spec.view.kind, answer.querySelector('.va-probe-inner'), spec.view.spec);
    } else {
      dispose?.(); dispose = undefined;
      disposeObservations?.(); disposeObservations = undefined;
      answer.hidden = true; answer.classList.remove('va-control-enter');
      measurements.forEach(el => {el.hidden=true; el.classList.remove('va-control-enter');});
      candidates.forEach(item => { item.removeAttribute('aria-disabled'); item.querySelector('[data-va-result]').textContent = ''; });
      button.textContent = 'Reveal answer';
      button.setAttribute('aria-expanded', 'false');
      status.textContent = '';
    }
  }
  // The frame alternative contains the answer too. Keep it discoverable, but
  // tell learners that opening it also reveals the outcome.
  const summary = root.parentElement?.querySelector('.va-alt > summary');
  const original = summary?.textContent;
  if (summary) summary.textContent = 'Text alternative (includes answer)';
  controls.hidden = false; choices.hidden = true; answer.hidden = true;
  button.setAttribute('aria-expanded', 'false');
  button.addEventListener('click', toggle);
  candidates.forEach(b => b.addEventListener('click',pick));
  return () => {
    dispose?.(); disposeObservations?.();
    button.removeEventListener('click', toggle);
    controls.hidden = true; choices.hidden = false; answer.hidden = false;
    button.textContent = 'Reveal answer'; button.removeAttribute('aria-expanded'); button.disabled = true; status.textContent = '';
    answer.classList.remove('va-control-enter');
    measurements.forEach(el => {el.hidden=true; el.classList.remove('va-control-enter');});
    candidates.forEach(b => { b.removeEventListener('click',pick); b.removeAttribute('aria-disabled'); b.setAttribute('aria-pressed','false'); b.querySelector('[data-va-result]').textContent=''; });
    if (summary) summary.textContent = original;
  };
}

const scope = '[data-va-kind="predict-reveal"]';
export const styles = inspectionStyles(scope) + compactPlots(scope) + `
${scope} .va-predict-axis { font-size:.875rem; color:var(--va-ink-3); margin:0; }
${scope} .va-predict-plot.va-predict-bars { grid-template-columns: minmax(0,1fr); }
${scope} .va-predict-bars button { grid-template-columns:minmax(9rem,23%) minmax(0,1fr) 5.5rem; gap:4px 12px; justify-items:start; min-block-size:48px; text-align:start; }
${scope} .va-predict-track { grid-column:2; inline-size:100%; block-size:20px; background:var(--va-paper-3); border:1px dashed var(--va-rule); border-inline-start:2px solid var(--va-ink-2); }
${scope} .va-predict-bars [data-va-result] { grid-column:2 / -1; }
${scope} [data-va-result] { font-size:14px; text-decoration:none; }
${scope} [data-va-result] { min-block-size:1lh; }
${scope} .va-predict-value[hidden] { display:block !important; visibility:hidden; }
${scope} .va-predict-bars [data-va-result]:empty::before { content:'\u00a0'; }
${scope} .va-revelation[hidden] { display:block !important; visibility:hidden; }
${scope} .va-revelation[hidden] * { visibility:hidden !important; }
${scope} [data-va-inspection]:has(.va-predict-bars) [data-va-tip-lane]:empty { display:block; block-size:26px; }
${scope} .va-revelation:has([data-va-inspection]):not(:has(.va-inspect-readout)) .va-probe-inner { padding-block-end:26px; }
@media(max-width:450px) {
  ${scope} [data-va-inspection]:has(.va-predict-bars) [data-va-tip-lane]:empty { block-size:44px; }
  ${scope} .va-revelation:has([data-va-inspection]):not(:has(.va-inspect-readout)) .va-probe-inner { padding-block-end:44px; }
}
${scope} .va-predict-track span { display:block; block-size:100%; background:var(--va-hue-mark); }
${scope} .va-predict-bars button[aria-pressed="true"] .va-predict-track { border-style:solid; }
${scope} [aria-disabled="true"] [data-va-measured] { color:var(--va-ink); }
${scope} .va-prediction:has(.va-predict-controls:not([hidden])) + [data-va-plotted] .va-probe-inner { display:none; }
@media (max-width:540px) { ${scope} .va-predict-bars button { grid-template-columns:minmax(0,1fr) 4rem; } ${scope} .va-predict-track { grid-column:1; grid-row:2; } ${scope} .va-predict-bars [data-va-result] { grid-column:1 / -1; } }
${scope} .va-prediction > strong { color: var(--va-hue-ink); }
${scope} .va-predict-controls { display: grid; gap: .75rem; }
${scope} .va-predict-plot { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,8rem),1fr)); gap: .45rem; }
${scope} .va-predict-plot button { min-block-size: 74px; display:grid; place-items:center; align-content:center; gap:.2rem; }
${scope} .va-predict-symbol { color:var(--va-blue-ink); font-size:1.2rem; }
${scope} .va-predict-plot button:has([data-va-result]:not(:empty)) { box-shadow:inset 0 -2px var(--va-blue-mark); }
${scope} .va-predict-controls [data-va-predict-status] { position:static; inline-size:auto; block-size:2lh; clip-path:none; margin:0; color:var(--va-ink-3); font-size:14px; overflow:auto; }
${scope} .va-revelation { margin-block-start: 1rem; border-inline-start: 4px double var(--va-hue-mark); padding-inline-start: .75rem; }
${scope} h3 { margin: 0; font:650 17px var(--va-sans); }
${scope} .va-probe-sr { position: absolute; inline-size: 1px; block-size: 1px; clip-path: inset(50%); overflow: hidden; }
`;

function example(level, caption, prompt, question, options, explanation, labels, unit, measure, series) {
  const example = dataExample(id, level, { caption, prompt, category: 'Group', labels, unit, measure, series, fields: {} });
  const datasets = series.map(([name]) => name);
  const choices = options.map((_, i) => `choice-${i}`);
  for (const [id, text] of [['question', question], ['explanation', explanation], ...choices.map((key, i) => [key, options[i]])]) {
    example.brief.claims.push({ id, text, scope: 'source-backed', sources: ['lesson'], modelInput: 'allow' });
  }
  example.writerPrompt += `\n\nAsk: ${question} Options: ${options.join('; ')}. Reveal: ${explanation}`;
  example.proposal.fields = { question: 'question', choices, explanation: 'explanation',
    answerChoice: choices[2], measure: datasets.length===1 ? 'value' : 'absolute-gap', view: datasets.length === 1 ? view('bar', { dataset: datasets[0] }) : view('grouped-bar', { datasets }) };
  return example;
}

export const examples = [
  example('introductory', 'Which paper bridge carries most?', 'For a school design challenge, invite a prediction before showing the load test.',
    'The bridges use the same sheet of paper. Which shape supported the most mass?', ['Flat sheet', 'Folded channel', 'Accordion'],
    'The accordion carried the most: 210 g, versus 80 g for the channel and 20 g for the flat sheet.', ['Flat sheet', 'Folded channel', 'Accordion'],
    'g', 'Supported mass', [['trial', 'Load at collapse', [20, 80, 210]]]),
  example('advanced', 'A reversal after stratifying clinic data', 'In an epidemiology seminar, ask for a prediction before showing the rates by case severity.',
    'Which comparison has the biggest absolute gap in recovery rates?', ['Mild', 'Severe', 'Overall'],
    'Overall, Clinic A leads by 46 percentage points. In each severity group, Clinic B leads by 10 points. Clinic A has more mild cases (90 of 100 versus 10 of 100), reversing the overall comparison.',
    ['Mild', 'Severe', 'Overall'], '%', 'Recovery rate', [['a', 'Clinic A', [90, 20, 83]], ['b', 'Clinic B', [100, 30, 37]]]),
];
