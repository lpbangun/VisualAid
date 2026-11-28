# VisualAid

An offline, files-first teaching lab. An agent supplies **data**, not executable markup. VisualAid picks a route from the teaching objective and runs a small trusted component. The default core has no model, provider, credentials, network, package install, or server requirement.

## Reusable library and host fixtures

[Component and style explorer + replay notebook](EXPLORER.md): browse visual primitives, compositions and teaching patterns, switch named presentations on the same facts, and replay a separately reviewed writer declaration beside its passage. Build the standalone HTML with `node examples/explorer/build.mjs fixtures .visualaid-build/my-explorer`.

[`@visualaid/core/explainer/v2`](FRAMEWORK.md) is the task-first authoring framework: discover the proposal schema, compose spatial/process scenes, charts, photos and words, preview and revise, and save and reopen approved artifacts. Open **`.visualaid-build/host/site/framework/index.html`** for the packaged consumer and fresh-wire preview.

[`@visualaid/core/explainer`](EXPLAINER.md) remains the composable parameterized interaction API. The package build (`./scripts/build-library`) produces **`.visualaid-build/host/site/explainers/index.html`**: open it in Chromium to try a compost cross-section, photosynthesis tracing, a predict/change/explain mirror graph, and a host extension on print prices. The separate host controls insertion, styling and persistence.

The [`@visualaid/core` v1](LIBRARY.md) entry point for verified-data charts, source-qualified photo overlays, and the optional host image adapter is still supported. Open **`.visualaid-build/host/site/index.html`** for those examples. No provider, installation, or server is needed. See the [read-only Absolute Learning mapping](INTEGRATION.md).

## Run verification and the legacy gallery

With Node 18+, npm, a POSIX shell, and existing Playwright and Chromium, from this directory:

```sh
./verify-visualaid
```

This runs the Node tests, builds the consumers and both legacy demos, and runs their offline browser checks, including the packaged component explorer and replay notebook. Optionally set `AXE_SCRIPT` to an already installed `axe.min.js` to run the recorded accessibility checks. Set `PLAYWRIGHT_MODULE` to an existing Playwright `index.mjs` as needed. `preview/index.html` is the original gallery; open it in Chromium, including offline. Keep the HTML, CSS, script, images and JSON receipts together. The gallery includes four typed visuals, one annotated photograph, one simulated scene, one text-only control, and four image-policy pages. Each lesson links to its receipt; the gallery links to the wrong-objective receipt. To rebuild only the gallery: `node src/cli.mjs preview [OUT_DIR]`.

```sh
node src/cli.mjs validate examples/compost.json
node src/cli.mjs route examples/photo.json
node src/cli.mjs admit fixtures/earthrise.json fixtures/earthrise.jpg
node src/cli.mjs render examples/compost.json preview/single
node src/cli.mjs render examples/scene.json preview/disabled
node src/cli.mjs render examples/scene.json preview/simulated --simulate
node src/cli.mjs validate examples/bad/wrong-relationship.json   # exit 2
```

`validate` checks the format and the component's enforceable rules; `route` adds objective-based choice and reason. `admit` works directly on a host-checked manifest and a local file. `render` writes lesson HTML, a JSON receipt, trusted browser assets and any accepted raster bytes. Exit 2 means invalid/unsupported spec or rejected admission; file/operational failures exit 1. A valid spec may produce a useful no-image page (exit 0); check `media.status`. Use a dedicated output directory. The CLI has no switch for any live provider.

## Passing-lane scaffold review (standalone)

`./verify-visualaid` also generates **`lane-review/index.html`**, separate from the original gallery. Open it as a local file in Chromium. The same simulated offline composer uses typed host inputs to build both evidence paths, a changed-facts case, a words-only control, and a no-fit receipt. No model interprets the inputs, and no host is connected.

- **Unknown evidence:** open a different worked example, ask for a hint, or go straight to the task. **Prior demonstration:** start with a fresh pitch; the same support is optional.
- Predict and enter a reason before revealing, or choose **Skip to explanation** (not a submitted prediction). **Pitch positions in words** exposes the same grid and marker centres without the verdict. Feedback checks the choice only.
- Swap the panels, reload, and return to the same case to check the saved draft. Then open **Changed facts** to see a fresh attempt despite the same scenario ID. Storage is browser-local; keep using the same file URL and browser profile. Other browsers/settings may deny or isolate `file://` storage; current-page work still works if storage is denied.
- **Inspect this composition** links to the exact input, artifact, receipt and, where applicable, the checked A2UI mapping. A real A2UI render was **not run**.

Compose a different host input into a dedicated output directory, or replay the official local review:

```sh
node src/lane-cli.mjs compose examples/lane/unknown.json lane-review/single-unknown
node src/lane-cli.mjs compose examples/lane/demonstrated.json lane-review/single-demonstrated
node src/lane-cli.mjs compose examples/lane/unsupported.json lane-review/rejected  # exit 2
./verify-visualaid
PLAYWRIGHT_MODULE=/absolute/path/to/existing/playwright/index.mjs \
  node scripts/lane-browser-proof.mjs .card/lane-recheck
```

See [the passing-lane contract and framework comparison](LANE.md) and [builder proof](.card/lane-proof/). The prototype does not establish learner gains, mastery, production accessibility, real author quality, framework superiority or host compatibility.

