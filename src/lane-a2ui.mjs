import { isDeepStrictEqual as equal } from 'node:util';

// A2UI v0.8 message-shaped mapping for the visual composition only. The Lane
// catalog components are proposed application components, not installed widgets.
const surface = 'passing-lane';
const catalogId = 'urn:visualaid:passing-lane:1';
const kindName = { support: 'LaneSupport', prediction: 'LanePrediction' };
const binding = path => ({ path: `/${path}` });
const string = (key, valueString) => ({ key, valueString });
const number = (key, valueNumber) => ({ key, valueNumber });
const map = (key, valueMap) => ({ key, valueMap });
const scenarioEntry = ({ kind, scenario }) => map(kind, [string('id', scenario.id),
  ...['passer', 'receiver', 'defender'].map(role => map(role, [number('x', scenario[role][0]), number('y', scenario[role][1])]))]);

export function mapLaneToA2UI(artifact) {
  const components = [
    { id: 'root', component: { Column: { children: { explicitList: artifact.blocks.map(b => b.kind) } } } },
    ...artifact.blocks.map(b => ({ id: b.kind, component: { [kindName[b.kind]]: {
      scenario: binding(b.kind), rule: binding('rule'), ...(b.kind === 'support' ? { offer: binding('offer') } : { attemptKey: binding('attemptKey') }),
    } } })),
  ];
  const contents = [string('rule', artifact.rule), string('attemptKey', artifact.attemptKey),
    { key: 'offer', valueBoolean: artifact.blocks.find(b => b.kind === 'support').offer }, ...artifact.blocks.map(scenarioEntry)];
  const messages = [
    { surfaceUpdate: { surfaceId: surface, components } },
    { dataModelUpdate: { surfaceId: surface, contents } },
    { beginRendering: { surfaceId: surface, root: 'root', catalogId } },
  ];
  checkLaneA2UI(artifact, messages);
  return messages;
}

function unpack(entries) {
  const model = new Map();
  for (const { key, ...typed } of entries) {
    const [type] = Object.keys(typed);
    const value = typed[type];
    const valid = (type === 'valueString' && typeof value === 'string') ||
      (type === 'valueBoolean' && typeof value === 'boolean') || (type === 'valueNumber' && Number.isFinite(value)) ||
      (type === 'valueMap' && Array.isArray(value));
    if (model.has(key) || typeof key !== 'string' || Object.keys(typed).length !== 1 || !valid) throw new TypeError('Invalid A2UI model binding.');
    model.set(key, type === 'valueMap' ? Object.fromEntries(unpack(value)) : value);
  }
  return model;
}

// Local subset/round-trip check, not a claim of external A2UI schema conformance.
export function checkLaneA2UI(artifact, messages) {
  const expected = ['surfaceUpdate', 'dataModelUpdate', 'beginRendering'];
  const requireMatch = (ok, why) => { if (!ok) throw new TypeError(`A2UI mapping: ${why}.`); };
  requireMatch(equal(messages.map(m => Object.keys(m)), expected.map(k => [k])), 'message order');
  const [ui, data, begin] = messages.map((m, i) => m[expected[i]]);
  requireMatch([ui, data].every(m => m.surfaceId === surface) && equal(begin, { surfaceId: surface, root: 'root', catalogId }), 'surface/root/catalog reference');
  requireMatch(equal(Object.keys(ui).sort(), ['components', 'surfaceId']) && equal(Object.keys(data).sort(), ['contents', 'surfaceId']), 'message fields');
  const nodes = new Map(ui.components.map(n => [n.id, n.component]));
  requireMatch(nodes.size === 3 && ui.components.length === 3, 'missing or duplicate component reference');
  const root = nodes.get(begin.root);
  requireMatch(equal(root, { Column: { children: { explicitList: artifact.blocks.map(b => b.kind) } } }), 'component order or reference');
  const model = unpack(data.contents);
  requireMatch(model.size === 5, 'unexpected model binding');
  for (const { kind, scenario, offer } of artifact.blocks) {
    const component = nodes.get(kind);
    const props = component?.[kindName[kind]];
    const extra = kind === 'support' ? 'offer' : 'attemptKey';
    requireMatch(component && Object.keys(component).length === 1 && props && equal(Object.keys(props).sort(), [extra, 'rule', 'scenario'].sort()), 'custom catalog component');
    const read = (prop, key) => {
      requireMatch(equal(props[prop], { path: `/${key}` }) && model.has(key), 'unresolved binding');
      return model.get(key);
    };
    requireMatch(read('rule', 'rule') === artifact.rule && read(extra, extra) === (kind === 'support' ? offer : artifact.attemptKey), 'binding changes rule, offer or attempt identity');
    const points = Object.fromEntries(['passer', 'receiver', 'defender'].map(r => [r, { x: scenario[r][0], y: scenario[r][1] }]));
    requireMatch(equal(read('scenario', kind), { id: scenario.id, ...points }), 'binding changes spatial facts');
  }
  return true;
}
