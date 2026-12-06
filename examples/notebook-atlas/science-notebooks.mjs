import { registeredKinds } from '../../src/catalog/index.mjs';
import { view } from '../../src/catalog/lib/probe/inner.mjs';
import { lesson, orderedLesson, sequenceOf } from '../../src/catalog/lib/process/evidence.mjs';
import { sceneExample } from '../../src/catalog/lib/scene/core.mjs';
import { spaceExample } from '../../src/catalog/lib/space/examples.mjs';
import { withTextTable } from '../../src/catalog/lib/table-evidence.mjs';
import { dataExample, sequenceExample, specimen } from '../../src/catalog/reference/examples.mjs';
import { extraImageExamples, realImageExamples } from '../catalog-images/specimens.mjs';

const [images, otherImages] = await Promise.all([realImageExamples(), extraImageExamples()]);
const [intro, advanced] = ['introductory', 'advanced'];
const local = (kind, level) => registeredKinds.find(entry => entry.id === kind).examples.find(example => example.level === level);
const image = (kind, level) => images.get(kind).find(example => example.level === level);
const illustration = asset => otherImages.get('annotated-illustration').find(example => example.proposal.fields.asset === asset);
const entry = (example, reading) => ({ example, reading });

const kettle = sequenceExample('flow', intro, {
  caption: 'From the socket to the water',
  prompt: 'Follow energy transferred to water through an electric kettle and show where it changes form.',
  steps: [
    ['Electrical supply', 'The supply transfers energy to the heating element while current flows.'],
    ['Heating element', 'Electrical energy is converted to thermal energy in the resistive element.'],
    ['Water', 'Heat transferred from the element raises the temperature of the water. Some energy also warms the kettle and room.'],
  ],
  links: ['Energy reaches the element through the electrical circuit.', 'A temperature difference drives heat from the element into the water.'],
  kindOfLink: 'flow',
});

const applianceEnergy = dataExample('bar', intro, {
  caption: 'Three appliances for one hour',
  prompt: 'Compare illustrative appliance energy use for the same one-hour running time.',
  category: 'Example appliance', labels: ['LED lamp', 'Laptop', 'Space heater'],
  unit: 'kWh', measure: 'Energy in one hour',
  series: [['energy', 'Energy in one hour', [0.01, 0.06, 1.5]]], fields: { dataset: 'energy' },
});
applianceEnergy.writerPrompt += '\n\nThe examples assume steady power ratings of 10 W, 60 W and 1,500 W respectively. The values are calculated illustrations.';

const heaterPower = dataExample('parameter-probe', advanced, {
  caption: 'How voltage changes heating power',
  prompt: 'Sweep the voltage in an idealized heater model and compare heating power at 30, 60 and 120 ohms.',
  category: 'Element resistance', labels: ['30 Ω', '60 Ω', '120 Ω'], unit: 'W', measure: 'Power',
  series: [['at-60', 'At 60 V', [120, 60, 30]], ['at-90', 'At 90 V', [270, 135, 67.5]], ['at-120', 'At 120 V', [480, 240, 120]]],
  fields: { view: view('bar', { dataset: 'at-60' }), datasets: ['at-60', 'at-90', 'at-120'],
    parameters: [{ label: 'voltage', unit: 'volts', pointer: '/dataset', min: 60, max: 120, step: 30, initial: 60,
      choices: ['at-60', 'at-90', 'at-120'] }] },
});
for (const [id, text] of [['voltage', 'Applied voltage'], ['volts', 'V']]) {
  heaterPower.brief.claims.push({ id, text, scope: 'source-backed', sources: ['lesson'], modelInput: 'allow' });
}
heaterPower.writerPrompt += '\n\nUse Applied voltage as the control label and V as its unit. Values are calculated with P = V²/R for three fixed resistances. For alternating voltage, V is the RMS value.';

const transpiration = sequenceExample('ordered-list', intro, {
  caption: 'When water leaves a leaf',
  prompt: 'Order the movement of water from a vein to the air outside a leaf.',
  steps: [
    ['Water in a vein', 'Liquid water arrives through the xylem.'],
    ['Wet cell walls', 'Water moves to moist mesophyll cell walls and evaporates into internal air spaces.'],
    ['Air outside the leaf', 'Water vapour diffuses out through open stomata when the outside air is drier.'],
  ],
  links: ['Liquid water moves out of the vein into surrounding tissue.', 'Water vapour moves from the air spaces toward the outside.'],
  kindOfLink: 'flow',
});

