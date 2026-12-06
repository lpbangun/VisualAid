import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { basename, dirname, isAbsolute, join } from 'node:path';
import { test } from 'node:test';
import { judgeFigure, dimensions } from '../../scripts/bench/judging.mjs';
import { loadCell } from '../../scripts/bench/run.mjs';
import { createJudge, createWriter } from '../../scripts/bench/writers.mjs';

async function mockCli(t, program, events) {
  const dir = await mkdtemp(join(tmpdir(), 'visualaid-provider-test-'));
  const originalPath = process.env.PATH;
  const originalLog = process.env.VISUALAID_PROVIDER_TEST_LOG;
  t.after(async () => {
    if (originalPath === undefined) delete process.env.PATH;
    else process.env.PATH = originalPath;
    if (originalLog === undefined) delete process.env.VISUALAID_PROVIDER_TEST_LOG;
    else process.env.VISUALAID_PROVIDER_TEST_LOG = originalLog;
    await rm(dir, { recursive: true, force: true });
  });
  const log = join(dir, 'call.json');
  await writeFile(join(dir, program), `#!${process.execPath}
const { readFileSync, readdirSync, writeFileSync } = require('node:fs');
const args = process.argv.slice(2);
const imageIndex = args.indexOf('--image');
const image = imageIndex === -1 ? null : args[imageIndex + 1];
writeFileSync(process.env.VISUALAID_PROVIDER_TEST_LOG, JSON.stringify({
  args, cwd: process.cwd(), files: readdirSync('.'),
  stdin: readFileSync(0, 'utf8'), image: image && readFileSync(image).toString('base64'),
  goConfig: ${program === 'opencode' ? "JSON.parse(process.env.OPENCODE_CONFIG_CONTENT || '{}')" : 'null'},
}));
writeFileSync(1, ${JSON.stringify(events.map(event => JSON.stringify(event)).join('\n') + '\n')});
writeFileSync(2, 'CLI trace marker');
`, { mode: 0o700 });
  // A provider-name regression can never launch a production CLI.
  process.env.PATH = dir;
  process.env.VISUALAID_PROVIDER_TEST_LOG = log;
  return { dir, call: async () => JSON.parse(await readFile(log, 'utf8')) };
}

const arg = (args, name) => {
  const index = args.indexOf(name);
  assert.notEqual(index, -1, name);
  return args[index + 1];
};

const goText = text => ({ type: 'text', part: { text } });
const codexMessage = (type, text) => ({ type: 'item.completed', item: { type, text } });

test('OpenCode Go requests Hy4 high and returns only streamed answer text', async t => {
  const mock = await mockCli(t, 'opencode', [
    { type: 'step_start' },
    { type: 'reasoning', part: { text: 'Reasoning trace marker' } },
    goText('{"figures":'),
    goText('[]}'),
    { type: 'step_finish', part: { reason: 'stop', cost: 0.001 } },
  ]);
  const prompt = 'Mock lesson prompt with a literal --variant argument';
  const result = await createWriter('opencode-go')(prompt);
  const { args, cwd, goConfig, stdin } = await mock.call();
  assert.equal(args[0], 'run');
  assert.ok(args.includes('--pure'));
  assert.equal(arg(args, '--format'), 'json');
  assert.equal(arg(args, '--model'), 'opencode-go/hy4');
  assert.equal(arg(args, '--variant'), 'high');
  assert.ok(stdin.includes(prompt));
  assert.ok(!args.some(value => value.includes(prompt)));
  assert.deepEqual(goConfig.enabled_providers, ['opencode-go']);
  assert.equal(goConfig.agent.benchmark.permission['*'], 'deny');
  assert.equal(result.raw, '{"figures":\n[]}');
  await assert.rejects(stat(cwd), { code: 'ENOENT' });
});

test('OpenCode Go usage errors reject the turn even when the CLI exits zero', async t => {
  await mockCli(t, 'opencode', [
    goText('{"figures":[]}'),
    { type: 'error', error: { name: 'APIError', data: { message: 'Usage limit reached', statusCode: 429 } } },
  ]);
  await assert.rejects(createWriter('opencode-go')('Mock lesson'), { code: 'writer-rate-limited' });
});

