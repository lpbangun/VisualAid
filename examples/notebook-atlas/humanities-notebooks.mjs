import { registeredKinds } from '../../src/catalog/index.mjs';
import { specimen, dataExample, sequenceExample } from '../../src/catalog/reference/examples.mjs';
import { lesson, orderedLesson } from '../../src/catalog/lib/process/evidence.mjs';
import { relationExample } from '../../src/catalog/lib/structure/relations.mjs';
import { spaceExample } from '../../src/catalog/lib/space/examples.mjs';
import { withTextTable } from '../../src/catalog/lib/table-evidence.mjs';
import { realImageExamples } from '../catalog-images/specimens.mjs';

const intro = 'introductory';
const advanced = 'advanced';
const entry = (example, reading) => ({ example, reading });

function registered(kind, level) {
  return registeredKinds.find(module => module.id === kind).examples.find(example => example.level === level);
}

function atLevel(example, level, prompt) {
  const copy = { ...example, brief: structuredClone(example.brief), proposal: structuredClone(example.proposal) };
  const id = `${copy.proposal.kind}-${level}`;
  copy.level = level;
  copy.brief.id = id;
  copy.brief.task.id = id;
  copy.brief.task.prompt = prompt;
  copy.brief.objective = prompt;
  copy.proposal.task = id;
  const source = copy.writerPrompt.slice(copy.writerPrompt.indexOf('\n\nSource:'));
  copy.writerPrompt = `${level === intro ? 'Introductory' : 'Advanced'} learner. ${prompt}${source}`;
  return copy;
}

function namedEntities(claims, rows) {
  return rows.map(([id, label, description]) => {
    claims[`${id}-label`] = label;
    claims[`${id}-note`] = description;
    return { id, label: `${id}-label`, description: `${id}-note` };
  });
}

function modelTokens() {
  const pieces = [['Re', 'word-piece'], ['check', 'word-piece'], [' the', 'word-piece'], [' list', 'word-piece'], ['.', 'punctuation']];
  const claims = { text: pieces.map(([piece]) => piece).join('') };
  const entities = namedEntities(claims, [
    ['word-piece', 'Word piece', 'A token can cover part of a word or include a leading space.'],
    ['punctuation', 'Punctuation', 'This tokenizer gives the period its own token.'],
  ]);
  let end = 0;
  return specimen('token-strip', intro, {
    caption: 'A sentence becomes five tokens',
    prompt: 'Keep every character in the toy tokenization, and show where the first word splits.',
    passage: 'A toy tokenizer splits “Recheck the list.” as “Re” | “check” | “ the” | “ list” | “.”. Real models use different tokenizers.',
    claims, entities, fields: { passage: 'text', segments: pieces.map(([piece, type]) => ({ type, end: end += piece.length })) },
    keep: { claims: ['text'], entities: entities.map(entity => entity.id) },
  });
}

function sampleContinuation() {
  const example = dataExample('sampler', advanced, {
    caption: 'Sample one token from a fixed distribution',
    prompt: 'Run repeated independent draws from this fixed toy distribution and compare the short-run tally with the probabilities.',
    category: 'Candidate continuation', labels: ['gate', 'door', 'box', 'window'], unit: '%', measure: 'Next-token probability',
    series: [['next', 'After “She opened the”', [45, 34, 16, 5]]],
    fields: { dataset: 'next', seed: 42, cutoff: 10, cutoffSource: { dataset: 'reference', row: 0 } },
  });
  example.brief.claims.push({ ...example.brief.claims[0], id: 'reference', text: 'Reference probability for discussion' });
  example.brief.datasets.push({
    id: 'reference', claim: 'reference', kind: 'numeric', x: { label: 'Reference', unit: '1' },
    y: example.brief.datasets[0].y, rows: [{ x: 1, y: 10 }, { x: 2, y: 50 }],
  });
  example.writerPrompt += '\n\nUse a 10% reference line and seed 42. The reference line leaves all four outcomes available.';
  return example;
}

