import { specimen } from '../../src/catalog/reference/examples.mjs';
import { replayAsset } from './replay.mjs';

const levels = ['introductory','advanced'];
const cache = new Map();
const load = slug => { if (!cache.has(slug)) cache.set(slug, replayAsset(slug)); return cache.get(slug); };
const routes = {};
const source = (example, media) => {
  const sourced = media.filter(m => m.record.attribution);
  if (sourced.length) example.brief.sources = sourced.map(({record:{id,sha256,attribution}}, i) => ({id:i ? `source-${i}`:'lesson', status:'checked',
    label:attribution.title, locator:attribution.sourceUrl, revision:sha256}));
  example.assets = media.map(m => m.input);
  example.rasterFiles = Object.fromEntries(media.map(({record:r}) => [r.id,`${r.id}/${r.file}`]));
  return example;
};
const approve = (m, lesson) => ({...m,input:{evaluated:m.evaluated,...(lesson && {lesson:true})}});
const basisOf = ({sha256,width,height}) => ({sha256,width,height});
const geom = g => g.type === 'point' ? {at:g.at} : {box:[g.x,g.y,g.width,g.height]};

function photo(kind, level, options) {
  return (async () => {
    const [slug,caption,description,notes = {}] = options;
    const found = kind === 'sourced-photo', generated = kind.endsWith('illustration');
    const marked = ['annotated-photo','hotspot-photo','annotated-illustration'].includes(kind);
    const m = approve(await load(slug), !found && !generated);
    const fields = {asset:slug,description:'description'}, claims = {description}, entities = [];
    const parts = m.record.request.subject.parts;
    for (const {id,name} of parts) {
      const [label,note] = notes[id] ?? [name, 'Locate this feature in the figure.'];
      claims[`${id}-label`] = label; claims[`${id}-note`] = note;
      entities.push({id,label:`${id}-label`,description:`${id}-note`});
    }
    if (found || generated) { fields.parts = parts.map(p => p.id); fields.links = []; }
    if (marked && generated) fields.annotations = parts.map(p => ({entity:p.id,type:'callout'}));
    if (marked && !generated) {
      fields.basis = basisOf(m.record);
      fields.annotations = m.record.annotations.map(a => ({entity:a.entity.id,type:kind === 'hotspot-photo' ? 'hotspot' : 'callout',geometry:geom(a.geometry)}));
    }
    const prompt = marked ? 'Locate the features described in the passage.' : 'Show what the passage describes without labels on the image.';
    const example = specimen(kind,level,{caption,claims,entities,fields,prompt,passage:[description, ...Object.values(notes).map(([label,note])=>`${label}: ${note}`)].join(' '),
      need:generated ? 'illustrate' : 'photo', keep:{claims:['description'],entities:fields.parts ?? fields.annotations?.map(m => m.entity) ?? []}});
    example.brief.task.asset = slug;
    return source(example,[m]);
  })();
}

