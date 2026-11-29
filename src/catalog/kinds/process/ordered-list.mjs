import { sequenceExample } from '../../reference/examples.mjs';
import { bindSequence, renderOrdered, sequenceSchema } from '../../reference/sequence.mjs';

export const id = 'ordered-list';
export const schema = sequenceSchema;
export const compile = (fields, ctx) => bindSequence(fields, ctx, ['flow', 'above']);
export const render = renderOrdered;

export const examples = [
  sequenceExample(id, 'introductory', { caption: 'Checking out a library book', prompt: 'State the steps in reading order.', kindOfLink: 'flow',
    steps: [['Choose', 'Pick a book.'], ['Scan', 'Scan its barcode.'], ['Borrow', 'Take the checked-out book home.']], links: ['Take the chosen book to the scanner.', 'A successful scan records the loan.'] }),
  sequenceExample(id, 'advanced', { caption: 'Survey data before publication', prompt: 'Keep the dependency between each pair of steps explicit.', kindOfLink: 'flow',
    steps: [['Collect', 'Record the survey replies.'], ['Screen', 'Review replies for missing data.'], ['Aggregate', 'Compute totals from eligible replies.'], ['Publish', 'Release the totals, not the replies.']],
    links: ['Collected replies go to screening.', 'Screening determines which replies are eligible.', 'Only aggregates move to publication.'] }),
];