const readingModel = {
  slug: 'how-a-language-model-reads',
  title: 'How a language model reads',
  intro: 'Follow a prompt from written characters to a distribution over the next token. The token splits, coordinates, attention weights and probabilities are teaching examples.',
  entries: [
    entry(modelTokens(), 'Read “Recheck” as a person, then count the pieces the tokenizer sees. Which pieces begin with a space?'),
    entry(registered('embedding-plot', intro), 'A model represents tokens with numbers. What relationship do the two arrows preserve in this toy embedding?'),
    entry(sequenceExample('flow', intro, {
      caption: 'From the prompt to one more token',
      prompt: 'Follow the next-token loop through its four stages.',
      steps: [
        ['Tokenize', 'Map the text to an ordered sequence of token IDs.'],
        ['Read in context', 'Build a representation for each position from the tokens it can attend to.'],
        ['Score candidates', 'Turn the final position’s scores into next-token probabilities.'],
        ['Append a token', 'Choose one candidate and add it to the context for the next prediction.'],
      ],
      links: ['The IDs stand for text pieces in order.', 'The final position supplies the context for scoring.', 'The selection rule uses the score distribution.'],
      kindOfLink: 'flow',
    }), 'After one token is appended, which earlier stage uses the longer context?'),
    entry(dataExample('bar', intro, {
      caption: 'The prefix can favor different continuations',
      prompt: 'Compare the four probabilities for this one invented next-token prediction.',
      category: 'Next token', labels: ['sky', 'sea', 'bird', 'door'], unit: '%', measure: 'Probability',
      series: [['next', 'Toy prediction after “The blue”', [44, 32, 15, 9]]], fields: { dataset: 'next' },
    }), 'Which candidate leads for this prefix? Imagine replacing “blue” with “locked”. Which scores would you expect to change?'),
    entry(atLevel(registered('heatmap', intro), advanced,
      'Read each row as one query’s distribution across key tokens. Identify the causal boundary, compare the rows for “kite” and “rose”, and distinguish supplied zeros from missing values.'),
    'Compare the first and last rows. Where does the causal mask force zeros, and where would a small weight still be allowed?'),
    entry(registered('block-diagram', advanced), 'The heatmap showed the weights. Follow the 16-token shape example and find where those weights are formed and where they are applied to values.'),
    entry(registered('routing', advanced), 'Some models use sparse expert layers. Find the two selected routes in this example and compare the weakest selected score to the strongest idle score.'),
    entry(sampleContinuation(), 'Try eight draws and restart the seed. How can “window” appear even though its probability lies below the reference line?'),
  ],
};

function portTimeline() {
  const events = [
    ['harbor', 'Wharf opens', 'Timber cargo starts moving through a public wharf.', 1906],
    ['tram', 'Tram reaches the wharf', 'The tram connects the center and the harbor.', 1926],
    ['rail', 'Freight moves east', 'A new freight yard outside the center handles most cargo.', 1966],
    ['walk', 'Waterfront walk opens', 'A former cargo quay opens as a public walkway.', 2006],
  ];
  const parts = Object.fromEntries(events.map(([id, label, note]) => [id, [label, note]]));
  const ids = events.map(([id]) => id);
  const links = orderedLesson(ids, [
    'The tram arrives twenty years after the wharf opens.',
    'The freight yard follows forty years later.',
    'Another forty years pass before the walkway opens.',
  ]);
  return lesson('timeline', intro, {
    caption: 'A century on Port Alder’s waterfront',
    prompt: 'Use a time axis to compare the intervals between four events in the fictional city of Port Alder.',
    need: 'trend', parts, links, extra: { records: 'Four milestones selected from Port Alder’s fictional city records' },
    datasets: [{ id: 'events', kind: 'numeric', claim: 'records', x: { label: 'Year', unit: '1' }, y: { label: 'Event order', unit: '1' },
      rows: events.map(([entity, , , x], i) => ({ entity, x, y: i + 1 })) }],
    fields: { dataset: 'events', links: links.map(([id]) => id) },
  });
}

