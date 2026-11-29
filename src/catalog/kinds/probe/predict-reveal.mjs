import { identifier, items, list, object, paragraph, requireAt } from '../../contracts.mjs';
import { escape } from '../../drawing.mjs';
import { dataExample } from '../../reference/examples.mjs';
import { bindView, compactPlots, renderView, view, viewSchema } from '../../lib/probe/inner.mjs';

export const id = 'predict-reveal';
export const schema = object({ question: identifier, choices: list(identifier, 2, 5), explanation: identifier, view: viewSchema });

export function compile({ question, choices, explanation, view }, ctx) {
  const prompt = ctx.claim(question, '/fields/question');
  const options = choices.map((key, i) => ctx.claim(key, `/fields/choices/${i}`));
  requireAt(new Set(options).size === options.length, '/fields/choices', 'Use distinct choices.');
  const answer = ctx.claim(explanation, '/fields/explanation');
  const child = bindView(view, ctx, '/fields/view');
  return { spec: { prompt, options, answer, view: child.inner }, diagnostics: child.diagnostics,
    alt: [paragraph(prompt), items(options, false), paragraph(answer), ...child.alt] };
}

export function render({ prompt, options, answer, view }, ctx) {
  return `<section class="va-prediction"><strong>Predict</strong><p>${escape(prompt)}</p>
    <ul data-va-static-choices>${options.map(option => `<li><bdi>${escape(option)}</bdi></li>`).join('')}</ul>
    <div class="va-predict-controls" data-va-predict-controls hidden>
      <label>Your prediction<select><option value="">Choose an option (optional)</option>${options.map((option, i) => `<option value="${i}">${escape(option)}</option>`).join('')}</select></label>
      <div><button type="button">Reveal answer</button></div>
      <p data-va-predict-status role="status" aria-atomic="true" class="va-probe-sr"></p>
    </div></section>
    <section class="va-revelation" data-va-answer><h3>Answer</h3><p>${escape(answer)}</p>${renderView(view, ctx)}</section>`;
}

export function mount(root, spec, runtime) {
  const controls = root.querySelector('[data-va-predict-controls]');
  const choices = root.querySelector('[data-va-static-choices]');
  const answer = root.querySelector('[data-va-answer]');
  const status = controls.querySelector('[data-va-predict-status]');
  const button = controls.querySelector('button');
  const select = controls.querySelector('select');
  let dispose;
  function toggle() {
    if (answer.hidden) {
      answer.hidden = false;
      button.textContent = 'Hide answer';
      button.setAttribute('aria-expanded', 'true');
      const chosen = select.value === '' ? '' : `Your prediction: ${spec.options[Number(select.value)]}. `;
      status.textContent = `${chosen}${spec.answer}`;
      dispose = runtime?.mountKind?.(spec.view.kind, answer.querySelector('.va-probe-inner'), spec.view.spec);
    } else {
      dispose?.(); dispose = undefined;
      answer.hidden = true;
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
  return () => {
    dispose?.();
    button.removeEventListener('click', toggle);
    controls.hidden = true; choices.hidden = false; answer.hidden = false;
    button.textContent = 'Reveal answer'; button.removeAttribute('aria-expanded'); select.value = ''; status.textContent = '';
    if (summary) summary.textContent = original;
  };
}

const scope = '[data-va-kind="predict-reveal"]';
export const styles = compactPlots(scope) + `
${scope} .va-prediction { border-block-start: 2px solid var(--va-hue-mark); padding: .65rem .75rem; background: var(--va-paper-2); }
${scope} .va-prediction > strong { color: var(--va-hue-ink); }
${scope} .va-predict-controls { display: flex; align-items: end; gap: .6rem; flex-wrap: wrap; }
${scope} label { display: grid; gap: .3em; flex: 1 1 13rem; min-inline-size: 0; font-size: .88rem; font-weight: 650; }
${scope} select { inline-size: 100%; min-block-size: 34px; font: inherit; border: 1px solid var(--va-rule); background: var(--va-paper); color: var(--va-ink); }
${scope} select:focus-visible { outline: 2px solid var(--va-ink); outline-offset: 2px; }
${scope} .va-revelation { margin-block-start: 1rem; border-inline-start: 4px double var(--va-hue-mark); padding-inline-start: .75rem; }
${scope} h3 { margin: 0; font: 700 1rem system-ui,sans-serif; }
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
    view: datasets.length === 1 ? view('bar', { dataset: datasets[0] }) : view('grouped-bar', { datasets }) };
  return example;
}

export const examples = [
  example('introductory', 'Which paper bridge carries most?', 'For a school design challenge, invite a prediction before showing the load test.',
    'The bridges use the same sheet of paper. Which shape supported the most mass?', ['Flat sheet', 'Folded channel', 'Accordion'],
    'The accordion carried the most: 210 g, versus 80 g for the channel and 20 g for the flat sheet.', ['Flat sheet', 'Folded channel', 'Accordion'],
    'g', 'Supported mass', [['trial', 'Load at collapse', [20, 80, 210]]]),
  example('advanced', 'A reversal after stratifying clinic data', 'In an epidemiology seminar, ask for a prediction before showing the rates by case severity.',
    'Clinic A has the higher overall recovery rate. Does it also lead within both severity groups?', ['Yes, in both', 'Only in one', 'No, in neither'],
    'No. Clinic B leads in both groups. Clinic A has more mild cases (90 of 100 versus 10 of 100), which reverses the overall comparison.',
    ['Mild', 'Severe', 'Overall'], '%', 'Recovery rate', [['a', 'Clinic A', [90, 20, 83]], ['b', 'Clinic B', [100, 30, 37]]]),
];
