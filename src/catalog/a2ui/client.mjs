import { A2uiLitElement, A2uiSurface } from '@a2ui/lit';
import { Catalog, MessageProcessor } from '@a2ui/web_core';
import { A2uiButton, A2uiColumn, A2uiSlider, A2uiTabs, A2uiText } from '@a2ui/web_core/catalogs/basic/v1';
import { html } from 'lit';
import { z } from 'zod';
import { renderFrame } from '../frame.mjs';
import { hueById, tokens } from '../tokens.mjs';
import { escape } from '../drawing.mjs';
import { createMountRuntime } from '../runtime.mjs';
import { renderWithRelations } from '../lib/relation-drawing.mjs';
import { idPattern, revisionPattern, wireJSON } from './wire.mjs';

const text = z.string().min(1).regex(/\S/);
const strings = z.array(text).min(1);
const block = z.discriminatedUnion('type', [
  z.object({ type: z.literal('paragraph'), text }).strict(),
  z.object({ type: z.literal('list'), items: strings, ordered: z.boolean() }).strict(),
  z.object({ type: z.literal('table'), headers: strings, rows: z.array(strings).min(1) }).strict(),
]);
// Modules define proposal schemas, not compiled-data schemas. The closed spec
// envelope carries opaque JSON, checked against the approved revision before use.
const json = z.lazy(() => z.union([z.null(), z.boolean(), z.number().finite(), z.string(), z.array(json), z.record(json)]));
const schema = z.object({
  revision: z.string().regex(revisionPattern),
  spec: z.object({ caption: text, data: z.record(json), assets: z.array(z.string().regex(idPattern)),
    capabilities: z.array(z.string().regex(/^[a-z]+\.[a-z]+$/)).optional() }).strict(),
  alt: z.array(block).min(1),
}).strict();
const admittedRaster = /^data:image\/(?:png|jpeg);base64,[a-z0-9+/]+={0,2}$/i;
const sessions = new WeakMap();

// The official client registers custom elements by constructor identity. Reuse
// each tag's constructor across client instances, but keep its renderer per host.
const elementTypes = new Map();
function registration({ name, tagName }) {
  if (!elementTypes.has(tagName)) elementTypes.set(tagName, class Visual extends A2uiLitElement {
    render() { return html`<div class="va-a2ui-view"></div>`; }
    updated(changes) {
      super.updated(changes);
      if (!this.isConnected) return;
      const container = this.querySelector('.va-a2ui-view');
      const session = sessions.get(this.closest('a2ui-surface'));
      const props = this.controller?.props;
      const expected = session?.expected.get(this.node?.componentId);
      try {
        const entry = expected && session.entries.get(expected.name);
        if (entry?.tagName !== this.localName || !props) throw new Error('Missing approved visual.');
        const { kind, requires } = entry;
        const family = session.families[entry.family];
        const renderer = session.renderers[kind];
        // Pass only the component's three props (not official runtime mixins).
        const parsed = schema.parse({ revision: props.revision, spec: props.spec, alt: props.alt });
        if (parsed.alt.some(block => block.type === 'table' && block.rows.some(row => row.length !== block.headers.length))) {
          throw new Error('Text alternative has unequal table rows.');
        }
        const identity = wireJSON(parsed);
        if (parsed.revision !== expected.revision || identity !== expected.identity) throw new Error('Wrong visual revision or payload.');
        if (this.identity === identity) return;
        this.cleanup?.();
        this.cleanup = undefined;
        const { spec, alt } = parsed;
        const raster = id => {
          if (!spec.assets.includes(id)) throw new Error('Raster is not bound to this visual.');
          const source = session.raster(id);
          if (typeof source !== 'string' || !admittedRaster.test(source)) throw new Error('Host must resolve the admitted raster as a local PNG or JPEG.');
          return source;
        };
        const renderKind = (id, data) => {
          const child = session.renderEntries.get(id);
          if (!child) throw new TypeError('Child kind is not registered in an advertised catalog.');
          const { family } = child;
          return `<div class="va-probe-inner" data-va-kind="${escape(id)}" data-va-hue="blue">${renderWithRelations(id, child.module, data,
            { family, hue: hueById.blue, tokens, raster, renderKind })}</div>`;
        };
        const visual = renderWithRelations(kind,renderer,spec.data,{ family, hue: hueById.blue, tokens, raster, renderKind });
        if (typeof visual !== 'string' || !visual.trim()) throw new Error('Invalid kind renderer output.');
        // Only registry-generated markup reaches this sink; no message field is HTML.
        container.innerHTML = renderFrame({ family, kind, caption: spec.caption, visual, alt });
        const root = container.querySelector('.va-visual');
        if (session.interactive) {
          const runtime = createMountRuntime({ entries: session.renderEntries, capabilities: [...requires, ...(spec.capabilities ?? [])],
            computeLive: session.computeLive, reducedMotion: session.reducedMotion, raster });
          this.cleanup = runtime.mountKind(kind, root, spec.data);
        }
        if (!root.querySelector('[data-va-inspection][tabindex="0"]')) {
          root.tabIndex = 0;
          root.setAttribute('role', 'region');
          root.setAttribute('aria-label', spec.caption);
        }
        this.identity = identity;
      } catch (error) {
        this.cleanup?.();
        this.cleanup = undefined;
        this.identity = undefined;
        container.textContent = 'This visual could not be displayed.';
        session?.onError(error);
      }
    }
    connectedCallback() { super.connectedCallback(); this.requestUpdate(); }
    disconnectedCallback() {
      try { this.cleanup?.(); }
      finally {
        this.cleanup = undefined;
        this.identity = undefined;
        super.disconnectedCallback();
      }
    }
  });
  return { name, schema, tagName, element: elementTypes.get(tagName) };
}