const archival = await realImageExamples();
const readingCity = {
  slug: 'a-city-through-a-century',
  title: 'A city through a century',
  intro: 'Start with a 1906 San Francisco photograph, then trace one hundred years in the fictional port city of Port Alder. An archival map of Paris adds another way to ask what a city record can show.',
  entries: [
    entry(atLevel(archival.get('source-photo').find(example => example.level === advanced), intro,
      'Read the near and far parts of this 1906 San Francisco panorama. Find where the damaged city blocks give way to the harbor and bay.'),
    'Trace a route from the damaged blocks to the water. What can you see in this photograph, and what would take a second dated source to establish?'),
    entry(portTimeline(), 'The next records belong to a fictional city. Which two intervals are equal, and what might have happened between the four selected dates?'),
    entry(dataExample('line', intro, {
      caption: 'Port Alder grows and then levels off',
      prompt: 'Read population snapshots from the fictional city register and find the largest increase between equal twenty-year intervals.',
      category: 'Census year', x: [1906, 1926, 1946, 1966, 1986, 2006], xUnit: '1', unit: 'thousand people', measure: 'Population',
      series: [['register', 'Fictional Port Alder population', [18, 31, 46, 69, 75, 76]]], fields: { dataset: 'register' },
    }), 'Where does the line climb fastest? Compare that period with the date when freight moved east.'),
    entry(dataExample('stacked-bar', intro, {
      caption: 'What took up the same waterfront strip?',
      prompt: 'Compare the uses of the same mapped 60 hectares before and after the fictional freight yard opens.',
      category: 'Survey year', labels: ['1946', '1986', '2006'], unit: 'ha', measure: 'Mapped area',
      series: [['cargo', 'Cargo', [39, 17, 8]], ['homes', 'Housing', [12, 20, 20]], ['public', 'Public space', [9, 23, 32]]],
      fields: { datasets: ['cargo', 'homes', 'public'] },
    }), 'The mapped area stays fixed. Which use takes up more space as cargo takes up less?'),
    entry(archival.get('image-grid').find(example => example.level === advanced),
      'This map shows Paris. Follow a street across the two marked tiles. What urban features would you miss if you sampled only one tile?'),
    entry(dataExample('slope', advanced, {
      caption: 'A citywide gain can hide a neighborhood loss',
      prompt: 'Compare each fictional Port Alder district’s change in jobs near the waterfront and identify the reversal in direction.',
      category: 'District', labels: ['Old quay', 'East freight yard', 'Town center', 'North bank'], unit: 'jobs', measure: 'Workplace count',
      series: [['earlier', '1966', [1250, 500, 700, 260]], ['later', '2006', [510, 1720, 810, 260]]],
      fields: { datasets: ['earlier', 'later'] },
    }), 'The four counts add to a higher total in 2006. Which district still lost jobs, and which count was unchanged?'),
    entry(dataExample('grouped-bar', advanced, {
      caption: 'The waterfront became easier to reach from some districts',
      prompt: 'Compare walking access to the fictional waterfront in two years using the same 15-minute threshold and district boundaries.',
      category: 'District', labels: ['Old quay', 'Town center', 'North bank', 'East freight yard'], unit: '%', measure: 'Residents within a 15-minute walk',
      series: [['earlier', '1986', [70, 42, 22, 12]], ['later', '2006', [84, 68, 22, 10]]],
      fields: { datasets: ['earlier', 'later'] },
    }), 'Read the gaps in percentage points. Which district saw the largest gain, and what would you need to infer that residents visited more often?'),
    entry(relationExample('relation-list', advanced, {
      caption: 'Three city records answer different questions',
      prompt: 'Connect the fictional city’s historical questions to the source that would answer each one.',
      parts: [
        ['map', 'Land-use survey', 'The survey measures how many hectares each use covers.'],
        ['register', 'Population register', 'The register counts residents within the city boundary.'],
        ['jobs', 'Workplace register', 'The workplace register counts jobs where the work takes place.'],
        ['land', 'Space for public use', 'A question about a change in how land is used.'],
        ['growth', 'Population growth', 'A question about how many people live in the city.'],
        ['employment', 'Job relocation', 'A question about which districts contain jobs.'],
      ],
      links: [
        ['map', 'land', 'linked', 'Compare mapped hectares in the same boundary.'],
        ['register', 'growth', 'linked', 'Compare resident counts in the same boundary.'],
        ['jobs', 'employment', 'linked', 'Compare job counts by workplace district.'],
      ],
    }), 'Port Alder’s job counts show where work was located. What separate record might show where those workers lived?'),
  ],
};

