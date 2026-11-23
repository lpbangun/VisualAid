// Independent caller's changed brief: different prices, run range, labels, starting setup and order.
// The public model and third-party component should work with the new proposal unchanged.
import { readFileSync } from 'node:fs';
const spec = JSON.parse(readFileSync(new URL('../explainer-consumer/packs/print-shop.json', import.meta.url)));
const { pack, proposal } = spec;
pack.lesson = { title: 'A revised quote for event programs', objective: 'Find the revised crossover between two total prices.', context: 'This fictional quote is for event programs in a larger run. Neither offer has a minimum.' };
pack.task.prompt = 'Find the cheaper plan for 9 programs, then find their tie.';
const [copies, fee] = pack.parameters;
Object.assign(copies, { label: 'Number of programs', unit: 'programs', max: 30, initial: 9 });
fee.initial = 20;
const v = pack.facts[0].value;
v.title = 'Total quote for event programs';
v.x = { label: 'Run size', unit: 'programs', domain: [0, 30] };
v.y.domain = [0, 150];
v.series[0].coefficients[1] = 5;
v.series[1].coefficients[1] = 3;
v.limits = 'Fictional quote: Plan A is $5 per program. Plan B is the selected fee plus $3 per program. The lines guide comparison of whole-program counts. No taxes or other adjustments.';
[proposal.rows[1], proposal.rows[2]] = [proposal.rows[2], proposal.rows[1]];
process.stdout.write(JSON.stringify(spec, null, 2) + '\n');
