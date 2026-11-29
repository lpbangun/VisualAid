import { sequenceExample } from '../../reference/examples.mjs';
import { bindSequence, renderSequence, sequenceSchema } from '../../reference/sequence.mjs';

export const id = 'flow';
export const schema = sequenceSchema;
export const compile = (fields, ctx) => bindSequence(fields, ctx, ['flow']);
export const render = spec => renderSequence(spec);
export const fallback = fields => fields;

export const examples = [
  sequenceExample(id, 'introductory', { caption: 'How a book gets onto the return shelf', prompt: 'Trace the handoff from reader to shelf.', kindOfLink: 'flow',
    steps: [['Return', 'The reader drops off the book.'], ['Check in', 'The librarian scans the book.'], ['Shelve', 'The book goes back in its place.']],
    links: ['The drop-off puts the book in the check-in queue.', 'A completed scan clears the book for shelving.'] }),
  sequenceExample(id, 'advanced', { caption: 'From manuscript to printed page', prompt: 'Show how each stage hands off to the next.', kindOfLink: 'flow',
    steps: [['Edit', 'Editors check the text.'], ['Typeset', 'A designer arranges the text on pages.'], ['Proof', 'A reviewer checks the laid-out pages.'], ['Print', 'The press runs the approved pages.']],
    links: ['The edited text goes to the designer.', 'Laid-out pages become the proof.', 'Approval releases the pages to the press.'] }),
];