## Legacy studio API

Start with [the examples](examples/) and change fields for the objective, rather than asking a model to choose drawing primitives. See the [v1 contract](SPEC.md) for exact fields. Pick `state-a-rule` when a visual adds no relationship, not as a catch-all for malformed data. A real-photo task with missing rights or bytes stays a real-photo task and explains what is missing. It is not rerouted to generation. A scene task with a disabled, unavailable, unverified or unauthorized image connection gets a text alternative, not a different image provider.

The modules are independently usable:

- **Typed authoring and rendering:** `validateSpec(spec)` from [`src/spec.mjs`](src/spec.mjs), then `await render(spec, options)` from [`src/render.mjs`](src/render.mjs). It returns `{receipt, html?, mediaFile?}` without writing any files. For a standalone page save `html` as `<id>.html`, serialize the receipt as `<id>.json`, copy [`browser/studio.css`](browser/studio.css) and, for compost, [`browser/compost.js`](browser/compost.js), and write any `mediaFile.bytes` as `mediaFile.name`. The compost exercise stores measures in that browser only, keyed by version and lesson id. If storage is blocked, updates still work for the current page. Do not treat browser storage as a student record.
- **Sourced asset admission:** `admitSource(manifest, bytes)` from [`src/media.mjs`](src/media.mjs) checks the shape, asserted identity/rights evidence, type, dimensions and hash of local bytes. Use it without the renderer for your own NASA public-domain, CC BY 4.0 or CC0 manifest **after a person checks the applicable rights and identity**. It does not authenticate an attestation, give legal advice or grant AI-use rights. The photo renderer only has annotations for the pinned Earthrise fixture; its SHA-256, provenance and U.S. public-domain basis are in [`fixtures/earthrise.json`](fixtures/earthrise.json). It copies the downloaded JPEG byte-for-byte and draws labels on a separate SVG layer. There is no runtime URL fetching.
- **Scene request and ingest:** [`src/generate.mjs`](src/generate.mjs) exports `prepareScene(spec)`, `ingestScene(reply)` and gated `await generateScene(spec, imageHost)`. A host plugs in its supported adapter and manages the connection, capability and consent outside the lesson spec. Pass `imageHost` to `render` to use the same dispatch. Prefer the gated path for requests; standalone ingest cannot call a provider. No service is discovered, retried or used as a fallback.

Example host wiring (contract example; no live integration tested or bundled):

```js
const adapter = {
  id: 'my-image-adapter',
  route: 'provider',
  async request(sceneRequest) {
    // Host implements this with its own explicitly authorized connection.
    // Normalize the response to bytes, not a download URL or executable markup.
    return hostImageRequest(sceneRequest); // { bytes, mime, provenance, usage? }
  },
};
const imageHost = {
  route: 'provider',
  capability: { status: hostCapabilityStatus, adapterId: adapter.id },
  authorization: hostGrantedSceneAuthorization, // or omit to deny
  adapter,
};
const artifact = await render(spec, { imageHost });
```

A host must establish capability for **that** adapter, and independently bind explicit authorization to its route, adapter id and scene id. Provider presence or a subscription is not authorization or proof of entitlement. Set the route to `disabled` or omit the host entirely by default. Translate results to files and JSON or wrap these functions as tools in a thin MCP host: accept specs or registered IDs, decide host policy out of band, and return artifact handles plus receipts. Do not expose host capabilities, trusted attestations, arbitrary file paths or adapter config as agent-controlled fields. No MCP server is needed or installed here.

Only a registered fictional observatory prompt is allowed in v1; the ordinary prose path and generated output are not documentary evidence. Code owns exact labels, counts, units and positioning. The `--simulate` flag authorizes the local fixture adapter: it hands back a PNG of pre-made, hand-authored artwork ([authoring source](fixtures/observatory-art.svg)) through the **same** ingest as an image connection. The banner and receipt both say simulation; its image count is fixture data, not billing or quota evidence. Nothing contacts an image provider.

## Tested vs. pending

- Builder checks: Node tests and the gallery in local Chromium using `file://` with an offline browser context. The browser check reads back the saved compost measures after a keyboard change and reload, checks the narrow layout, and compares displayed media and chart data to receipts. See [builder proof](.card/proof/), or rerun using an already available Playwright and Chromium:

  ```sh
  ./verify-visualaid
  PLAYWRIGHT_MODULE=/absolute/path/to/playwright/index.mjs \
    node scripts/browser-proof.mjs .card/recheck
  ```

- Still pending: independent exact-artifact acceptance and learner-task review, broader accessibility/browser testing, more objectives and fixtures, and any actual provider integration under separate approval. No learner gains, independent content approval, cross-model reliability or provider entitlement have been established. Media envelope checks are bounded type/dimension checks, not full raster decoding or semantic review. The current gallery is deliberately hand-authored, not evidence of authoring-model performance.

For independent review, try the tasks before checking the text alternatives and receipts: compare legibility on the same scene; trace the unchanged token; predict the new volume and cover depth; compare shelf counts; locate Earth and the horizon; describe the depth cue in the fictional illustration; and decide whether the prose-only rule needs a visual. Record usefulness separately from rendering correctness. Check the invalid examples and blocked image routes rather than counting missing media as successful generation.
