// Representative lesson host data, not part of the library. Change only JSON-shaped values to try another lesson.
const source = (id, citation, status = 'illustrative') => ({ id, citation, status });
const lesson = (id, title, objective, context) => ({ id, title, objective, context });
const task = (kind, fact, skill, prompt, challenge = null) => ({ kind, fact, skill, prompt, challenge });
const intent = (id, lesson, task, facts, sources, constraints = {}) => ({ version: 1, id, lesson, task, facts, sources,
  evidence: { kind: 'unknown' }, preferences: { needs: [] }, constraints: { allowVisuals: true, imageMode: 'disabled', reveal: 'observe', ...constraints } });
const fact = (id, kind, refs, fields) => ({ id, kind, refs, ...fields });
const demo = source('demo', 'VisualAid teaching dataset. Numbers are constructed for practice.');
const method = source('method', 'Host-authored task directions and reading method.', 'host-verified');

const water = intent('water-depth', lesson('field-journal', 'Read a water-depth log', 'Compare water depths at two observation times.', 'In this practice field journal, a student records depth at uneven intervals. The main lesson continues whether you open the aid or not.'),
  task('trend', 'depth', 'read-time-plot', 'Trace the observations, then compare the first and last reading.', { from: 'start', to: 'finish' }), [
    fact('depth', 'dataset', ['demo'], { title: 'Practice log · water depth', domain: { kind: 'numeric', label: 'Time since first reading', unit: 'h' }, measure: { label: 'Water depth', unit: 'cm' },
      rows: [{ id: 'start', x: 0, value: 30 }, { id: 'second', x: 2, value: 26 }, { id: 'third', x: 5, value: 28 }, { id: 'finish', x: 9, value: 18 }] }),
    fact('method', 'hint', ['method'], { text: 'Find the first and last observation. Compare their heights or read their two table entries. The spaces between dots represent elapsed time.' }),
  ], [demo, method], { reveal: 'prediction-or-skip' });
const prior = structuredClone(water);
prior.id = 'water-prior';
prior.evidence = { kind: 'demonstrated', skill: 'read-time-plot', exampleId: 'well-log-practice' };

const counts = intent('library-tally', lesson('library-tally', 'Where are the returns?', 'Compare counts in three return trays against a common baseline.', 'This is a practice tally, not a survey of a library.'),
  task('compare', 'tally', 'compare-counts', 'Compare the contents of the blue and green trays.', { from: 'blue', to: 'green' }), [
    fact('tally', 'dataset', ['demo'], { title: 'Returned books by tray', domain: { kind: 'category', label: 'Return tray' }, measure: { label: 'Returned books', unit: 'count' },
      rows: [{ id: 'blue', label: 'Blue tray', value: 7 }, { id: 'green', label: 'Green tray', value: 12 }, { id: 'orange', label: 'Orange tray', value: 0 }] }),
    fact('method', 'hint', ['method'], { text: 'Use the common baseline at the left. A zero means the tray was counted and empty, not that a value is missing.' }),
    fact('tray-note', 'statement', ['method'], { text: 'Each book is tallied once, in the tray where it was returned. Tray color is a label, not a quantity.' }),
  ], [demo, method], { reveal: 'prediction-or-skip' });
const changed = structuredClone(counts);
changed.lesson.title = 'A second tray tally';
changed.facts[0].rows.find(r => r.id === 'green').value = 4;
const words = structuredClone(counts);
words.id = 'tray-text'; words.preferences.needs = ['prefer-text']; words.lesson.title = 'Read the tally without a chart';

