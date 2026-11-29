export { mount } from '../../lib/process/inspection.mjs';
import { sequenceExample } from '../../reference/examples.mjs';
import { bindSequence, sequenceSchema } from '../../reference/sequence.mjs';
import { ledgerStyles, sequenceLedger } from '../../lib/process/ledger.mjs';

export const id = 'flow';
export const schema = sequenceSchema;
export const compile = (fields, ctx) => bindSequence(fields, ctx, ['flow']);
export const render = sequenceLedger;
export const styles = ledgerStyles(id);
export const fallback = fields => fields;

export const examples = [
  sequenceExample(id, 'introductory', { caption: 'How a book gets onto the return shelf', prompt: 'Trace the handoff from reader to shelf.', kindOfLink: 'flow',
    steps: [['Return', 'The reader drops off the book.'], ['Check in', 'The librarian scans the book.'], ['Shelve', 'The book goes back in its place.']],
    links: ['The drop-off puts the book in the check-in queue.', 'A completed scan clears the book for shelving.'] }),
  sequenceExample(id, 'advanced', { caption: 'From manuscript to folded signature', prompt: 'Trace four intermediate artifacts, then distinguish reading order from press-sheet order.', kindOfLink: 'flow',
    steps: [['Copyedit', 'Resolve wording and mark the structural roles of headings, figures and notes.'], ['Compose pages', 'Set the text into pages, positioning illustrations and assigning page numbers.'], ['Review a page proof', 'Check the paginated proof in reading order before rearranging anything for press.'], ['Impose the signature', 'Arrange page images across the two sides of a press sheet so they will read in order after folding.'], ['Print both sides', 'The press transfers the imposed images onto both faces of each sheet.'], ['Fold and gather', 'Fold the sheets into signatures and gather them in sequence for binding.']],
    links: ['Hand off the marked manuscript.', 'Export the composed pages for proofing.', 'Only approved pages enter imposition.', 'Send the imposed sheet layout to press.', 'Hand off the printed sheets.'] }),
];
