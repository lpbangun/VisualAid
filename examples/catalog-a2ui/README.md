# Offline VisualAid A2UI notebook

Run from the checkout with the existing official 0.16.0 client install and esbuild:

```sh
node examples/catalog-a2ui/build.mjs
```

Open `output/index.html` in Chromium as a local file. It needs no server, installation, or network access. Set `A2UI_CLIENT_DIR` and `A2UI_ESBUILD_MODULE` to override the default local paths; the build uses the admitted client lockfile. Keep `manifest.json` and `notices.txt` with the generated notebook. Rebuild to include newly registered kinds. The first three slots serve the workshop reading; the field notes compile one introductory or advanced example for every built kind and show its writer prompt. Use **Slot messages** to inspect a slot and close or reopen it. Use the arrow keys, Home, or End to move between alternatives, and Tab to enter the visual.

## Host integration

- Compile writer proposals using `src/catalog/index.mjs`. On the trusted side, call `createSlot(id, resultOrResults, { advertisedCatalogs, first })` from `src/catalog/a2ui/index.mjs`. Use an author-side slot ID, full advertised catalog IDs, and optionally the preferred **kind ID** as `first`. A words-only result is not a `Va` component; display its bound text with the existing registry renderer. For alternate views the host is responsible for authoring them for the same question; the helper checks that the results cite the same source references.
- Send the returned `messages` to create the slot and `deletion` only on close. Keep `seal` separate in trusted host state. It checks the exact payload and its revision; it is not a signature or a substitute for authenticating the host. Do not derive approval from incoming A2UI. The renderer has no model-message ingress or outbound learner transport.
- The official client wrapper is `src/catalog/a2ui/client.mjs`. Bundle it with the catalog descriptors, family records, and trusted `render`/`mount` functions as shown in `build.mjs`. Include catalog tokens and frame CSS, kind styles and `src/catalog/a2ui/client.css`. `client.mount(target, { messages, deletion }, seal, options)` verifies the host batch (using Web Crypto in a secure context, including Chromium `file:`), processes it locally, and returns a handle with `destroy()`. Pass `options.raster(id)` to resolve a matching admitted local PNG/JPEG as a data URL. It must use the host's admitted asset store; the wire itself contains no pixel bytes.
- The notebook routes source and evaluated image kinds through `media` and the WebGL kinds through `spatial`. The example pixels and evaluator verdicts are offline fixtures, not live search or generation. `core` covers the other kinds. Other capabilities still need to pass host compilation. A tab can reference another advertised catalog using protocol 1.0's `@catalogId`.
- Pass a trusted `options.computeLive` callback for live learner input; without it the client leaves that kind static. Bundle the trusted `schema` and `compile` exports for expression-based children to replay slider settings locally.

Chromium verification (with installed Playwright and Chromium):

```sh
PLAYWRIGHT_MODULE="$HOME/projects/Absolute Learning/node_modules/playwright/index.mjs" \
  node --test tests/catalog/a2ui/browser.test.mjs tests/catalog/integration.test.mjs
```
