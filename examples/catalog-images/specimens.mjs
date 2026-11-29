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
const geom = g => g.type === 'point' ? {at:g.at} : g.type === 'polygon' ? {polygon:g.points} : {box:[g.x,g.y,g.width,g.height]};
// Checked against the existing pixels. Leave room beside the printed
// characters, and put the guard-cell pin in the cell, not at the pore rim.
const photoGeometry = {
  stoma: { guard: { at:[.564,.324] } },
  'meter-anatomy': {
    register: { box:[.389,.178,.26,.085] },
    brand: { box:[.126,.273,.176,.04] },
    unit: { box:[.611,.268,.112,.049] },
    plate: { box:[.207,.474,.457,.145] },
  },
};

function photo(kind, level, options) {
  return (async () => {
    const [slug,caption,description,notes = {}] = options;
    const found = kind === 'sourced-photo', generated = kind.endsWith('illustration');
    const marked = ['annotated-photo','hotspot-photo','annotated-illustration'].includes(kind);
    const m = approve(await load(slug), !found && !generated);
    const fields = {asset:slug,description:'description'}, claims = {description}, entities = [];
    const parts = m.record.request.subject.parts, generatedPixels = m.record.request.lane === 'generated';
    for (const {id,name} of parts) {
      const [label,note] = notes[id] ?? [name, 'Locate this feature in the figure.'];
      claims[`${id}-label`] = label; claims[`${id}-note`] = note;
      entities.push({id,label:`${id}-label`,description:`${id}-note`});
    }
    if (found || generated) { fields.parts = parts.map(p => p.id); fields.links = []; }
    if (marked && generated) fields.annotations = parts.map(p => ({entity:p.id,type:'callout'}));
    if (marked && !generated) {
      fields.basis = basisOf(m.record);
      fields.annotations = m.record.annotations.filter(a=>!generatedPixels || a.geometry.type !== 'point').map(a => ({entity:a.entity.id,type:kind === 'hotspot-photo' ? 'hotspot' : 'callout',...(!generatedPixels && {geometry:photoGeometry[slug]?.[a.entity.id] ?? geom(a.geometry)})}));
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
const advancedLeaf = ['leaf-anatomy','Eleven features inside a leaf','This representative dicot leaf has protective outer layers, photosynthetic tissue, open spaces and a vascular bundle.',{
  cuticle:['Cuticle','The waxy coat slows water loss.'],upper:['Upper epidermis','The upper outer cell layer protects the leaf.'],palisade:['Palisade mesophyll','Columnar cells near the light-facing surface capture light.'],spongy:['Spongy mesophyll','Irregular cells leave gaps for gases.'],space:['Air space','Gas can move through the gap between cells.'],xylem:['Xylem','Xylem delivers water and dissolved minerals.'],phloem:['Phloem','Phloem carries dissolved sugars.'],sheath:['Bundle sheath','A layer of cells encloses the vascular tissues.'],lower:['Lower epidermis','The lower outer cell layer borders the air.'],guard:['Guard cell','A pair of guard cells controls the opening.'],stoma:['Stomatal pore','Gases move through this opening.'],
}];
const meter = ['meter-anatomy','Reading an electromechanical meter','The register records accumulated energy. The disc turns as electricity is used. All these details can be seen through the cover.',{
  register:['Register window','The number wheels show accumulated energy.'],disc:['Disc edge','The thin toothed edge belongs to the rotating disc.'],plate:['Rating plate','The plate carries the electrical ratings.'],unit:['kWh symbol','The register measures energy in kilowatt-hours.'],arrow:['Rotation arrow','The arrow shows the intended direction of disc movement.'],brand:['Maker mark','The printed name identifies the maker.'],glass:['Window edge','The clear cover lets readers see the mechanism.'],cover:['Clear cover rim','The rim frames the part of the case through which the readings are visible.'],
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
  'annotated-photo':[stoma,meter],
  'hotspot-photo':[
    ['bridge-hotspots','Two levels of Tower Bridge','Compare the two routes that connect the towers at different heights.',{
      walkway:['High walkway','The upper footway crosses well above the river.'],roadway:['Road deck','The lower deck carries road traffic and can open to allow ships through.'],
    }],
    meter,
  ],
  'generated-illustration':[
    ['bean-seedling','A young bean seedling','The first seed leaves are above ground while a branching root grows below.',{cotyledons:['Cotyledons','The seed leaves are distinct from the true leaves that develop later.'],root:['Branching root','The young root develops side branches.']}],
    ['dissolving','Salt at the bottom of a beaker','Solid salt can remain at the bottom while some dissolves in the surrounding water. The light wisps illustrate mixing; dissolved salt does not form a visible cloud.',{beaker:['Beaker','The beaker contains water.'],salt:['Salt crystals','Undissolved crystals remain on the bottom.']}],
  ],
  'annotated-illustration':[leaves,advancedLeaf],
};
for (const [kind, topics] of Object.entries(photoTopics)) routes[kind] = level => photo(kind,level,topics[levels.indexOf(level)]);

const aral = [['aral-2000','2000','Water fills much of the broad eastern basin.'],['aral-2014','2014','The eastern basin is largely exposed lakebed.']];
const kilauea = [['kilauea-2008','2008','Before the 2018 summit collapse, the older crater is comparatively small.'],['kilauea-2018','2018','After the summit collapse, a much broader depression occupies the central view.']];
const beans = [['germination-seed','Root tip emerges','A short pale root tip emerges.'],['germination-root','Root lengthens','The root extends down and an early shoot begins to rise.'],['bean-seedling','Seed leaves open','The leaves are spread above a branching root.']];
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
routes['image-sequence'] = level => level === levels[0] ? frames('image-sequence',level,'From bean to seedling',beans,'Follow the illustrated stages of bean germination. The drawings are not to scale.',['The root extends before the leaves unfold.','Compare the branching root and leaf pair in the final frame.']) :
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

const extraStudies = [
  ['animal-cell','Inside an animal cell','The cutaway separates organelles so that the learner can distinguish their forms.',{membrane:['Cell membrane','The membrane encloses the cell.'],cytosol:['Cytosol','The liquid interior surrounds organelles.'],nucleus:['Nucleus','The nucleus houses most of the cell’s genetic material.'],nucleolus:['Nucleolus','The nucleolus assembles ribosomal subunits.'],mitochondrion:['Mitochondrion','The inner membrane folds into cristae.'],golgi:['Golgi apparatus','Stacked membranes modify and sort cargo.'],er:['Rough ER','Ribosomes stud its outer surface.']}],
  ['plant-cell','The compartments of a plant cell','The large vacuole occupies much of the cell. A rigid wall surrounds the space.',{wall:['Cell wall','The rigid outer layer supports the cell.'],membrane:['Cell membrane','A thin membrane lies just inside the wall.'],vacuole:['Central vacuole','This fluid-filled compartment contributes to turgor.'],nucleus:['Nucleus','The large vacuole pushes the nucleus toward an edge.'],chloroplast:['Chloroplast','Chloroplasts capture light energy.'],mitochondrion:['Mitochondrion','Its folded inner membrane is visible in this cutaway.'],cytoplasm:['Cytoplasm','A thin layer of cytoplasm surrounds the vacuole.']}],
  ['watershed','From mountain to sea','Rain and melting snow can supply a river that carries water toward the sea.',{ocean:['Ocean','Surface water can evaporate here.'],cloud:['Cloud bank','Clouds contain droplets or ice crystals.'],rain:['Rain curtain','Falling droplets return water to the surface.'],snow:['Snowpack','Snow stores water at higher elevations.'],river:['River','The river transports water downhill.'],forest:['Forest','Plants intercept water and return some to the air.']}],
  ['battery-circuit','A complete path','The lamp lights in this illustration because the source, switch, and lamp form a closed loop.',{battery:['Battery case','The cell supplies a voltage to the circuit.'],terminal:['Battery terminal','A lead makes electrical contact at the terminal.'],switch:['Switch blade','The closed blade completes the conducting path.'],bulb:['Bulb glass','The glass encloses the filament.'],socket:['Lamp socket','Contacts in the socket connect the lamp to the circuit.'],wire:['Connecting wire','A wire carries current between circuit components.']}],
  ['volcano-section','Above and below a stratovolcano','The cutaway shows a route from stored magma to the summit. Surface deposits can build in successive layers.',{crater:['Summit crater','The opening is at the summit.'],conduit:['Central conduit','The conduit links the deep system and the vent.'],reservoir:['Magma reservoir','Magma can collect below the surface.'],bedrock:['Bedrock','The volcano sits above older rock.'],layers:['Volcanic layers','Deposits can build up in layers.'],flow:['Lava flow','Material that reaches the surface can flow downhill.'],plume:['Ash plume','Fine erupted fragments may rise above the summit.']}],
  ['heart-section','Two routes through the heart','The heart’s anatomical right appears on the reader’s left. The septum separates the ventricles.',{ra:['Right atrium','Receives blood returning from the body.'],rv:['Right ventricle','Pumps blood toward the lungs.'],la:['Left atrium','Receives blood returning from the lungs.'],lv:['Left ventricle','Pumps blood to the body.'],septum:['Septum','Muscular partition between the ventricles.'],aorta:['Aortic arch','Carries blood from the left ventricle to the body.'],pulmonary:['Pulmonary trunk','Carries blood from the right ventricle toward the lungs.']}],
  ['transformer-layers','A transformer as layers and windings','Two windings couple through a laminated magnetic core. The illustration is not a wiring guide.',{core:['Laminated core','Layers of steel form the magnetic path.'],primary:['Left winding','One set of wire turns wraps a core limb.'],secondary:['Right winding','A second winding couples magnetically through the core.'],bobbin:['Insulating bobbin','Supports the wire and separates it from the core.'],foot:['Mounting foot','Supports the assembled unit.'],bolt:['Fastener','Holds the assembly together.']}],
  ['reaction-model','An analogy for an energy barrier','The ramp is a physical analogy, not reaction data. Height stands for energy and position stands for progress.',{start:['Entrance shelf','Represents the starting energy.'],crest:['Ramp crest','The high point represents the energy barrier.'],end:['Exit shelf','Its lower height represents a lower final energy.'],marble:['Marble','Its position represents progress in the analogy.'],rail:['Side rail','The rail belongs to the physical model, not the energy profile.'],base:['Wooden base','Supports the demonstration.']}],
];

export async function extraImageExamples() {
  return new Map([
    ['annotated-photo',[await photo('annotated-photo','advanced',bridge)]],
    ['annotated-illustration',await Promise.all(extraStudies.map(topic=>photo('annotated-illustration','advanced',topic)))],
    ['hotspot-photo',[await photo('hotspot-photo','advanced',extraStudies[1])]],
    ['image-grid',[await grid('advanced','plant-cell','Three cells of the image grid','This grid divides the illustration, not the plant cell itself.',3,3,[[2,2,'Central patch','The central tile contains part of the vacuole.']])]],
  ]);
}

export async function realImageExamples() {
  return new Map(await Promise.all(Object.entries(routes).map(async ([kind,example]) => [kind,await Promise.all(levels.map(example))])));
}
