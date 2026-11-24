import { readFile } from 'node:fs/promises';
import { fixture } from './fixture.mjs';
import { prepareAdmission } from './admit.mjs';

// stdout is private host authoring evidence, NOT a writer artifact or an AL release.
try {
  const file = process.argv[2];
  const packet = file ? JSON.parse(await readFile(file, 'utf8')) : fixture();
  const prepared = prepareAdmission(packet);
  if (!prepared.ok) {
    console.error(JSON.stringify(prepared));
    process.exitCode = 1;
  } else {
    const { sidecar, result, wire } = prepared;
    console.log(JSON.stringify({ audience: 'host-only', outcome: result.outcome, diagnostics: result.diagnostics,
      wire, sidecar }, null, 2));
  }
} catch (error) {
  console.error(JSON.stringify(error.issue ?? { message: error.message }));
  process.exitCode = 1;
}