const vein = sceneExample('schematic-scene', intro, {
  caption: 'Two transport paths through a leaf vein',
  prompt: 'Show the different directions of water delivery and sugar export in a mature source leaf.',
  parts: [
    ['xylem', 'Xylem', 'Water and dissolved minerals arrive at the leaf in the xylem.'],
    ['cells', 'Leaf cells', 'Leaf cells receive water and make sugars during photosynthesis.'],
    ['phloem', 'Phloem', 'Sucrose enters the phloem and can travel to growing or storage tissues.'],
  ],
  links: [
    ['water', 'flow', 'xylem', 'cells', 'Water travels from xylem to leaf tissue.'],
    ['sugar', 'flow', 'cells', 'phloem', 'Sucrose travels from leaf tissue to phloem.'],
  ],
  fields: { parts: [
    { entity: 'xylem', box: { x: 1, y: 2, width: 7, height: 3 }, labelAt: { x: 4, y: 0 } },
    { entity: 'cells', shape: 'ellipse', box: { x: 14, y: 8, width: 9, height: 6 }, labelAt: { x: 18, y: 6 } },
    { entity: 'phloem', box: { x: 1, y: 17, width: 7, height: 3 }, labelAt: { x: 4, y: 23 } },
  ], relations: ['water', 'sugar'] },
});

const gasActors = {
  outside: ['Outside air', 'The atmosphere provides carbon dioxide and can receive oxygen released in light.'],
  airspace: ['Leaf air space', 'Connected gaps link an open pore and the moist cell walls.'],
  cells: ['Mesophyll', 'Photosynthesizing tissue can have net carbon dioxide uptake and oxygen release.'],
};
const gasMoves = [
  ['in-pore', 'outside', 'airspace', 'Carbon dioxide diffuses from outside air through an open pore.', 'CO₂ enters'],
  ['in-wall', 'airspace', 'cells', 'Carbon dioxide crosses the moist cell walls and reaches photosynthetic cells.', 'CO₂ inward'],
  ['out-wall', 'cells', 'airspace', 'Oxygen from photosynthesis diffuses into the air space.', 'O₂ outward'],
  ['out-pore', 'airspace', 'outside', 'Oxygen can diffuse through the open pore to the atmosphere.', 'O₂ leaves'],
];
const gasSteps = Object.fromEntries(gasMoves.map(([id, , , note, label]) => [`step-${id}`, [label, note]]));
const gasOrder = orderedLesson(Object.keys(gasSteps), [
  'For carbon dioxide, the pore is followed by the cell wall.',
  'The oxygen path starts in the mesophyll.',
  'For oxygen, the air space leads to the open pore.',
]);
const gases = lesson('exchange', advanced, {
  caption: 'Two gases through the same pore',
  prompt: 'Trace the inward CO₂ path and outward O₂ path in a lit leaf with net photosynthesis.',
  parts: { ...gasActors, ...gasSteps },
  links: [...gasMoves.map(move => move.slice(0, 4)), ...gasOrder],
  fields: { actors: Object.keys(gasActors), messages: gasMoves.map(([id]) => id), order: sequenceOf(Object.keys(gasSteps), gasOrder) },
});

const carbonGain = dataExample('line', advanced, {
  caption: 'When a leaf gains carbon',
  prompt: 'Locate where modeled net carbon uptake crosses zero and where more light adds little uptake.',
  category: 'Incident photon flux', x: [0, 50, 100, 200, 400, 800], xUnit: 'µmol/m²/s',
  measure: 'Net CO₂ uptake', unit: 'µmol/m²/s', series: [['leaf', 'Illustrative light response', [-2, 0, 2.1, 5.3, 8.1, 9]]],
  fields: { dataset: 'leaf', relations: [{ type: 'reference', claim: 'zero', value: 0, label: 'balance' }] },
});
for (const [id, text] of [['balance', 'Net zero'], ['zero', '0']]) {
  carbonGain.brief.claims.push({ id, text, scope: 'source-backed', sources: ['lesson'], modelInput: 'allow' });
}
carbonGain.writerPrompt += '\n\nThe reference is Net zero at 0. This is an illustrative response at a fixed temperature and carbon dioxide level. Negative values indicate net CO₂ release.';

