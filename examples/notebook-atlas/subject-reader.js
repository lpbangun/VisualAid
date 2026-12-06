// Bundled with the trusted catalog client by build-subject-notebooks.mjs.
const { batches, rasters } = JSON.parse(document.querySelector('#notebook-data').textContent);
const seals = JSON.parse(document.querySelector('#host-seals').textContent);
for (const slot of document.querySelectorAll('[data-slot]')) {
  const id = slot.dataset.slot;
  const fallback = slot.nextElementSibling;
  function failed(error) {
    slot.dataset.failed = 'true';
    slot.hidden = true;
    fallback.hidden = false;
    console.error(error);
  }
  client.mount(slot, batches[id], seals[id], {
    computeLive: computeExampleLive,
    raster: asset => Object.hasOwn(rasters, asset) ? rasters[asset] : null,
    onError: failed,
  }).then(() => { if (!slot.dataset.failed) fallback.hidden = true; }, failed);
}