const photo = intent('earthrise-observation', lesson('earthrise', 'Look closely at Earthrise', 'Identify features and describe their relative positions without inferring distance.', 'This is an Apollo 8 photograph seen in a reoriented view. Inspect the original pixels; use the markers to locate specific features.'),
  task('inspect-photo', 'frame', 'observe-real-image', 'Find the Earth and the lunar horizon. What separates them in the frame?'), [
    fact('frame', 'photo', ['apollo'], { assetId: 'earthrise', alt: 'A blue-white disk of Earth above a gray, sloping lunar surface; black space separates the two.', overlay: {
      basis: { sha256: '24fd2a4f833534ca6741ed96d03b028ac1d8fda2cd129ded4d208535f541d4da', width: 2400, height: 2400 },
      anchors: [{ x: .608, y: .520, label: 'Earth', description: 'The small illuminated blue-white disk above the foreground.' },
        { x: .42, y: .784, label: 'Lunar horizon', description: 'The upper edge of the gray lunar terrain, where it meets black space.' }],
    } }),
    fact('scale-note', 'statement', ['method'], { text: 'Compare positions within the photograph. This view alone does not give the distance between Earth and Moon.' }),
  ], [source('apollo', 'Bill Anders / NASA, Apollo 8, frame AS08-14-2383. Pinned Commons revision 1301252720.', 'host-verified'), method]);
const scene = intent('observatory-depth', lesson('draw-depth', 'Read depth in an illustration', 'Find one visual cue that makes an object appear farther away.', 'An illustration can be useful here because the scene is fictional. It does not stand in for a real observation.'),
  task('imagine', 'hill', 'find-depth-cue', 'Follow the path toward the observatory. Name a cue that suggests depth.'), [
    fact('hill', 'illustration', ['method'], { brief: 'Draw a fictional small domed hilltop observatory at dusk, with a wide foreground path narrowing toward the building, tall foreground grasses and layered hills. No text or numbers.',
      alternative: 'Picture a wide path winding up a hill. It narrows toward a small domed observatory. Tall dark grasses are in the foreground and layers of hills are visible behind.', aspectRatio: '16:9' }),
  ], [method], { imageMode: 'fixture-only' });
const rule = intent('room-rule', lesson('workshop', 'Check the workshop rule', 'Recall where to return borrowed rulers.', 'One short instruction is enough; no relationship needs a diagram.'),
  task('recall', 'rule', 'recall-rule', 'Where should a borrowed ruler go?'), [fact('rule', 'statement', ['method'], { text: 'Return borrowed rulers to the labeled tray by the door.' })], [method]);
const noFit = intent('video-missing', lesson('observe-practice', 'What happened in the drill?', 'Identify who touched the ball at a specific instant in match footage.', 'The host has no local match footage. An invented or still image cannot answer this question.'),
  task('other', null, 'inspect-match', 'Identify which player touched the ball first.'), [], []);

const layout = (...rows) => ({ version: 1, rows: rows.map(row => row.map(([type, fact]) => ({ type, fact }))) });
const trayLayout = layout([['bars', 'tally'], ['note', 'tray-note']], [['prediction', 'tally'], ['hint', 'method']]);
export const cases = [
  { name: 'field-log', input: water, category: 'Graph · change over time' },
  { name: 'field-log-prior', input: prior, category: 'Timing · prior evidence' },
  { name: 'trays', input: counts, category: 'Graph · compare categories', layout: trayLayout },
  { name: 'trays-updated', input: changed, category: 'Fresh facts · same intent ID', layout: trayLayout },
  { name: 'trays-text', input: words, category: 'Accessibility · table only' },
  { name: 'earthrise', input: photo, category: 'Source photo · annotations', mode: 'photo', layout: layout([['photo', 'frame']], [['note', 'scale-note']]) },
  { name: 'earthrise-unverified', input: photo, category: 'Source photo · rights missing', mode: 'bad-rights' },
  { name: 'observatory', input: scene, category: 'Illustration · offline simulation', mode: 'simulated' },
  ...['disabled', 'unverified', 'unavailable', 'unauthorized'].map(mode => ({ name: `observatory-${mode}`, input: scene, category: `Image gate · ${mode}`, mode })),
  { name: 'workshop-rule', input: rule, category: 'Words only' },
  { name: 'match-footage', input: noFit, category: 'No fit' },
];