test('Codex writer uses an ephemeral JSON turn and returns only its answer', async t => {
  const mock = await mockCli(t, 'codex', [
    { type: 'thread.started', thread_id: 'session trace marker' },
    codexMessage('reasoning', 'Reasoning trace marker'),
    codexMessage('agent_message', 'Interim status marker'),
    codexMessage('agent_message', '{"figures":[]}'),
    { type: 'turn.completed', usage: { input_tokens: 100, output_tokens: 20 } },
  ]);
  const prompt = 'Mock lesson prompt with a new line\nand a literal --model argument';
  const result = await createWriter('codex', { model: 'gpt-6.2-sol', effort: 'high' })(prompt);
  const { args, stdin } = await mock.call();
  assert.equal(args[0], 'exec');
  assert.ok(args.includes('--ephemeral'));
  assert.ok(args.includes('--json'));
  assert.equal(arg(args, '--sandbox'), 'read-only');
  assert.ok(args.includes('forced_login_method="chatgpt"'));
  assert.equal(arg(args, '--model'), 'gpt-6.2-sol');
  assert.ok(args.some(value => /^model_reasoning_effort="?high"?$/.test(value)));
  assert.ok(stdin.includes(prompt));
  assert.ok(!args.some(value => value.includes(prompt)));
  assert.equal(result.raw, '{"figures":[]}');
});

for (const [program, writer, events] of [
  ['opencode', 'opencode-go', [{ type: 'tool_use', part: { text: 'Tool trace marker' } }, goText('{}')]],
  ['codex', 'codex', [codexMessage('command_execution', 'Tool trace marker'),
    codexMessage('agent_message', '{}'), { type: 'turn.completed' }]],
  ['codex', 'codex', [codexMessage('agent_message', '{}')]],
]) {
  test(`${writer} rejects ${events.length === 1 ? 'an incomplete turn' : 'a turn with tool use'}`, async t => {
    await mockCli(t, program, events);
    await assert.rejects(createWriter(writer)('Mock lesson'), error =>
      error.message.includes('CLI did not complete') && !error.message.includes('Tool trace marker'));
  });
}

test('independent Codex high judge receives the staged image and the blind review prompt', async t => {
  const verdict = {
    ...Object.fromEntries(dimensions.map(key => [key, 2])),
    verdict: 'strong',
    reason: 'The visible bars compare the shares.',
  };
  const mock = await mockCli(t, 'codex', [
    codexMessage('reasoning', 'Reasoning trace marker'),
    codexMessage('agent_message', JSON.stringify(verdict)),
    { type: 'turn.completed' },
  ]);
  const cell = await loadCell('arithmetic/primary');
  const caption = 'caption';
  const figure = { version: 1, task: 'answer', kind: 'bar', caption, fields: { dataset: 'shares' } };
  const compiled = cell.host.compile(figure);
  assert.ok(compiled.ok);
  const end = { proposal: figure, revision: compiled.revision };
  const png = await readFile(new URL('./image/fixtures/fold-0.png', import.meta.url));
  const screenshot = join(mock.dir, 'writer-output.png');
  const cachePath = join(mock.dir, 'judge.json');
  await writeFile(screenshot, png);
  const judgeConfig = { name: 'codex', model: 'gpt-6.2-sol', effort: 'high' };
  const result = await judgeFigure({ cell, end, screenshot, cachePath, judgeConfig, judge: createJudge(judgeConfig) });

  assert.deepEqual(result, { status: 'judged', ...verdict });
  const { args, cwd, files, stdin, image } = await mock.call();
  const attachment = arg(args, '--image');
  assert.equal(arg(args, '--model'), 'gpt-6.2-sol');
  assert.ok(args.some(value => /^model_reasoning_effort="?high"?$/.test(value)));
  assert.ok(args.includes('--ephemeral'));
  assert.ok(isAbsolute(attachment));
  assert.equal(basename(attachment), 'figure.png');
  assert.notEqual(dirname(attachment), mock.dir);
  assert.notEqual(cwd, mock.dir);
  assert.ok(!files.includes(basename(screenshot)));
  assert.equal(image, png.toString('base64'));
  assert.ok(stdin.includes(cell.task) && stdin.includes(cell.passage));
  assert.ok(!stdin.includes(JSON.stringify(figure)));
  assert.doesNotMatch(stdin, /(?:PROPOSAL|TEXT ALTERNATIVE)\n/);
  const cached = JSON.parse(await readFile(cachePath, 'utf8'));
  assert.equal(cached.raw, JSON.stringify(verdict));
  await assert.rejects(stat(cwd), { code: 'ENOENT' });
  await assert.rejects(stat(attachment), { code: 'ENOENT' });
});
