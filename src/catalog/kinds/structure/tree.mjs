export { mount } from '../../lib/process/inspection.mjs';
import { object, requireAt } from '../../contracts.mjs';
import { bindRelations, entities, relationAlt, relationExample, relationships } from '../../lib/structure/relations.mjs';
import { layeredDiagram, layeredStyles } from '../../lib/process/layered.mjs';

export const id = 'tree';
export const schema = object({ relationships: { ...relationships, description: 'Use inside edges (child to parent) or explicit descent links (parent to child) from the brief.' }, entities }, ['relationships']);
export function compile(fields, ctx) {
  const { nodes, edges } = bindRelations(fields, ctx);
  const parents = new Map(), children = new Map(nodes.map(({ id }) => [id, []]));
  edges.forEach(({ from, to, kind, text }, i) => {
    const at = `/fields/relationships/${i}`;
    requireAt(kind === 'inside' || kind === 'linked', at, 'Use a checked containment or descent relationship.', { code: 'tree-edge-kind' });
    const [parent, child] = kind === 'inside' ? [to, from] : [from, to];
    requireAt(!parents.has(child), at, 'Each child in a hierarchy has only one parent.', { code: 'tree-multiple-parents' });
    parents.set(child, { parent, at });
    children.get(parent).push({ id: child, text });
  });
  for (const { id } of nodes) {
    let current = id;
    const seen = new Set([id]);
    while (parents.has(current)) {
      const { parent, at } = parents.get(current);
      requireAt(!seen.has(parent), at, 'A hierarchy cannot contain a cycle.', { code: 'tree-cycle' });
      seen.add(parent);
      current = parent;
    }
    requireAt(seen.size <= 6, '/fields/relationships', 'Show at most six levels in a single tree.', { code: 'tree-depth' });
  }
  const roots = nodes.filter(({ id }) => !parents.has(id));
  requireAt(roots.length === 1, '/fields/relationships', 'Choose one connected hierarchy with one root.', { code: 'tree-root' });
  const byId = new Map(nodes.map(node => [node.id, node]));
  const layout = [], orderedNodes = [];
  function visit(id, depth, incoming = null) {
    const node = byId.get(id);
    orderedNodes.push(node);
    layout.push({ ...node, depth, incoming, children: children.get(id).length });
    for (const child of children.get(id)) visit(child.id, depth + 1, child.text);
  }
  visit(roots[0].id, 0);
  return { spec: { layout }, alt: relationAlt({ nodes: orderedNodes, edges }), diagnostics: [] };
}

export function render({ layout }) {
  const ancestors = [], stages = [], edges = [];
  for (const { id, depth, incoming } of layout) {
    (stages[depth] ??= []).push(id);
    if (depth) edges.push({ from: ancestors[depth - 1], to: id, text: incoming, kind: 'linked' });
    ancestors[depth] = id;
  }
  return layeredDiagram({ nodes: layout, edges, stages, tree: true, label: 'Level' });
}
export const fallback = fields => fields;
export const styles = layeredStyles(id);
export const examples = [
  relationExample(id, 'introductory', { caption: 'A book on the library shelf', prompt: 'Library skills, primary school: show where the story is inside the library.',
    parts: [['library', 'Library', 'The library holds the book collection.'], ['fiction', 'Fiction shelves', 'The shelves hold stories.'], ['poetry', 'Poetry shelves', 'The shelves hold books of poems.'], ['tales', 'Fairy-tale book', 'One of the storybooks is a collection of fairy tales.']],
    links: [['fiction', 'library', 'inside', 'The fiction shelves are in the library.'], ['poetry', 'library', 'inside', 'The poetry shelves are in the library.'], ['tales', 'fiction', 'inside', 'The fairy-tale book is on a fiction shelf.']] }),
  relationExample(id, 'advanced', { caption: 'A simplified vertebrate cladogram', prompt: 'Undergraduate zoology: show why birds share a more recent common ancestor with crocodilians than with lizards. Do not imply branch lengths or include omitted lineages.',
    parts: [['tetrapods', 'Tetrapods', 'This simplified clade includes amphibians and amniotes.'], ['amphibians', 'Amphibians', 'Frogs and salamanders belong here.'], ['amniotes', 'Amniotes', 'This branch includes mammals and the sauropsids.'], ['mammals', 'Mammals', 'Mammals are on the synapsid side of the amniote split.'], ['sauropsids', 'Sauropsids', 'The displayed groups here are lepidosaurs and archosaurs.'], ['lepidosaurs', 'Lepidosaurs', 'Lizards are lepidosaurs.'], ['archosaurs', 'Archosaurs', 'Birds and crocodilians share this more recent node.'], ['birds', 'Birds', 'Birds are living archosaurs.'], ['crocs', 'Crocodilians', 'Crocodilians are the other living archosaur lineage.']],
    links: [['tetrapods', 'amphibians', 'linked', 'Amphibians descend within tetrapods.'], ['tetrapods', 'amniotes', 'linked', 'Amniotes descend within tetrapods.'], ['amniotes', 'mammals', 'linked', 'Mammals descend within amniotes.'], ['amniotes', 'sauropsids', 'linked', 'Sauropsids descend within amniotes.'], ['sauropsids', 'lepidosaurs', 'linked', 'Lepidosaurs descend within sauropsids.'], ['sauropsids', 'archosaurs', 'linked', 'Archosaurs descend within sauropsids.'], ['archosaurs', 'birds', 'linked', 'Birds descend within archosaurs.'], ['archosaurs', 'crocs', 'linked', 'Crocodilians descend within archosaurs.']] }),
];