const leaves = ['leaf-section','Where a leaf exchanges gases', 'A leaf cutaway shows a tightly packed layer of elongated cells over a looser layer with air spaces.', {
  epidermis:['Upper epidermis','The epidermis is the thin outer cell layer at the top.'], palisade:['Palisade cells','Closely packed, elongated cells sit directly below the upper epidermis.'], spongy:['Spongy mesophyll','Loosely arranged cells leave gaps through which gases can move.'],
}];
const lever = ['lever-study','Three points on a lever', 'A rigid bar pivots about a triangular support. The load and effort are on opposite sides of the pivot.', {
  fulcrum:['Fulcrum','The bar rotates around the support.'], load:['Load','The block is the load to be lifted.'], effort:['Effort end','Pushing down at this end raises the opposite end.'],
}];
const bridge = ['tower-bridge','A crossing over the Thames', 'Two towers flank the central raised span of Tower Bridge. The traffic deck crosses the river near their bases.', {
  north:['Left tower','The left tower rises above the traffic deck.'], south:['Right tower','The right tower rises on the opposite side of the central span.'], deck:['Road deck','The two bascule leaves meet at the center when the road is closed to river traffic.'],
}];
const stoma = ['stoma','A doorway in the leaf surface', 'The dark stomatal pore is bordered by guard cells, which can change the size of the opening.', {
  pore:['Stomatal pore','A narrow opening interrupts the surface.'], guard:['Guard cell','A guard cell borders the opening and helps regulate its size.'],
}];
const photoTopics = {
  'source-photo':[
    ['leaf-surface','The surface of a leaf, up close','Several stomata interrupt the textured epidermal surface in this scanning electron micrograph.'],
    ['san-francisco-1906','San Francisco after the 1906 earthquake','In this aerial panorama, burnt blocks in the foreground give way to the waterfront and bay.'],
  ],
  'sourced-photo':[stoma, bridge],
  'annotated-photo':[stoma,bridge],
  'hotspot-photo':[
    ['meter-hotspots','How to read the meter face','Explore the two marked areas on an electric energy meter without opening its case.',{
      register:['Energy register','The mechanical register accumulates energy use in kilowatt-hours.'],plate:['Rating plate','The markings below the register identify the meter and its electrical ratings.'],
    }],
    ['bridge-hotspots','Two levels of Tower Bridge','Compare the two routes that connect the towers at different heights.',{
      walkway:['High walkway','The upper footway crosses well above the river.'],roadway:['Road deck','The lower deck carries road traffic and can open to allow ships through.'],
    }],
  ],
  'generated-illustration':[
    ['bean-seedling','A young bean seedling','The first seed leaves are above ground while a branching root grows below.',{cotyledons:['Cotyledons','The seed leaves are distinct from the true leaves that develop later.'],root:['Branching root','The young root develops side branches.']}],
    ['dissolving','Salt at the bottom of a beaker','Solid salt can remain at the bottom while some dissolves in the surrounding water. The light wisps illustrate mixing; dissolved salt does not form a visible cloud.',{beaker:['Beaker','The beaker contains water.'],salt:['Salt crystals','Undissolved crystals remain on the bottom.']}],
  ],
  'annotated-illustration':[leaves,lever],
};
for (const [kind, topics] of Object.entries(photoTopics)) routes[kind] = level => photo(kind,level,topics[levels.indexOf(level)]);

const aral = [['aral-2000','2000','Water fills much of the broad eastern basin.'],['aral-2014','2014','The eastern basin is largely exposed lakebed.']];
const kilauea = [['kilauea-2008','2008','Before the 2018 summit collapse, the older crater is comparatively small.'],['kilauea-2018','2018','After the summit collapse, a much broader depression occupies the central view.']];
const beans = [['bean-first','First frame','Pale, curved shoots emerge above the soil.'],['bean-middle','Middle frame','A green shoot with folded leaves stands above the soil near the right edge.'],['bean-late','Last frame','The later view still shows young green shoots above the soil. The roots are out of view.']];
async function frames(kind,level,caption,data,note,transitions = []) {
  const order = kind === 'image-sequence', claims = {}, relationships = [];
  const media = await Promise.all(data.map(async ([slug]) => approve(await load(slug),true)));
  const entities = data.map(([,label,text],i) => {
    const id = `frame-${i}`; claims[`${id}-label`] = label; claims[`${id}-note`] = text;
    return {id, label:`${id}-label`, description:`${id}-note`};
  });
  const fields = {frames:data.map(([slug],i) => ({asset:slug,entity:entities[i].id}))};
  if (order) {
    fields.links = transitions.map((text,i) => {
      const id = `transition-${i}`; claims[id] = text;
      relationships.push({id,from:entities[i].id,to:entities[i+1].id,claim:id,kind:'flow'});
      return id;
    });
  } else { fields.comparison = 'comparison'; claims.comparison = note; }
  const prompt = order ? 'Trace the visible changes in order.' : 'Compare the two images to find what changed or differs.';
  return source(specimen(kind,level,{caption,claims,fields,prompt,entities,relationships,passage:[note,...data.map(([,label,text])=>`${label}: ${text}`),...transitions].join(' '),
    keep:{entities:entities.map(e=>e.id),relationships:fields.links ?? []}}),media);
}
routes['before-after'] = level => level === levels[0] ? frames('before-after',level,'The Aral Sea recedes',aral,'Drag the divider to compare the same area. The eastern basin changes much more than the northern basin.') :
  frames('before-after',level,'The summit of Kīlauea before and after collapse',kilauea,'Compare the same summit area; the viewpoint and lighting are not perfectly matched.');
