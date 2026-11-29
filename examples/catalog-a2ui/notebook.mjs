import { createClient } from '../../src/catalog/a2ui/client.mjs';
import { computeExampleLive } from '../../src/catalog/lib/probe/example-live.mjs';

export async function run(registry) {
  const client = createClient(registry);
  const data = JSON.parse(document.getElementById('notebook-data').textContent);
  const select = document.getElementById('inspect-slot');
  const toggle = document.getElementById('toggle-slot');
  const wire = document.getElementById('wire');
  const handles = new Map();
  const closed = new Set();
  const targets = new Map(Array.from(document.querySelectorAll('[data-slot]'), el => [el.dataset.slot, el]));
  function failed(id, error) {
    targets.get(id).textContent = 'This slot could not be rendered.';
    targets.get(id).dataset.failed = 'true';
    console.error(error);
  }
  async function open(id) {
    const { batch, rasters } = data[id];
    const target = targets.get(id);
    target.replaceChildren();
    handles.set(id, await client.mount(target, batch, VISUALAID_SEALS[id], {
      raster: asset => Object.hasOwn(rasters, asset) ? rasters[asset] : null,
      computeLive: computeExampleLive,
      onError: error => failed(id, error),
    }));
    closed.delete(id);
  }
  function inspect() {
    const id = select.value;
    const { messages, deletion } = data[id].batch;
    const isClosed = closed.has(id);
    wire.textContent = JSON.stringify(isClosed ? [...messages, deletion] : messages, null, 2);
    toggle.textContent = isClosed ? 'Reopen selected slot' : 'Close selected slot';
    toggle.disabled = !isClosed && !handles.has(id);
  }
  select.addEventListener('change', inspect);
  toggle.addEventListener('click', async () => {
    const id = select.value;
    if (closed.has(id)) {
      toggle.disabled = true;
      try { await open(id); }
      catch (error) { failed(id, error); }
    } else {
      handles.get(id).destroy();
      handles.delete(id);
      targets.get(id).textContent = 'Visual closed. The passage is still available above.';
      closed.add(id);
    }
    inspect();
  });
  inspect();
  await Promise.all(Array.from(targets.keys(), async id => {
    try { await open(id); }
    catch (error) { failed(id, error); }
  }));
  inspect();
}