// The official tabs already support Tab and native button activation. Add the
// conventional tab-list shortcuts without replacing the basic component.
function tabKeys(event) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.defaultPrevented) return;
  const current = event.target.closest('a2ui-tabs [role="tab"]');
  if (!current) return;
  const tabs = [...current.closest('[role="tablist"]').querySelectorAll('[role="tab"]')];
  const index = tabs.indexOf(current);
  const last = tabs.length - 1;
  const next = { Home: 0, End: last, ArrowLeft: index === 0 ? last : index - 1, ArrowRight: index === last ? 0 : index + 1 };
  if (!Object.hasOwn(next, event.key)) return;
  event.preventDefault();
  const tab = tabs[next[event.key]];
  tab.focus();
  tab.click();
}

const sha256 = async text => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))),
  b => b.toString(16).padStart(2, '0')).join('');

// Inputs to this factory are build-generated registry entries and trusted code.
export function createClient({ catalogs, families, renderers, advertisedCatalogs = catalogs.map(c => c.id) }) {
  const advertised = new Set(advertisedCatalogs);
  const supported = catalogs.filter(c => advertised.has(c.id));
  const entries = new Map(supported.flatMap(c => c.components.map(entry => [entry.name, entry])));
  const renderEntries = new Map([...entries.values()].map(({ kind, family, requires }) => [kind, { family: families[family], requires, module: renderers[kind] }]));
  const official = supported.map(({ id, protocol, components }) => new Catalog(id, protocol, [
    A2uiColumn, A2uiText, A2uiButton, A2uiTabs, A2uiSlider, ...components.map(registration),
  ]));
  const ids = Object.freeze(official.map(c => c.id));
  return Object.freeze({
    advertisedCatalogs: ids,
    // There is intentionally no raw processor or message ingress. approvedSeal
    // must come from the trusted host, independent of the batch being checked.
    async mount(target, batch, approvedSeal, { raster = () => null, interactive = true, computeLive, reducedMotion, onError = () => {} } = {}) {
      const serialized = wireJSON(batch);
      if (!revisionPattern.test(approvedSeal) || await sha256(serialized) !== approvedSeal) throw new TypeError('A2UI batch does not match the approved host revision.');
      // Snapshot before awaiting verification; the caller cannot mutate the input
      // between verification, component checks and processor dispatch.
      const { messages, deletion } = JSON.parse(serialized);
      const { catalogId } = messages[0].createSurface;
      const components = messages[1].updateComponents.components;
      for (const id of [catalogId, ...components.map(c => c['@catalogId'] ?? catalogId)]) {
        if (!ids.includes(id)) throw new TypeError(`Client has not advertised ${id}.`);
      }
      const expected = new Map(components.filter(c => c.revision).map(({ id, component, revision, spec, alt }) =>
        [id, { name: component, revision, identity: wireJSON({ revision, spec, alt }) }]));
      const element = new A2uiSurface();
      element.setAttribute('data-va-a2ui', '');
      element.addEventListener('keydown', tabKeys);
      const processor = new MessageProcessor(official, undefined, { version: messages[0].version,
        validationConfig: { allowedMessages: ['createSurface', 'updateComponents', 'deleteSurface'] },
      });
      sessions.set(element, { expected, entries, families, renderers, renderEntries, raster, interactive, computeLive, reducedMotion, onError });
      try {
        processor.onSurfaceCreated(surface => { element.surface = surface; });
        processor.processMessages(messages);
        target.append(element);
      } catch (error) {
        sessions.delete(element);
        element.remove();
        processor.dispose();
        throw error;
      }
      let disposed = false;
      return Object.freeze({ destroy() {
        if (disposed) return;
        disposed = true;
        sessions.delete(element);
        element.removeEventListener('keydown', tabKeys);
        element.remove();
        try { processor.processMessages([deletion]); }
        finally { processor.dispose(); }
      } });
    },
  });
}
