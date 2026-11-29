import { createClient } from '../a2ui/client.mjs';
import { mountLesson, renderLesson } from './lesson.mjs';

// Use the same seal verification, schema, official A2UI processor and lifecycle as
// other catalog components. Independently sealed built-in slots use their own catalogs.
export async function boot(registry, guidedCatalog, surface, target, { onReady, onError = console.error, computeLive } = {}) {
  const client = createClient(registry);
  const renderers = { 'guided-explainer': {
    render: spec => renderLesson(spec),
    mount(root, spec) {
      const lesson = mountLesson(root.querySelector('.gx-lesson'), spec, { childError: onError, async mountChild(node, step) {
        if (!Object.hasOwn(surface.slots, step)) throw new Error('Missing compiled child figure.');
        const { batch, seal, rasters } = surface.slots[step];
        const expected = spec.steps.find(s => s.id === step);
        if (batch.messages[0].createSurface.surfaceId !== step || batch.messages[1].updateComponents.components[0].revision !== expected.revision) {
          throw new Error('Child batch does not match the approved step.');
        }
        let renderedError;
        const handle = await client.mount(node, batch, seal, {
          interactive: spec.interactive, computeLive,
          raster: id => Object.hasOwn(rasters, id) ? rasters[id] : null,
          onError: error => { renderedError = error; },
        });
        try {
          // A2uiSurface and its child render in separate Lit updates.
          await node.firstElementChild.updateComplete;
          if (!node.querySelector('.va-a2ui-view figure')) await new Promise(requestAnimationFrame);
          if (renderedError) throw renderedError;
          if (!node.querySelector('.va-a2ui-view figure')) throw new Error('A2UI child did not render its approved figure.');
          return handle;
        } catch (error) { handle.destroy(); throw error; }
      } });
      lesson.ready.then(() => { if (root.isConnected) onReady?.(); }).catch(onError);
      return () => lesson.destroy();
    },
  } };
  const guided = createClient({ ...registry, catalogs: [guidedCatalog], renderers });
  return guided.mount(target, surface.batch, surface.seal, { onError });
}

export function startNotebook(registry, guidedCatalog, approved) {
  const payload = JSON.parse(document.getElementById('gx-wire').textContent);
  payload.seal = approved.root;
  for (const [id, slot] of Object.entries(payload.slots)) slot.seal = approved.children[id];
  const target = document.getElementById('gx-app'), fallback = document.getElementById('gx-fallback');
  let ready = false;
  return boot(registry, guidedCatalog, payload, target, { onReady() {
    ready = true;
    fallback.remove(); target.hidden = false;
    target.dataset.ready = 'true';
    const deepLink = document.getElementById(location.hash.slice(1));
    deepLink?.scrollIntoView();
    window.dispatchEvent(new Event('resize'));
  }, onError(error) {
    if (!ready) fallback.querySelector('[data-load-error]').hidden = false;
    console.error(error);
  } }).catch(error => {
    fallback.querySelector('[data-load-error]').hidden = false;
    console.error(error);
  });
}
