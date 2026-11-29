import { isLocation, plainText } from './contracts.mjs';
import { locateAnnotations } from './annotations.mjs';
import { exact } from '../../spec.mjs';

function readReply(value, marks, correctionAllowed) {
  if (typeof value !== 'string' || value.length > 32768) throw new TypeError('Expected bounded overlay JSON.');
  const reply = JSON.parse(value);
  if (!Array.isArray(reply) || reply.length !== marks.length || new Set(reply.map(m => m?.id)).size !== marks.length ||
      !reply.every(m => exact(m, ['id', 'pass', 'reason', 'location']) && marks.some(a => a.entity.id === m.id) &&
        typeof m.pass === 'boolean' && plainText(m.reason, 240) &&
        (m.location === null || (correctionAllowed && !m.pass && isLocation(m.location))))) throw new TypeError('Invalid overlay verdict.');
  return new Map(reply.map(m => [m.id, m]));
}

// The trusted host composes the raster with the library's vector marks and
// supplies the judge; ordinary offline library use has no browser dependency.
export async function verifyAnnotations(annotations, input, verify) {
  let current = annotations;
  const rounds = [];
  for (let pass = 0; pass < 2 && current.length; pass++) {
    let reply;
    try {
      reply = readReply(await verify(structuredClone({...input, marks:current, correctionAllowed:pass === 0})), current, pass === 0);
    } catch {
      rounds.push({error:'Overlay judge was unavailable or returned malformed JSON.', marks:current.map(m => ({id:m.entity.id, geometry:m.geometry}))});
      current = [];
      break;
    }
    rounds.push({marks:current.map(m => ({geometry:m.geometry, ...reply.get(m.entity.id)}))});
    let moved = false;
    current = current.flatMap(mark => {
      const check = reply.get(mark.entity.id);
      if (check.pass) return [mark];
      if (pass !== 0 || !check.location) return [];
      const next = locateAnnotations([mark], [check]).annotations[0];
      if (next && JSON.stringify(next.geometry) !== JSON.stringify(mark.geometry)) { moved = true; return [next]; }
      return [];
    });
    if (!moved) break;
  }
  return {annotations:current, rounds};
}
