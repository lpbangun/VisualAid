#!/usr/bin/env node
// Update status cells from this exact checkout's strict shared conformance run.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('..', import.meta.url);
const path = new URL('src/catalog/catalog.v1.json', root);
const original = readFileSync(path, 'utf8');
const { kinds } = JSON.parse(original);
const run = spawnSync(process.execPath, ['--test', '--test-reporter=tap', 'tests/catalog/conformance.test.mjs'], {
  cwd: fileURLToPath(root), encoding: 'utf8', maxBuffer: 8 * 1024 * 1024,
});
const results = new Map([...run.stdout.matchAll(/^(ok|not ok) \d+ - ([a-z0-9-]+) conforms on every example$/gm)]
  .map(([, status, kind]) => [kind, status === 'ok']));
if (run.error || run.signal || !/^ok \d+ - shared layout uses only generated palette tokens$/m.test(run.stdout) ||
    results.size !== kinds.length || kinds.some(k => !results.has(k.id))) {
  throw new Error(`Incomplete or invalid conformance results.\n${run.stdout}\n${run.stderr}`);
}
const next = original.replace(/("id":\s*"([a-z0-9-]+)"[^\n]*?"status":\s*")(shipped|extend|new)(")/g,
  (line, head, kind, status, tail) => results.has(kind) ? `${head}${results.get(kind) ? 'shipped' : status === 'shipped' ? 'extend' : status}${tail}` : line);
const failures = [...results].filter(([, passed]) => !passed).map(([id]) => id);
console.log(`${kinds.length - failures.length}/${kinds.length} kinds pass shared conformance.`);
if (failures.length) console.log(`Not conforming: ${failures.join(', ')}`);
if (process.argv.includes('--write')) {
  writeFileSync(path, next);
  const check = spawnSync(process.execPath, ['scripts/catalog-check.mjs', '--write'], { cwd: fileURLToPath(root), stdio: 'inherit' });
  if (check.status !== 0) process.exitCode = 1;
} else if (next !== original) {
  console.error('Stale statuses. Run node scripts/catalog-status.mjs --write.');
  process.exitCode = 1;
}
