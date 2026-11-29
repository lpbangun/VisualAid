import { sequenceExample } from '../../reference/examples.mjs';
import { bindSequence, sequenceSchema } from '../../reference/sequence.mjs';
import { sequenceLedger, ledgerStyles } from '../../lib/process/ledger.mjs';
export { mount } from '../../lib/process/inspection.mjs';

export const id = 'ordered-list';
export const schema = sequenceSchema;
export const compile = (fields, ctx) => bindSequence(fields, ctx, ['flow', 'above']);
export const render = spec => sequenceLedger(spec, { prose:true });
export const styles = ledgerStyles(id);

export const examples = [
  sequenceExample(id, 'introductory', { caption: 'Checking out a library book', prompt: 'State the steps in reading order.', kindOfLink: 'flow',
    steps: [['Choose', 'Pick a book.'], ['Scan', 'Scan its barcode.'], ['Borrow', 'Take the checked-out book home.']], links: ['Take the chosen book to the scanner.', 'A successful scan records the loan.'] }),
  sequenceExample(id, 'advanced', { caption: 'Survey data before publication', prompt: 'Keep the dependency between each pair of steps explicit.', kindOfLink: 'flow',
    steps: [['Define the denominator', 'Write down which responses are eligible and how missing answers will be counted.'], ['Collect', 'Record each response without putting names in the analysis table.'], ['Screen', 'Flag duplicates and mark missing answers separately from zero.'], ['Aggregate', 'Use the eligible responses to calculate each count and its denominator.'], ['Review disclosure risk', 'Check whether small counts could identify a respondent before releasing any table.'], ['Publish', 'Release the eligible aggregate results with their denominator and missing-data note.']],
    links: ['Apply the written rule consistently.', 'Screen the collected records before counting.', 'The screening flags determine eligibility.', 'Send only the proposed tables to disclosure review.', 'Release only the aggregates that passed review.'] }),
];
