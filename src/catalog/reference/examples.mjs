// Offline, hand-authored source material for the reference modules.
export function specimen(kind, level, { caption, prompt, need = 'other', passage, claims = {}, datasets = [], entities = [], relationships = [], fields, keep = {} }) {
  const id = `${kind}-${level}`;
  const source = { id: 'lesson', status: 'checked', label: 'VisualAid authored example', locator: id, revision: '1' };
  const brief = { version: 2, id, title: caption, objective: prompt,
    task: { id, need, prompt, keep: { entities: [], relationships: [], claims: [], ...keep }, ...(['compare', 'trend'].includes(need) ? { dataset: datasets[0].id } : {}) },
    policy: { visuals: true, interaction: true, preferWords: false, observationConsent: false, followUp: false }, sources: [source],
    claims: Object.entries({ caption, ...claims }).map(([id, text]) => ({ id, text, scope: 'source-backed', sources: [source.id], modelInput: 'allow' })),
    entities, relationships, datasets,
  };
  return { level, writerPrompt: `${level === 'introductory' ? 'Introductory' : 'Advanced'} learner. ${prompt}\n\nSource: ${passage}\n\nPropose kind “${kind}” using only bindings from this brief.`,
    brief, proposal: { version: 1, task: id, kind, caption: 'caption', fields } };
}

export function dataExample(kind, level, { caption, prompt, category, labels, unit, measure, series, fields, x, xUnit }) {
  const claims = {}, entities = [];
  if (!x) labels.forEach((label, i) => {
    const id = `row-${i}`, labelId = `label-${i}`, note = `note-${i}`;
    claims[labelId] = label; claims[note] = `${label} is one category in the source.`;
    entities.push({ id, label: labelId, description: note });
  });
  const datasets = series.map(([id, title, values]) => {
    claims[id] = title;
    return { id, claim: id, kind: x ? 'numeric' : 'category', x: { label: category, ...(x ? { unit: xUnit } : {}) },
      y: { label: measure, unit }, rows: values.map((y, i) => x ? { x: x[i], y } : { entity: entities[i].id, y }) };
  });
  const passage = series.map(([, title, values]) => `${title}: ${values.map((v, i) => `${x ? `${x[i]} ${xUnit}` : labels[i]}, ${v} ${unit}`).join('; ')}.`).join(' ');
  return specimen(kind, level, { caption, prompt, need: x ? 'trend' : 'compare', passage, claims, entities, datasets, fields });
}

export function sequenceExample(kind, level, { caption, prompt, steps, links, kindOfLink }) {
  const claims = {}, entities = [], relationships = [];
  steps.forEach(([label, description], i) => {
    const labelId = `label-${i}`, descriptionId = `description-${i}`;
    claims[labelId] = label; claims[descriptionId] = description;
    entities.push({ id: `part-${i}`, label: labelId, description: descriptionId });
  });
  links.forEach((text, i) => {
    const id = `edge-${i}`; claims[id] = text;
    relationships.push({ id, kind: kindOfLink, from: entities[i].id, to: entities[i + 1].id, claim: id });
  });
  const fields = { sequence: entities.map(e => e.id), links: relationships.map(r => r.id) };
  const passage = steps.map(([label, description], i) => `${label}: ${description}${links[i] ? ` ${links[i]}` : ''}`).join(' ');
  return specimen(kind, level, { caption, prompt, need: kindOfLink === 'flow' ? 'process' : 'spatial', passage, claims, entities, relationships, fields,
    keep: { entities: fields.sequence, relationships: fields.links } });
}