const pigment = dataExample('grouped-bar', advanced, {
  caption: 'Two pigments absorb different wavelengths',
  prompt: 'Compare the normalized absorption of isolated chlorophyll a and b at three illustrative wavelengths.',
  category: 'Wavelength', labels: ['435 nm', '460 nm', '660 nm'], unit: '1', measure: 'Relative absorption',
  series: [['chl-a', 'Chlorophyll a', [1, 0.25, 0.85]], ['chl-b', 'Chlorophyll b', [0.4, 1, 0.28]]],
  fields: { datasets: ['chl-a', 'chl-b'] },
});
pigment.writerPrompt += '\n\nThese are schematic relative values for isolated pigments, each normalized to its own highest value in this comparison.';

const ramp = spaceExample('coordinate-plane', intro, {
  caption: 'Measuring the slope of a ramp',
  prompt: 'Show a rise of 3 m for a horizontal run of 6 m and mark the slope triangle.',
  passage: 'The two surveyed positions are Foot (0, 0) and Top (6, 3), with coordinates given as horizontal distance and height in metres. The straight ramp rises 3 m in 6 m horizontally. Its slope is 0.5.',
  names: [['Foot', 'The ramp starts at ground height.'], ['Top', 'The top is 3 m above the base.']],
  claims: { ramp: 'Ramp', ratio: 'Rise over run' },
  numeric: [['profile', 'Ramp profile', { label: 'Horizontal distance', unit: 'm' }, { label: 'Height', unit: 'm' }, [[0, 0, 0], [6, 3, 1]]]],
  fields: { dataset: 'profile', segments: [{ from: 'point-1', to: 'point-2', claim: 'ramp' }],
    relations: [{ type: 'slope', from: 1, to: 2, value: 0.5, label: 'ratio' }] },
});

const lineTerms = [
  ['y', 'The height at a chosen horizontal position.'],
  ['m', 'The change in height for each unit of horizontal distance. Negative m means the line descends to the right.'],
  ['x', 'The signed horizontal distance from the reference position.'],
  ['b', 'The height at the reference position x = 0.'],
];
const lineClaims = { formula: 'y = m*x + b' };
const lineEntities = lineTerms.map(([label, meaning], index) => {
  const id = `term-${index}`;
  lineClaims[`${id}-label`] = label;
  lineClaims[`${id}-meaning`] = meaning;
  return { id, label: `${id}-label`, description: `${id}-meaning` };
});
const slopeEquation = withTextTable(specimen('equation-breakdown', intro, {
  caption: 'Steepness and reference height',
  prompt: 'Distinguish the coefficient that sets a line’s slope from the term that sets its height at x = 0.',
  passage: `A line can be written y = m*x + b. ${lineTerms.map(([term, meaning]) => `${term} means ${meaning}`).join(' ')}`,
  claims: lineClaims, entities: lineEntities,
  fields: { formula: 'formula', annotations: lineEntities.map(entity => entity.id) },
  keep: { claims: ['formula'], entities: lineEntities.map(entity => entity.id) },
}), 'Line equation terms', ['Term', 'Meaning'],
lineEntities.map(({ label, description }) => [{ claim: label }, { claim: description }]));

const profileStep = spaceExample('function-plot', advanced, {
  caption: 'A secant approaches the tangent',
  prompt: 'Compare two nearby secants on the same quadratic at x = 1 and check their relation to the derivative.',
  passage: 'For f(x) = x² on [0, 3], checked points are (0, 0), (1, 1), (1.5, 2.25), (2, 4) and (3, 9). The slopes from x = 1 to x = 2 and x = 1.5 are 3 and 2.5. The derivative at x = 1 is 2, and the tangent through (1, 1) is y = 2x − 1.',
  claims: { f: 'x^2', name: 'Quadratic', tangent: '2*x - 1', 'tangent-name': 'Tangent at x = 1', wide: 'Step of 1', narrow: 'Step of 0.5' },
  numeric: [['profile', 'Quadratic checkpoints', { label: 'Input x', unit: '1' }, { label: 'Height', unit: '1' },
    [[0, 0], [1, 1], [1.5, 2.25], [2, 4], [3, 9]]]],
  fields: { dataset: 'profile', curves: [{ formula: 'f', name: 'name' }, { formula: 'tangent', name: 'tangent-name' }], domain: [0, 3], yDomain: [-1, 10],
    relations: [{ type: 'slope', from: 2, to: 4, value: 3, label: 'wide' }, { type: 'slope', from: 2, to: 3, value: 2.5, label: 'narrow' }] },
});

