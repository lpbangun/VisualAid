import test from 'node:test';
import { checkFamily } from '../atlas-consistency.mjs';

test('the built atlas shares legible inspection in language', { skip: !process.env.PLAYWRIGHT_MODULE, timeout: 180_000 }, () => checkFamily('language'));