const poemLines = [
  'At dusk the ferry folds its wing.',
  'The pier keeps one dry ring of light.',
  'I leave your key beneath the bell',
  'and take the stairs that face the tide.',
  'At dawn the bell is full of rain.',
  'The key is cold. The ferry calls.',
  'I climb until the harbor fits',
  'inside the ring your thumb once wore.',
];
const poemText = `“Ring of Light”\n\n${poemLines.slice(0, 4).join('\n')}\n\n${poemLines.slice(4).join('\n')}`;

function stanzaNotes() {
  const stanzas = [poemLines.slice(0, 4), poemLines.slice(4)];
  const claims = { passage: stanzas.map(stanza => stanza.join(' / ')).join(' // ') };
  const entities = namedEntities(claims, [
    ['time', 'At dusk', 'The opening sets the scene at the end of daylight.'],
    ['sight', 'one dry ring of light', 'A bright circular patch stands out on the pier. “Dry” gives that light a tactile quality.'],
    ['gesture', 'I leave your key', 'The first-person speaker puts down something associated with the person they address.'],
  ]);
  const annotations = entities.map(entity => entity.id);
  return specimen('annotated-text', intro, {
    caption: 'Enter the scene through three phrases',
    prompt: 'Mark a clue about time, a detail the reader can picture, and the speaker’s first action.',
    passage: `${poemText}\n\nOne slash marks a line break and two mark the stanza break. ${entities.map(entity => claims[entity.description]).join(' ')}`,
    claims, entities, fields: { passage: 'passage', annotations }, keep: { claims: ['passage'], entities: annotations },
  });
}

function ferryMetaphor() {
  const claims = {};
  const entities = namedEntities(claims, [
    ['term', 'Metaphor', 'Describing something in terms of something else transfers a quality or image.'],
    ['case', 'The ferry folds its wing', 'The poem gives a boat part of a bird’s form and suggests the movement of folding.'],
    ['literal', 'The ferry raises its ramp', 'This invented alternative describes what the ferry might physically do in ordinary terms.'],
    ['simile', 'The ferry closes like a bird folding a wing', 'This invented alternative makes the comparison explicit with “like”.'],
  ]);
  return specimen('definition-card', intro, {
    caption: 'When the ferry becomes birdlike',
    prompt: 'Distinguish the poem’s metaphor from a plain physical description and an explicit simile.',
    passage: `${poemText}\n\n${entities.map(entity => `${claims[entity.label]} — ${claims[entity.description]}`).join(' ')}`,
    claims, entities, fields: { term: 'term', examples: ['case'], nonExamples: ['literal', 'simile'] },
    keep: { entities: entities.map(entity => entity.id) },
  });
}

function ringAnalogy() {
  const claims = {
    ordinary: 'A photograph in a locket',
    poem: 'The closing image in “Ring of Light”',
    limit: 'The poem gives the ring no photograph or hinge. The harbor fits through a change of perspective or imagination.',
  };
  const parts = [
    ['locket', 'Locket', 'A small object worn on the body.'],
    ['photograph', 'Photograph', 'The image can make an absent person or place present to memory.'],
    ['ring', 'Ring', 'A small object once worn by the addressee.'],
    ['harbor', 'Harbor in miniature', 'The last two lines imagine the harbor small enough to fit inside the ring.'],
  ];
  const entities = namedEntities(claims, parts);
  const relationships = [
    ['frame', 'locket', 'ring', 'Both can act as a small frame with a personal history.'],
    ['memory', 'photograph', 'harbor', 'Each frame can hold an image larger in life than the frame itself.'],
  ].map(([id, from, to, text]) => {
    claims[id] = text;
    return { id, from, to, kind: 'linked', claim: id };
  });
  const links = relationships.map(relation => relation.id);
  const example = specimen('analogy-map', advanced, {
    caption: 'What a small frame can hold',
    prompt: 'Use the locket analogy to read the closing image, keeping the limit of the comparison visible.',
    passage: `${poemText}\n\n${parts.map(([, label, note]) => `${label} — ${note}`).join(' ')} ${links.map(id => claims[id]).join(' ')} ${claims.limit}`,
    claims, entities, relationships, fields: { familiar: 'ordinary', target: 'poem', links, boundary: 'limit' },
    keep: { claims: ['limit'], entities: entities.map(entity => entity.id), relationships: links },
  });
  return withTextTable(example, 'Locket and ring correspondences', [claims.ordinary, claims.poem, 'How they match'],
    [[0, 2], [1, 3]].map(([left, right], i) => [
      `${parts[left][1]} — ${parts[left][2]}`, `${parts[right][1]} — ${parts[right][2]}`, { claim: links[i] },
    ]));
}