const directions = dataExample('parameter-probe', advanced, {
  caption: 'The same surface slopes differently by direction',
  prompt: 'Choose a compass direction and compare the signed change in height per metre traveled on three model planes.',
  category: 'Model surface', labels: ['Plane A', 'Plane B', 'Plane C'], unit: 'm/m', measure: 'Directional slope',
  series: [['east', 'East', [3, -4, 0]], ['north', 'North', [4, 3, -5]],
    ['west', 'West', [-3, 4, 0]], ['south', 'South', [-4, -3, 5]]],
  fields: { view: view('bar', { dataset: 'east' }), datasets: ['east', 'north', 'west', 'south'],
    parameters: [{ label: 'direction', pointer: '/dataset', min: 0, max: 3, step: 1, initial: 0,
      tickLabels: ['east', 'north', 'west', 'south'], choices: ['east', 'north', 'west', 'south'] }] },
});
directions.brief.claims.push({ id: 'direction', text: 'Direction of travel', scope: 'source-backed', sources: ['lesson'], modelInput: 'allow' });
directions.writerPrompt += '\n\nThe planes are z = 3x + 4y, z = −4x + 3y and z = −5y, where x points east and y points north. The selectable directions are East, North, West and South.';

const particleParts = {
  first: ['2 H₂ molecules', 'There are two H₂ molecules, with four H atoms in total.'],
  second: ['1 O₂ molecule', 'There is one O₂ molecule, with two O atoms.'],
  product: ['2 H₂O molecules', 'There are two H₂O molecules, with four H and two O atoms in total.'],
  count: ['Count the reactants', 'Together the reactants have four H atoms and two O atoms.'],
  rearrange: ['Follow the rearrangement', 'The bonds change, and the atoms are found in new combinations.'],
  verify: ['Count the products', 'The two water molecules still contain four H and two O atoms.'],
};
const particleOrder = orderedLesson(['count', 'rearrange', 'verify'], ['Follow the same atoms into the products.', 'Compare the atom totals on both sides.']);
const particles = lesson('staged-scene', intro, {
  caption: 'Atoms before and after water forms',
  prompt: 'Compare the reactant and product inventories for 2 H₂ + O₂ → 2 H₂O.',
  parts: particleParts,
  links: [['hydrogen-path', 'first', 'product', 'The four hydrogen atoms end up in water.'],
    ['oxygen-path', 'second', 'product', 'The two oxygen atoms end up in water.'], ...particleOrder],
  fields: {
    parts: [
      { entity: 'first', shape: 'rect', x: 20, y: 26, width: 124, height: 55 },
      { entity: 'second', shape: 'rect', x: 20, y: 152, width: 124, height: 55 },
      { entity: 'product', shape: 'rect', x: 292, y: 86, width: 153, height: 59, firstStage: 2 },
    ],
    relations: ['hydrogen-path', 'oxygen-path'],
    order: sequenceOf(['count', 'rearrange', 'verify'], particleOrder),
    focus: [['first', 'second'], ['first', 'second', 'product'], ['product']],
  },
});

const tabletRate = dataExample('area', intro, {
  caption: 'Gas collects, then the reaction slows',
  prompt: 'Show how the volume of gas collected during a fizzing reaction accumulates and levels off.',
  category: 'Elapsed time', x: [0, 10, 20, 30, 40, 50], xUnit: 's', unit: 'mL', measure: 'Collected gas volume',
  series: [['gas', 'Illustrative gas collection', [0, 23, 42, 53, 57, 58]]], fields: { dataset: 'gas' },
});
tabletRate.writerPrompt += '\n\nThe data are illustrative volumes accumulated during the reaction of an effervescent tablet in water.';

const warmCold = dataExample('predict-reveal', intro, {
  caption: 'Heating changes how quickly product appears',
  prompt: 'Compare how quickly equal amounts of reactants reach the same final gas volume in an idealized closed collection system.',
  category: 'Elapsed time', x: [0, 10, 20, 40, 60, 100], xUnit: 's', unit: 'mL', measure: 'Gas at a common measurement temperature',
  series: [['warm', 'Warm reaction', [0, 30, 45, 57, 60, 60]], ['cool', 'Cool reaction', [0, 11, 23, 41, 53, 60]]],
  fields: { question: 'race', choices: ['warm', 'cool', 'tie'], answerChoice: 'warm',
    explanation: 'outcome', view: view('multi-line', { datasets: ['warm', 'cool'] }) },
});
const heatingClaims = {
  race: 'Which reaction reaches 50 mL first?',
  tie: 'Both at the same time',
  outcome: 'The warm reaction reaches 50 mL first. Both end at 60 mL. A faster reaction can reach the same final yield in less time.',
};
for (const [id, text] of Object.entries(heatingClaims)) {
  warmCold.brief.claims.push({ id, text, scope: 'source-backed', sources: ['lesson'], modelInput: 'allow' });
}
warmCold.writerPrompt += `\n\nIllustrative values assume equal reactant amounts and gas volumes compared under the same temperature and pressure. ${Object.values(heatingClaims).join(' ')}`;