routes['image-pair'] = level => level === levels[0] ? frames('image-pair',level,'Two ways to look at a leaf',[
  ['leaf-surface','Surface texture','This electron micrograph shows relief on the epidermal surface.'],['leaf-stomata','Stomatal openings','This light micrograph shows flattened surface cells and stomatal openings.'],
], 'Compare what these two imaging methods make visible. They show different samples, not the same leaf at different scales.') :
  frames('image-pair',level,'Two cities recorded from above',[
    ['historic-map','Paris plan','The historic map records streets and built blocks by drawing them.'],['san-francisco-1906','San Francisco panorama','The photographic panorama captures foreground ruins with the bay in the distance.'],
  ],'A drawn plan and an aerial photograph select different kinds of detail. The places and dates differ.');
routes['image-sequence'] = level => level === levels[0] ? frames('image-sequence',level,'From bean to seedling',beans,'Follow the photographed germination stages in order.',['Look for green shoot tissue in the next image.','Compare the above-ground shoots in the last frame.']) :
  frames('image-sequence',level,'A shrinking lake from orbit',aral,'Read the images chronologically. The frames are snapshots, not a continuous record.',['Compare the eastern basin in the next frame.']);

async function grid(level, slug, caption, description, rows, columns, spots) {
  const media = approve(await load(slug),true), claims = {description}, entities = [];
  const cells = spots.map(([row,column,label,note],i) => {
    const id = `patch-${i}`; claims[`${id}-label`] = label; claims[`${id}-note`] = note;
    entities.push({id,label:`${id}-label`,description:`${id}-note`}); return {row,column,entity:id};
  });
  const masks = Array.from({length:rows},(_,i) => cells.filter(c=>c.row===i+1).reduce((n,c)=>n+2**(columns-c.column),0));
  Object.assign(claims,{'row-masks':'Numbered patches','column-count':String(columns),'plain':'Unnumbered patch','named':'Numbered patch'});
  const datasets = [{id:'row-masks',claim:'row-masks',kind:'numeric',x:{label:'Row',unit:'1'},y:{label:'Row mask',unit:'1'},rows:masks.map((y,i)=>({x:i+1,y}))}];
  const fields = {asset:slug,description:'description',basis:basisOf(media.record),rows,columns,cells,
    patchMap:{dataset:'row-masks',columns:'column-count',states:['plain','named']}};
  return source(specimen('image-grid',level,{caption,claims,fields,datasets,entities,prompt:'Describe what the numbered image patches contain.',
    passage:`${description} Read ${rows} rows and ${columns} columns. ${spots.map(s=>s[3]).join(' ')} The binary row masks from top to bottom are ${masks.join(', ')}.`,
    keep:{entities:entities.map(e=>e.id)}}),[media]);
}
routes['image-grid'] = level => level === levels[0] ? grid(level,'starry-night','One painting, six patches','Dividing the painting into equal rectangles cuts across its shapes and brushstrokes.',2,3,[
  [1,1,'Cypress tip','In the upper left patch the dark cypress intrudes into the sky.'],[1,3,'Moon','The bright crescent occupies the upper right patch.'],[2,2,'Village','The village and church steeple appear below the sky.'],
]) : grid(level,'historic-map','Sampling details from a historic map','Divide the map into sixteen equal tiles. The mapped city is not evenly distributed across the image.',4,4,[
  [2,2,'City blocks','Built blocks form small shapes separated by streets near the center.'],[2,3,'City blocks and routes','The built fabric continues across the grid boundary.'],
]);

export async function realImageExamples() {
  return new Map(await Promise.all(Object.entries(routes).map(async ([kind,example]) => [kind,await Promise.all(levels.map(example))])));
}