const competingReadings = [
  ['Parting', '“I leave your key”', 'Leaving the key can suggest relinquishing access to a shared place.'],
  ['Keeping a connection', '“your thumb once wore”', 'The final image still defines the ring by the person once associated with it.'],
  ['Open question', '“I climb until”', 'The ascent can make either an act of distance or a return to memory possible.'],
];

const readingPoem = {
  slug: 'reading-a-poem-closely',
  title: 'Reading a poem closely',
  intro: 'Read the original poem “Ring of Light” through concrete details, line endings and repeated images. The notebook follows what the speaker says and what a reader can infer.',
  entries: [
    entry(stanzaNotes(), 'Read the whole poem first. One slash marks a line break and two mark the stanza break. Which detail tells you someone else matters to the speaker?'),
    entry(ferryMetaphor(), 'Say each version aloud. What motion or mood does “folds its wing” bring to the ferry?'),
    entry(relationExample('tree', intro, {
      caption: 'Two stanzas, two times of day',
      prompt: 'Show how each opening time belongs to its stanza and how the two stanzas form one poem.',
      parts: [
        ['poem', 'Ring of Light', 'An original poem in two four-line stanzas.'],
        ['first', 'Stanza 1', 'A departure scene on a pier.'],
        ['second', 'Stanza 2', 'A second scene on the same waterfront, with a changed image of the harbor.'],
        ['dusk', 'At dusk', poemLines[0]],
        ['dawn', 'At dawn', poemLines[4]],
      ],
      links: [
        ['first', 'poem', 'inside', 'The first stanza establishes the dusk scene.'],
        ['second', 'poem', 'inside', 'The second stanza returns to the pier at dawn.'],
        ['dusk', 'first', 'inside', 'This phrase opens the first stanza.'],
        ['dawn', 'second', 'inside', 'This phrase opens the second stanza.'],
      ],
    }), 'If you covered the first words of each stanza, what other details would help you tell the two scenes apart?'),
    entry(sequenceExample('ordered-list', intro, {
      caption: 'Follow what the speaker actually does',
      prompt: 'Trace the speaker’s three named actions across the two stanzas.',
      steps: [
        ['“I leave your key”', 'The key stays beneath the bell at the pier.'],
        ['“and take the stairs”', 'The speaker moves onto the stairs facing the tide.'],
        ['“I climb until”', 'At dawn the speaker climbs until the harbor appears to fit inside the ring.'],
      ],
      links: ['The speaker moves away from the spot where the key was left.', 'The movement on the stairs recurs in the dawn stanza.'],
      kindOfLink: 'flow',
    }), 'Which two steps are directly joined by “and”? What interval separates the last two steps?'),
    entry(ringAnalogy(), 'The harbor is much larger than a ring. What can the poem gain by enclosing it in something the absent person once wore?'),
    entry(relationExample('concept-graph', advanced, {
      caption: 'The poem’s objects recur with altered meanings',
      prompt: 'Trace the recurring key and bell across the stanza break, and connect the opening ring of light to the closing ring.',
      parts: [
        ['dry', 'Dry ring of light', 'The ring is first a patch on the pier.'],
        ['key-left', 'Key set down', 'The speaker leaves the addressee’s key beneath the bell.'],
        ['bell-dusk', 'Bell as shelter', 'The first stanza places the key beneath the bell.'],
        ['bell-dawn', 'Bell full of rain', 'The bell holds water at dawn.'],
        ['cold-key', 'Cold key', 'The key is still part of the scene at dawn and its temperature is stated.'],
        ['thumb-ring', 'Ring once worn', 'At the end the ring is connected with a particular person.'],
      ],
      links: [
        ['dry', 'thumb-ring', 'linked', 'The repeated shape ties a public place to an intimate object.'],
        ['key-left', 'cold-key', 'flow', 'In stanza two the object carries a sensory detail as well as a connection to “you”.'],
        ['bell-dusk', 'bell-dawn', 'flow', 'The bell shifts from a location for the key to a vessel for rain.'],
        ['bell-dusk', 'key-left', 'linked', 'The key is placed beneath the bell.'],
      ],
    }), 'Which pair of images shares a word while changing what the word refers to?'),
    entry(withTextTable(specimen('value-table', advanced, {
      caption: 'Two readings of the same gesture',
      prompt: 'Set out the grounds for a parting reading and for a continuing connection, with each anchored to the poem.',
      passage: `${poemText}\n\n${competingReadings.map(row => row.join(' — ')).join('\n')}`,
      fields: {},
    }), 'Possible readings of “Ring of Light”', ['Reading', 'Textual evidence', 'What it supports'], competingReadings),
    'Which interpretation do you find stronger? Use a different line from the poem to make the strongest case for the other one.'),
    entry(sequenceExample('worked-solution', advanced, {
      caption: 'Make a claim about the last line break',
      prompt: 'Work from the grammar and the timing of the reveal to a claim a reader can check in the poem.',
      steps: [
        ['Read to the break', '“I climb until the harbor fits” leaves the question of where it fits hanging.'],
        ['Complete the sentence', 'The next line answers with “inside the ring your thumb once wore.”'],
        ['Make the claim', 'The break briefly delays the container, so the next line can recast a whole harbor at the scale of a personal object.'],
      ],
      links: ['End the first reading at the line boundary.', 'Compare what the harbor image lets you picture before and after the ring appears.'],
      kindOfLink: 'flow',
    }), 'Read the last two lines twice, pausing at the break only once. Which reading makes the change in scale easier to hear?'),
  ],
};