const intervalSamples = {
  zero: ['0 s', '0 mL of product gas has collected.'], ten: ['10 s', '24 mL of product gas has collected.'],
  twenty: ['20 s', '40 mL of product gas has collected.'], thirty: ['30 s', '48 mL of product gas has collected.'],
  forty: ['40 s', '52 mL of product gas has collected.'],
};
const intervalStages = {
  early: ['First 10 s', 'The change is 24 mL in 10 s, or 2.4 mL/s.'],
  next: ['10 to 20 s', 'The change is 16 mL in 10 s, or 1.6 mL/s.'],
  later: ['20 to 30 s', 'The change is 8 mL in 10 s, or 0.8 mL/s.'],
  last: ['30 to 40 s', 'The change is 4 mL in 10 s, or 0.4 mL/s.'],
};
const intervalIds = Object.keys(intervalStages);
const intervalOrder = orderedLesson(intervalIds, [
  'Move one measurement forward so 10 seconds becomes the start of the interval.',
  'Move the measurement window to 20–30 seconds.',
  'Move the measurement window to 30–40 seconds.',
]);
const intervalRate = lesson('sequence-strip', intro, {
  caption: 'Rates between two measurements',
  prompt: 'Slide the two-point window across this illustrative reaction record and compare average rates.',
  parts: { ...intervalSamples, ...intervalStages }, links: intervalOrder,
  extra: { 'v-zero': '0 mL', 'v-ten': '24 mL', 'v-twenty': '40 mL', 'v-thirty': '48 mL', 'v-forty': '52 mL' },
  fields: { items: Object.keys(intervalSamples), order: sequenceOf(intervalIds, intervalOrder), width: 2, starts: [0, 1, 2, 3],
    values: Object.keys(intervalSamples).map(id => `v-${id}`) },
});

const catalyst = dataExample('multi-line', advanced, {
  caption: 'A catalyst changes the energy barrier',
  prompt: 'Compare illustrative catalyzed and uncatalyzed energy paths over the same net reaction.',
  category: 'Reaction progress', x: [0, 0.25, 0.5, 0.75, 1], xUnit: '1', unit: 'kJ/mol', measure: 'Relative energy',
  series: [['uncatalyzed', 'Uncatalyzed path', [30, 59, 88, 47, 15]], ['catalyzed', 'Catalyzed path', [30, 47, 55, 32, 15]]],
  fields: { datasets: ['uncatalyzed', 'catalyzed'] },
});
catalyst.writerPrompt += '\n\nThe data are schematic. Reaction progress represents a pathway coordinate. Activation energy is the gap from the reactant level to the peak.';

const initialRates = dataExample('scatter', advanced, {
  caption: 'Doubling a concentration quadruples the initial rate',
  prompt: 'Identify the power-law dependence in idealized initial-rate data with all other concentrations held fixed.',
  category: 'Initial concentration of A', x: [0.05, 0.1, 0.15, 0.2, 0.25], xUnit: 'mol/L',
  measure: 'Initial reaction rate', unit: 'mmol/L/s',
  series: [['rate', 'Model rates', [0.5, 2, 4.5, 8, 12.5]]], fields: { datasets: ['rate'] },
});
initialRates.writerPrompt += '\n\nThese model values have a second-order dependence on A. To check the exponent, compare points where the concentration doubles.';

