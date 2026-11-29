import { createHash } from 'node:crypto';
import { specimen } from '../../reference/examples.mjs';
import { png } from './example-rasters.mjs';

const credit = 'VisualAid original test artwork';
const evidence = 'Original synthetic PNG, supplied solely as an offline stand-in for an approved image.';
const sourceUrl = key => `https://example.test/visualaid/${key}`;
const catalogueSource = key => ({ title: key, creator: credit, licence: 'CC0-1.0', sourceUrl: sourceUrl(key), bytesUrl: `${sourceUrl(key)}/png`,
  licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/', licenceEvidence: evidence, checkedOn: '2026-01-01' });
const dimensions = key => ['scope', 'lever'].includes(key) ? [1024, 1024] : [400, 240];
function asset(key, id) {
  const bytes = Buffer.from(png[key], 'base64');
  const sha256 = createHash('sha256').update(bytes).digest('hex'), mime = 'image/png';
  const source = catalogueSource(key), [width, height] = dimensions(key);
  return { basis: { width, height, sha256 }, input: { id, kind: 'photo', bytes,
    rights: { display: { status: 'allow', evidence }, adaptation: { status: 'allow', evidence }, modelIngestion: { status: 'deny' } },
    manifest: { version: 1, id, identity: key, identityEvidence: evidence, creator: credit, sourceUrl: source.sourceUrl,
      bytesUrl: source.bytesUrl, attribution: `${credit} · CC0`, mime, sha256, displayRights: { basis: 'CC0-1.0', evidenceUrl: source.licenceUrl,
        evidence, checkedOn: source.checkedOn }, aiUse: 'not-assessed' } } };
}

const arch = { image: 'arch', subject: 'History of architecture', caption: 'A stone arch and its supports',
  description: 'Wedge-shaped stones make up the curved arch. The apex stone sits between its neighbours; the two piers support the arch.',
  parts: [['Keystone', 'The wedge at the apex joins the two sides of the arch.', [.505, .167]],
    ['Left pier', 'The left pier supports the springing of the arch.', [.205, .60, .093, .25]],
    ['Right pier', 'The right pier supports the opposite springing.', [.705, .60, .088, .25]]],
  links: [[0, 1, 'The left half of the arch spans from the keystone to the left pier.'], [0, 2, 'The right half spans to the right pier.']] };
const scope = { image: 'scope', subject: 'Observational astronomy', caption: 'An optical telescope on a mount',
  description: 'Light enters the wide end of the tube. The mount supports the tube and provides the pivot; the tripod supports the mount.',
  parts: [['Objective', 'Light enters through the lens at the wide end.', [.755, .17, .065, .16]],
    ['Eyepiece', 'The observer looks through the narrower end.', [.14, .435, .125, .095]],
    ['Tube', 'The tube keeps the optics aligned.', [.49, .345]],
    ['Mount pivot', 'Tilting the tube about the pivot changes the elevation.', [.454, .51, .1, .1]],
    ['Tripod', 'Three legs spread the support across the ground.', [.322, .67, .365, .206]]],
  links: [[0, 2, 'The objective is at the front of the tube.'], [1, 2, 'The eyepiece is at the opposite end.'], [2, 3, 'The mount pivots the tube.'], [3, 4, 'The tripod carries the mount.']] };
const lever = { image: 'lever', subject: 'Physics', caption: 'A lever with a load and an effort point',
  description: 'The bar rests on a fulcrum. The load and effort sit on opposite sides, so pressing one side lifts the other.',
  parts: [['Fulcrum', 'The triangular support is the pivot.', [.5, .67]], ['Load', 'The block is the load being lifted.', [.16, .40, .15, .11]],
    ['Effort point', 'This end of the bar receives the effort.', [.817, .45]]],
  links: [[1, 0, 'The load is to the left of the pivot.'], [2, 0, 'The effort is to the right of the pivot.']] };
const dune = { image: 'dune', subject: 'Physical geography', caption: 'Reading the profile of a sand dune',
  description: 'A broad windward slope rises to the crest. The leeward face descends more abruptly, before levelling at the foot.',
  parts: [['Windward slope', 'The slope rises gradually on the windward side.', [.13, .68]], ['Crest', 'The high point separates the two slopes.', [.366, .31]],
    ['Lee face', 'The steeper slope descends on the sheltered side.', [.425, .55]], ['Foot', 'The lee face flattens here.', [.59, .84]]],
  links: [[0, 1, 'The windward slope rises to the crest.'], [1, 2, 'The lee face begins at the crest.'], [2, 3, 'The lee face levels out at the foot.']] };
const levelName = ['introductory', 'advanced'];
const partId = i => `part-${i}`;

function photoExample(kind, n, topic) {
  const { image, subject, caption, description, parts, links } = topic;
  const level = levelName[n];
  const sourced = kind === 'sourced-photo';
  const generated = kind.endsWith('illustration');
  const data = asset(image, 'lesson-image');
  const fields = { asset: 'lesson-image', description: 'description' };
  const claims = { description }, entities = [], relationships = [];
  parts.forEach(([label, note], i) => {
    const id = partId(i);
    claims[`${id}-label`] = label; claims[`${id}-note`] = note;
    entities.push({ id, label: `${id}-label`, description: `${id}-note` });
  });
  const marked = ['annotated-photo', 'hotspot-photo', 'annotated-illustration'].includes(kind);
  if (marked) {
    if (!generated) fields.basis = data.basis;
    fields.annotations = parts.filter(([, , at]) => kind !== 'hotspot-photo' || at.length === 4).map(part => {
      const i = parts.indexOf(part), at = part[2], point = at.length === 2;
      const type = kind === 'hotspot-photo' ? 'hotspot' : i === 0 ? 'callout' : point ? 'pin' : 'region';
      return { entity: partId(i), type, ...(!generated && { geometry: point ? { at } : { box: at } }) };
    });
  }
  if (sourced || generated) {
    fields.parts = parts.map((_, i) => partId(i));
    fields.links = links.map(([from, to, text], i) => {
      const id = `link-${i}`;
      claims[id] = text; relationships.push({ id, from: partId(from), to: partId(to), claim: id, kind: 'linked' });
      return id;
    });
  }
  const goal = ({ 'source-photo': 'Make the overall shape easy to recognise without adding pins.',
    'annotated-photo': 'Help the learner locate the named features without covering them.',
    'hotspot-photo': 'Let the learner inspect one outlined feature at a time.',
    'sourced-photo': 'Find an openly licensed photo that matches the named features; the passage provides no photo.',
    'generated-illustration': 'Request a clean unlabelled illustration. It must not serve as evidence.',
    'annotated-illustration': 'Illustrate the arrangement without any writing in the pixels. Ask to locate and label the named parts.' })[kind];
  const example = specimen(kind, level, { caption, prompt: `${subject}: ${goal}`, fields, claims, entities, relationships,
    passage: [description, ...parts.map(([, note]) => note), ...links.map(([, , text]) => text)].join(' '),
    keep: { claims: ['description'], entities: fields.parts ?? fields.annotations?.map(m => m.entity) ?? [], relationships: fields.links ?? [] } });
  example.brief.task.need = generated ? 'illustrate' : 'photo';
  example.brief.task.asset = fields.asset;
  if (generated || sourced) {
    example.imageFixture = { image, request: { query: caption, subject: { description: caption,
      parts: parts.map(([name], i) => ({ id: partId(i), name })) }, style: { name: 'Notebook study', description: 'Clean forms on a light ground with no lettering.' } },
    regions: Object.fromEntries(parts.map(([, , at], i) => [partId(i), at.length === 2 ? { type: 'point', at } :
      { type: 'box', x: at[0], y: at[1], width: at[2], height: at[3] }])) };
  } else example.assets = [data.input];
  return example;
}

const shadows = { subject: 'Earth science', caption: 'A shadow changes length', compare: 'The higher Sun produces the shorter shadow; the post and camera frame do not move.',
  frames: [['shadow-0', 'Low Sun', 'The shadow stretches well across the ground.'], ['shadow-1', 'High Sun', 'The shadow ends close to the post.']],
  links: ['As the Sun rises in this model, the shadow shortens.'] };
const channels = { subject: 'Fluvial geomorphology', caption: 'A meander is cut off', compare: 'The same reach is shown before and after the cutoff. A shorter active channel bypasses the broad bend.',
  frames: [['channel-0', 'Before cutoff', 'The active channel follows the full meander.'], ['channel-1', 'After cutoff', 'The shorter active route bypasses the abandoned bend, still visible on the floodplain.']] };
const folds = { subject: 'Design and technology', caption: 'From sheet to paper glider',
  frames: [['fold-0', 'Flat sheet', 'The unfolded sheet shows the centre line.'], ['fold-1', 'Centre fold', 'The raised edge meets the centre line.'],
    ['fold-2', 'Nose fold', 'A corner folds in to form a pointed end.'], ['fold-3', 'Wing fold', 'Another crease defines the broad wing.'],
    ['fold-4', 'Glider profile', 'The folded layers form the nose, wings and a central keel.']],
  links: ['Bring one edge to the centre line.', 'Fold a corner inward.', 'Turn down the wing along the next crease.', 'Open the wings to show the keel.'] };

function framesExample(kind, n, { subject, caption, compare, frames, links }) {
  const claims = {}, entities = [], relationships = [], assets = [];
  const fields = { frames: frames.map(([key, title, note], i) => {
    const entity = partId(i), id = `frame-${i}`;
    assets.push(asset(key, id).input);
    claims[`${entity}-label`] = title; claims[`${entity}-note`] = note;
    entities.push({ id: entity, label: `${entity}-label`, description: `${entity}-note` });
    return { entity, asset: id };
  }) };
  if (kind === 'image-sequence') fields.links = links.map((text, i) => {
    const id = `link-${i}`; claims[id] = text;
    relationships.push({ id, from: partId(i), to: partId(i + 1), claim: id, kind: 'flow' });
    return id;
  });
  else { fields.comparison = 'comparison'; claims.comparison = compare; }
  const example = specimen(kind, levelName[n], { caption, claims, entities, relationships, fields,
    prompt: `${subject}: ${kind === 'image-sequence' ? 'Trace the visible stages in order.' : kind === 'before-after' ? 'Let the learner move a divider across the aligned views.' : 'Put the two appearances side by side for comparison.'}`,
    passage: [compare, ...frames.map(([, title, note]) => `${title}: ${note}`), ...(links ?? [])].filter(Boolean).join(' '),
    keep: { entities: entities.map(e => e.id), relationships: fields.links ?? [] } });
  example.assets = assets;
  return example;
}

function gridExample(n) {
  const [subject, caption, key, description, rows, columns, annotations] = n ?
    ['Textile conservation', 'A patch map of a plain weave', 'weave', 'Compare small patches of a weave. At alternating crossings, the vertical thread is above or below the horizontal one.', 4, 6,
      [[1, 1, 'Warp crossing', 'A vertical thread passes above the horizontal thread.'], [2, 3, 'Side-by-side strands', 'Several parallel strands cross this patch.'],
        [3, 4, 'Weft crossing', 'A horizontal thread passes above a vertical one.'], [4, 6, 'Edge sample', 'The same alternation continues at the edge of the image.']]] :
    ['Computer vision', 'Dividing a scene into patches', 'texture', 'The path crosses several patches. Tiles contain local pieces of the scene rather than whole objects.', 2, 3,
      [[1, 1, 'Pond patch', 'This tile includes the round pond.'], [2, 2, 'Path patch', 'A short section of the path crosses this tile.']]];
  const data = asset(key, 'lesson-image');
  const claims = { description }, entities = [];
  const cells = annotations.map(([row, column, label, note], i) => {
    const entity = partId(i);
    claims[`${entity}-label`] = label; claims[`${entity}-note`] = note;
    entities.push({ id: entity, label: `${entity}-label`, description: `${entity}-note` });
    return { row, column, entity };
  });
  const masks = Array.from({ length: rows }, (_, row) => cells.filter(c => c.row === row + 1)
    .reduce((mask, c) => mask + 2 ** (columns - c.column), 0));
  Object.assign(claims, { 'row-masks': 'Numbered patch map', 'column-count': String(columns), 'plain-patch': 'Unnumbered patch', 'named-patch': 'Numbered patch' });
  const datasets = [{ id: 'row-masks', claim: 'row-masks', kind: 'numeric', x: { label: 'Row', unit: '1' },
    y: { label: 'Row mask', unit: '1' }, rows: masks.map((y, i) => ({ x: i + 1, y })) }];
  const patchMap = { dataset: 'row-masks', columns: 'column-count', states: ['plain-patch', 'named-patch'] };
  const example = specimen('image-grid', levelName[n], { caption, prompt: `${subject}: show an equal grid and identify the selected patches.`,
    passage: `${description} Divide into ${rows} rows and ${columns} columns. ${annotations.map(a => a[3]).join(' ')} From top to bottom, the row masks are ${masks.join(', ')}. In each mask, the leftmost column is the most significant bit, 0 means unnumbered and 1 means numbered.`, claims, datasets,
    entities, fields: { asset: 'lesson-image', description: 'description', basis: data.basis, rows, columns, cells, patchMap }, keep: { entities: entities.map(e => e.id) } });
  example.assets = [data.input];
  return example;
}

export function imageExamples(kind) {
  // The browser renderer imports the kind, not its Node-only fixture authoring.
  if (typeof Buffer === 'undefined') return [];
  return levelName.map((_, n) => {
    if (kind === 'image-grid') return gridExample(n);
    if (kind === 'image-sequence') return framesExample(kind, n, n ? folds : shadows);
    if (kind === 'before-after' || kind === 'image-pair') return framesExample(kind, n, n ? channels : shadows);
    if (kind === 'sourced-photo') return photoExample(kind, n, n ? dune : arch);
    if (kind.endsWith('illustration')) return photoExample(kind, n, n ? scope : lever);
    return photoExample(kind, n, n ? scope : arch);
  });
}

// Candidate shape for an offline search or generator adapter used by the examples.
export function exampleCandidate(key, lane) {
  const { basis, input } = asset(key, 'lesson-image');
  const { width, height, sha256 } = basis;
  return { bytes: input.bytes, mime: 'image/png', ...(lane === 'sourced' && {
    size: { width, height, aspect: width === height ? [1, 1] : [5, 3] }, sha256, attribution: catalogueSource(key),
  }) };
}
