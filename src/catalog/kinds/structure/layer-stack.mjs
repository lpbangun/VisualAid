export { mount } from '../../lib/process/inspection.mjs';
import { sequenceExample } from '../../reference/examples.mjs';
import { bindSequence, sequenceSchema } from '../../reference/sequence.mjs';
import { ledgerStyles, sequenceLedger } from '../../lib/process/ledger.mjs';

export const id = 'layer-stack';
export const schema = sequenceSchema;
export const compile = (fields, ctx) => bindSequence(fields, ctx, ['above']);
export const render = spec => sequenceLedger(spec, { layer: true, flow: false });
export const styles = ledgerStyles(id);
export const fallback = fields => fields;

export const examples = [
  sequenceExample(id, 'introductory', { caption: 'Inside a cloth badge', prompt: 'Read the badge from face to backing.', kindOfLink: 'above',
    steps: [['Cloth face', 'This carries the stitched design.'], ['Pad', 'This gives the badge its thickness.'], ['Backing', 'This keeps the back flat.']],
    links: ['The cloth face sits on the pad.', 'The pad rests on the backing.'] }),
  sequenceExample(id, 'advanced', { caption: 'How an extensive green roof handles rain', prompt: 'Trace water from the planted surface to the drainage path, and identify what protects the waterproofing.', kindOfLink: 'above',
    steps: [['Plant cover', 'Low-growing plants intercept some of the rain and transpire water.'], ['Growing medium', 'A porous engineered substrate stores water and supports the roots.'], ['Filter fabric', 'This permeable sheet keeps loose substrate particles out of the drainage layer.'],
      ['Drainage layer', 'Channels give excess water a lateral path to the roof outlet.'], ['Protection mat', 'A cushioning layer helps protect the waterproofing from local damage.'], ['Waterproof membrane', 'The membrane keeps water from reaching the roof deck.'], ['Structural deck', 'The deck supports the assembly, including the weight of retained water.']],
    links: ['Roots extend into the growing medium.', 'Water draining from the substrate passes through the filter.', 'The filter separates the substrate from the drainage channels.', 'The drainage layer rests on the protection mat.', 'The mat lies directly above the waterproofing in this assembly.', 'The membrane separates the wet assembly from the supporting deck.'] }),
];