export const scienceNotebooks = [
  {
    slug: 'power-in-the-home', title: 'Power in the home',
    intro: 'Follow energy from a circuit to an appliance and then to the meter. Compare what a switch, a breaker, a transformer and a change in voltage each do.',
    entries: [
      entry(local('network-schematic', intro), 'Trace the whole loop with your finger. Which small gap decides whether current can flow through the lamp?'),
      entry(kettle, 'After the element converts electrical energy, where does the thermal energy go?'),
      entry(applianceEnergy, 'If the lamp runs for ten hours and the heater runs for one, which still uses more energy? Read the units before comparing.'),
      entry(local('system-3d', intro), 'Select the tripped branch in the model. Which loads still have a complete path to the supply?'),
      entry(image('hotspot-photo', advanced), 'Inspect the meter window and its kWh marking. Which part tells you accumulated energy, and which part moves as electricity is used?'),
      entry(illustration('transformer-layers'), 'Find both windings and the core they share. What feature can couple the windings across the gap between their wires?'),
      entry(local('analogy-map', advanced), 'Use the water circuit to predict what changes when a path gets harder to move through, then check where that analogy ends.'),
      entry(heaterPower, 'Double the applied voltage from 60 V to 120 V. Compare one resistance at both settings. How does the result follow from the square in P = V²/R?'),
    ],
  },
  {
    slug: 'inside-a-leaf', title: 'Inside a leaf',
    intro: 'Look at the surface, the tissues underneath and the paths that connect them. Then compare responses to different light levels and wavelengths.',
    entries: [
      entry(image('image-pair', intro), 'Which view makes surface texture easiest to see? Find an opening in each image before comparing the details around it.'),
      entry(image('annotated-illustration', intro), 'Find the tightly packed cells and the layer with gaps. In which layer can air move more easily?'),
      entry(vein, 'Follow each arrow from its start. Where does water leave a transport tissue, and where does sugar enter one?'),
      entry(transpiration, 'At which step does liquid become vapour? Identify the step where vapour reaches the outside air.'),
      entry(local('model-3d', advanced), 'Rotate the cutaway and isolate the waxy layer. Which tissue lies against it, and where could the exposed cut face give the wrong impression about water loss?'),
      entry(gases, 'Trace one gas all the way through the pore and to the mesophyll. Then trace the other gas along the reverse route.'),
      entry(carbonGain, 'Read the zero crossing, then compare the change over two intervals at high light. What does the slope tell you about how much extra CO₂ the leaf takes up?'),
      entry(pigment, 'Find a wavelength where chlorophyll b has the larger relative absorption. What could a leaf gain from having both pigment types?'),
    ],
  },
  {
    slug: 'slopes-and-surfaces', title: 'Slopes and surfaces',
    intro: 'Begin with slopes you can measure. Then look at slopes that change with position and surfaces whose steepest direction changes as you move.',
    entries: [
      entry(ramp, 'Find the horizontal leg of the triangle. Why would measuring the diagonal instead give a different number?'),
      entry(slopeEquation, 'Put x = 0 into the formula to find the starting height. Which symbol would you change to tilt the line while keeping that height?'),
      entry(local('contour', intro), 'Walk around one ring in your imagination. Which direction would you have to turn to start changing elevation?'),
      entry(local('surface-3d', intro), 'Rotate the bowl and compare two routes that start at its centre. Where would each route be flattest?'),
      entry(profileStep, 'Compare the two secants starting at x = 1. Which one gives a closer estimate of the local slope?'),
      entry(local('parametric-curve', advanced), 'The path crosses itself. Compare the direction of travel on the two visits to the crossing, even though the position is identical.'),
      entry(local('vector-field', advanced), 'Find the directions along which arrows lead toward the saddle and the directions along which they lead away. What happens if you start slightly off one of those axes?'),
      entry(directions, 'Reverse your direction along one surface. Which slopes change sign, and on which surface can you walk east or west without changing height?'),
    ],
  },
  {
    slug: 'reactions-and-rates', title: 'Reactions and rates',
    intro: 'Track what stays the same when substances react, then look at what makes a reaction speed up or slow down. Read changes in amount, slopes and energy barriers as separate clues.',
    entries: [
      entry(particles, 'Count atoms of each element on both sides. Which count changes when you count whole molecules instead?'),
      entry(tabletRate, 'Point to the steepest part of the curve. During an equal span of time there and near the end, which interval adds more gas?'),
      entry(intervalRate, 'Advance one window at a time. As the total amount of gas rises, what happens to the amount added in the next ten seconds?'),
      entry(warmCold, 'Make a prediction, then reveal the curves. Compare the last point on each curve and explain what changed between the trials.'),
      entry(initialRates, 'Compare 0.05 with 0.10 mol/L, then 0.10 with 0.20 mol/L. What multiplier in rate repeats both times?'),
      entry(local('definition-card', advanced), 'Assign an oxidation state before and after the change. Which species lost electrons, and where did they go?'),
      entry(catalyst, 'Compare the reactant and product levels, then compare both peaks to the reactant level. Which energy difference changes with the catalyst?'),
      entry(local('surface-3d', advanced), 'Rotate the energy surface. Find where one direction crosses a barrier and the perpendicular direction rises away from the saddle.'),
    ],
  },
];
