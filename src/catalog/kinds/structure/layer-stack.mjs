import { sequenceExample } from '../../reference/examples.mjs';
import { bindSequence, renderSequence, sequenceSchema } from '../../reference/sequence.mjs';

export const id = 'layer-stack';
export const schema = sequenceSchema;
export const compile = (fields, ctx) => bindSequence(fields, ctx, ['above']);
export const render = spec => renderSequence(spec, true);
export const fallback = fields => fields;

export const examples = [
  sequenceExample(id, 'introductory', { caption: 'Inside a cloth badge', prompt: 'Read the badge from face to backing.', kindOfLink: 'above',
    steps: [['Cloth face', 'This carries the stitched design.'], ['Pad', 'This gives the badge its thickness.'], ['Backing', 'This keeps the back flat.']],
    links: ['The cloth face sits on the pad.', 'The pad rests on the backing.'] }),
  sequenceExample(id, 'advanced', { caption: 'The layers of a planted roof', prompt: 'Locate the drainage layer relative to the growing medium and membrane.', kindOfLink: 'above',
    steps: [['Growing medium', 'This layer holds the roots.'], ['Filter fabric', 'This layer keeps loose particles out of the drainage layer.'],
      ['Drainage layer', 'This layer gives excess water a path out.'], ['Waterproof membrane', 'This layer keeps water from reaching the roof deck.']],
    links: ['The growing medium sits above the fabric.', 'The fabric covers the drainage layer.', 'The drainage layer sits above the membrane.'] }),
];
