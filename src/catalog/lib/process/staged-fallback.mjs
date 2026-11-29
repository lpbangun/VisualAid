// The fixed 480 × 260 scene uses an index layout, not inferred physical
// positions. Relationships requiring a spatial placement must stay in the alt.
export function keyedParts(ids) {
  return ids.map((entity, i) => ({ entity, shape: 'rect', x: 16 + i % 4 * 116,
    y: 16 + Math.floor(i / 4) * 80, width: 100, height: 54 }));
}

// Shared by authored examples only. Runtime adapters bind these IDs from the
// existing brief; they cannot create stage or transition evidence.
export function addStageOrder(claims, entities, relationships, steps) {
  const sequence = steps.map(([label, description], i) => {
    const id = `stage-${i}`;
    entities.push({ id, label, description });
    return id;
  });
  const links = sequence.slice(1).map((to, i) => {
    const id = `advance-${i}`, from = sequence[i];
    claims[id] = `${claims[steps[i + 1][0]]} follows ${claims[steps[i][0]]}.`;
    relationships.push({ id, kind: 'flow', from, to, claim: id });
    return id;
  });
  return { sequence, links };
}