function marketCurves() {
  return spaceExample('function-plot', advanced, {
    caption: 'Where offers and willingness to pay meet',
    prompt: 'Locate equilibrium in the two-line model and use the curves to compare willingness to pay and the minimum supply price at lower quantities.',
    passage: 'In this fictional street market, inverse demand is P = 12 − 0.5Q and inverse supply is P = 2 + 0.5Q. Quantity is in crates per morning. The demand checkpoints are 0 crates at $12, 5 crates at $9.50, 10 crates at $7, 15 crates at $4.50 and 20 crates at $2. Both curves give $7 at 10 crates.',
    claims: { 'demand-formula': '12 - 0.5*x', 'supply-formula': '2 + 0.5*x', supply: 'Inverse supply' },
    numeric: [['demand', 'Inverse demand', { label: 'Quantity', unit: 'crates' }, { label: 'Price per crate', unit: '$' },
      [[0, 12], [5, 9.5], [10, 7], [15, 4.5], [20, 2]]]],
    fields: {
      dataset: 'demand', curves: [{ name: 'demand', formula: 'demand-formula' }, { name: 'supply', formula: 'supply-formula' }],
      domain: [0, 20], yDomain: [0, 14],
    },
  });
}

const readingPrices = {
  slug: 'prices-and-choices',
  title: 'Prices and choices',
  intro: 'Start with prices a shopper can compare, then use simple market models to study equilibrium, elasticity and who bears a tax. All prices and quantities are illustrative.',
  entries: [
    entry(dataExample('part-whole', intro, {
      caption: 'How one shopping budget is spent',
      prompt: 'Show how three planned expenses and the money left fit in the same $30 budget.',
      category: 'Budget item', labels: ['Food', 'Bus fare', 'School supplies', 'Money left'], unit: '$', measure: 'Budget allocation',
      series: [['budget', 'A $30 budget', [16, 6, 5, 3]]], fields: { dataset: 'budget' },
    }), 'The spending plan leaves $3. If bus fare rises by $2, which parts of the budget could absorb the change?'),
    entry(dataExample('comparison-matrix', intro, {
      caption: 'Compare prices for the same amount',
      prompt: 'Compare price per kilogram for three foods across two shops.',
      category: 'Item', labels: ['Rice', 'Lentils', 'Oats'], unit: '$/kg', measure: 'Unit price',
      series: [['market', 'Market stall', [2.4, 3.8, 2.1]], ['shop', 'Corner shop', [2.15, 4.2, 2.25]]],
      fields: { datasets: ['market', 'shop'] },
    }), 'Which shop has the lowest price for lentils? For a kilogram of each item, how much can you save by shopping at both?'),
    entry(dataExample('dot-strip', intro, {
      caption: 'Six shoppers can value the same item differently',
      prompt: 'Show each shopper’s stated maximum price for a used book, keeping both repeated answers.',
      category: 'Shopper', labels: ['Amal', 'Bea', 'Cato', 'Dani', 'Emi', 'Fara'], unit: '$', measure: 'Maximum price',
      series: [['offers', 'Willingness to pay for one used book', [3, 5, 5, 7, 7, 9]]], fields: { datasets: ['offers'] },
    }), 'Count the shoppers willing to buy at $7. What happens to the count if the price rises to $8?'),
    entry(relationExample('relation-list', intro, {
      caption: 'Choosing one trip means giving up another',
      prompt: 'Trace who chooses what and identify the next-best alternative for each traveler.',
      parts: [
        ['sam', 'Sam', 'Sam values time most and chooses the train. The bus is the next-best option.'],
        ['lee', 'Lee', 'Lee values saving money most and chooses the bus. The train is the next-best option.'],
        ['train', 'Train', 'Costs $8 and takes 25 minutes.'],
        ['bus', 'Bus', 'Costs $4 and takes 40 minutes.'],
      ],
      links: [
        ['sam', 'train', 'flow', 'Sam pays $4 more to save 15 minutes.'],
        ['sam', 'bus', 'linked', 'Sam forgoes the $4 saving from taking the bus.'],
        ['lee', 'bus', 'flow', 'Lee saves $4 and spends 15 minutes longer traveling.'],
        ['lee', 'train', 'linked', 'Lee forgoes the 15-minute saving from taking the train.'],
      ],
    }), 'Which choice would you make? Describe the opportunity cost from your own point of view.'),
    entry(marketCurves(), 'Below ten crates, compare the price buyers would pay with the minimum price sellers would accept. What happens to that gap at equilibrium?'),
    entry(registered('worked-solution', advanced), 'Price rises from $8 to $12 and quantity falls from 120 to 80. Use the midpoint calculation to explain why reversing the trip between the two observations leaves elasticity unchanged.'),
    entry(dataExample('split-diagram', advanced, {
      caption: 'A $3 tax wedge splits unevenly',
      prompt: 'Show the two parts of a $3 per-unit tax in a model where the original price is $10, buyers pay $12 after tax and sellers receive $9.',
      category: 'Part of the wedge', labels: ['Buyer price rise', 'Seller net price fall'], unit: '$', measure: 'Burden per unit',
      series: [['wedge', 'Incidence relative to the $10 pre-tax price', [2, 1]]], fields: { dataset: 'wedge' },
    }), 'The seller remits the $3 tax in this example. How do the two prices reveal who bears each dollar of the tax?'),
    entry(registered('parameter-probe', advanced), 'Compare the three fee schedules at the Pro tier. Do any schedule changes alter which office is cheapest there? Try the same comparison at the Basic tier.'),
  ],
};

export const humanitiesNotebooks = [readingModel, readingCity, readingPoem, readingPrices];
