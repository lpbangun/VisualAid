'use strict';
(() => {
  const get = id => document.getElementById(id);
  const { audience, lesson, projection } = JSON.parse(get('input').textContent);
  const writer = audience === 'writer';
  get('title').textContent = lesson.title;
  get('objective').textContent = lesson.objective;
  get('prompt').textContent = writer ? lesson.task.prompt : lesson.prompt;
  const gaps = writer ? lesson.task.gaps : lesson.gaps;
  for (const gap of gaps ?? []) {
    const li = document.createElement('li');
    li.textContent = gap;
    get('gaps').append(li);
  }
  get('gaps').hidden = !gaps?.length;
  get('notice').textContent = !projection
    ? 'No aid prepared. Keep the lesson as written and ask the host for missing facts or a better fit.'
    : writer ? 'Inspect only cleared inputs. This draft has not been approved.'
      : 'Human preview only. Review the full task, sources, instruction and rendering before any release. No learner work is saved.';
  if (!projection) return;
  const offer = get('offer'), inspect = get('inspect'), status = get('status');
  const noun = projection.spec.mode === 'words' ? 'words alternative' : 'optional aid';
  offer.textContent = `Open ${noun}`;
  offer.hidden = false;
  let handle;
  offer.onclick = () => {
    if (handle) { handle.destroy(); handle = null; status.textContent = 'Preview closed.'; }
    else { handle = VisualAidExplainerV2.mount(get('slot'), projection); status.textContent = 'Preview open.'; }
    offer.setAttribute('aria-expanded', String(!!handle));
    offer.textContent = `${handle ? 'Close' : 'Open'} ${noun}`;
    inspect.hidden = !handle;
  };
  inspect.onclick = () => {
    const { stage, opened } = handle.snapshot();
    status.textContent = `Preview only · focus: ${stage ?? 'none'} · optional support opened: ${opened.join(', ') || 'none'} · not saved.`;
  };
})();
