# VisualAid component and style explorer

Private package `@visualaid/core` 1.4.0. The explorer is an additive layer on the [Explainer v2 public contract](FRAMEWORK.md); it does not replace the host or the earlier renderers. The standalone preview is for humans. Do not hand its HTML, rendered pages, screenshots, or source-pixel bytes to a model.

## Open or build locally

Open `index.html` for the library and `notebook.html` for passage and replay. Each embeds everything needed to render and interact via `file:`; keep both together for cross-links. The library opens on a primitive. Follow **Drill into** to a composition and then a teaching pattern. On *Trace a handoff*, *Compare counts* or *Read sampled change*, select **Field Notes** or **Technical Plate** to change typography, rules, linework, caption layout and palette without changing the facts. Expand the declarations to select or copy them. The manifest is also JSON (`@visualaid/core/explorer/manifest.json`). Image markers are documented as declarations: this preview does not include a rights-reviewed source photograph. The separately labeled simulation is not a photo or a new image generation.

Build from the source checkout with Node 18+ (no dependencies to install):

```sh
node examples/explorer/build.mjs fixtures .visualaid-build/my-explorer
```

Or from the existing private tarball in a new directory (no npm or network needed):

```sh
mkdir -p local/node_modules/@visualaid/core
TARBALL=/absolute/path/to/visualaid-core-1.4.0.tgz
tar -xzf "$TARBALL" --strip-components=1 -C local/node_modules/@visualaid/core
node local/node_modules/@visualaid/core/examples/explorer/build.mjs fixtures local/preview
```

The notebook ships five fictional, locally admitted demonstration replays (not external writer runs or independent lesson approvals). In Moonpost, open the aid, change focus, optionally open the hint and type a draft. Save, reload the same tab, change the simulated profile and **Reopen saved chapter**. The former style and draft reopen even if the new profile suggests another style. Use **Switch to Technical Plate** to change the view explicitly; save again to persist that choice. A chapter stores the exact approved revision, state key, focus, draft and opened-help history in tab session storage. No grading or model input. The comparable profile removes a host shortcut, not access to the aid’s native optional help. For a no-fit example choose *Can we estimate the wait at Moonpost?*. No waiting time or diagram is invented.

## Calling the library

```js
import { defaultStyle, getStyle, manifest, themes } from '@visualaid/core/explorer';
import { createExplainerHost } from '@visualaid/core/explainer/v2';

const style = defaultStyle; // or 'technical-plate'
const host = createExplainerHost(brief, { themes });
const candidate = host.compile({ ...writerDraft, theme: style });
// In a host, use an exact review before releasing. This is an author preview only:
const projection = host.render(candidate);
const guide = getStyle(style);
```

Load `@visualaid/core/explainer/v2/style.css` then `@visualaid/core/explorer/style.css`. Load the v2 browser runtime before `@visualaid/core/explorer/browser.js`. Mount the trusted projection with `VisualAidExplorer.mount(target, projection, { style })`. Pass the same style used to compile the draft; it selects styling, not facts. The wrapper forwards the v2 options/handle, including `state`, `onEvent`, `snapshot()` and `destroy()`. Never mount arbitrary writer JSON as a projection. Keep source rights, timing, opt-in, draft retention, release, and learner evidence in the host. Manifest and replay wire are versioned separately from the v2 draft. New styles require coordinated theme, scoped CSS, image direction, and a new or bumped style revision; a changed replay or style revision needs new review. Unknown styles and wire versions are rejected, not silently reinterpreted.

## Replay lane — genuine external authors and separate review

The importer does not generate content or invent an author history. The writer lane captures the exact permitted prompt and final declaration plus its own external receipt. A trusted host checks authenticity, passage, rights, display, and task/pixel fit; then assembles the reviewed bundle. A receipt digest is a reference, **not** proof the library inspected a session or called a model. Keep the original receipt in its admitted evidence lane. The bundle is human-only: include no learner records/observations, secrets, restricted passages or uncleared free text. Host responsibility includes clearing the free-form prompt, title, task, rationale and review fields, not just setting flags on claims.

Save a `Replay` object (see `src/explorer/replay.d.mts` in the tarball):

```js
const replay = {
  id: 'new-writer-case',
  origin: { kind: 'external-writer', evidenceId: actualReceiptId, sha256: actualReceiptFileSha256 },
  passage: clearedPassage,
  writerPrompt: exactClearedWriterPrompt,
  style: 'field-notes',
  brief: admittedV2Brief, // no observation or selfReport; policy.observationConsent: false
  draft: actualWriterDeclaration // visual mode must select theme: 'field-notes' here
};
```

1. Run `node examples/explorer/build.mjs inspect REPLAY.json` (or use the script inside the extracted package). This compiles the exact output, gives `replaySha256`, `revision`, `outcome`, and does **not** approve it. To review a visual before admission, use the public v2 author/human preview with `themes`. Reviewed imports still require separate review; the A2UI demo below has a separate, single-input exploratory preview path.
2. A separately trusted host reviewer records `review = { replaySha256, revision, reviewer, display: 'cleared', writerPrompt: 'cleared', sourceFit: 'checked', pixels: 'checked', instruction: 'checked' }`. Use `pixels: 'not-applicable'` for words or explicit no-fit; `revision` is `null` for no-fit only. A compile error/withheld visual does **not** count as a valid no-fit replay. Exact review is required for edits including passage, prompt or rationale. A digest is not a signature or evidence of review authority; admit signed/verified receipts upstream where needed.
3. Save `{ version: 1, replay, review }` to `REVIEWED-BUNDLE.json` and run `node examples/explorer/build.mjs import NEW_OUTPUT REVIEWED-BUNDLE.json [...]`. Open `notebook.html`; the imports are placed first. The build recompiles, approves and reopens the exact archive on a fresh host before publishing the trusted projection to this local file. It shows the actual declaration and bound renderer spec (without raster bytes in the inspector). Existing output files are never overwritten. Use a fresh directory and keep the original bundle/evidence unmodified.

For a rights-cleared local photo, an optional `photos` array holds `{id, manifest, rights, base64}` with a pinned v2 source manifest and original bytes. v2 independently gates display/adaptation/model-ingestion and verifies raster basis; no photo bytes are sent to a writer by this tool. Automated explorer proofs use no photographs. If trusted code needs extensions or previously admitted illustration handles, `inspectReplay` and `importReplay` accept host `extensions` and `assets` options; the data-only CLI does not load executable plugins, fetch assets or acquire images. CLI imports of novel externally authored bundles are for the separate writer lane; none are shipped as genuine replays in the fixture ZIP.

## Optional named-style illustration adapter

Use `styledIllustrationRequest({ id, subject, style })` to get the exact request and scene ID for host authorization. The subject must be a cleared fictional illustration brief, not a passage, photo, learner context or claims to certify. Call `acquireStyledIllustration(input, authorizedHost, inspect)` only with an explicitly enabled adapter. The route is not discovered automatically. The adapter receives the styled prompt and request metadata only. A trusted human inspection callback checks returned bytes against subject and requested style, supplies exact raster digest and descriptive alt, and marks `basis: 'host-visual-review', subjectFit: 'checked', styleFit: 'checked'`. Provider approval cannot use the `fixture-identity-only` path. This checks binding and review fields; it does not automatically judge visual fit or accessibility quality. The rendered view labels origin and keeps instructional labels/values/description in trusted components. Without capability, authorization, admitted bytes, or review, use an appropriate vetted diagram or text; no retry or paid fallback. The built-in simulation uses an existing fixed local PNG, not a model or verified response to the requested style.

## Offline A2UI comparison notebook

The optional `a2ui` build embeds the official `@a2ui/lit` and `@a2ui/web_core` **0.16.0** packages and runs A2UI protocol **1.0**. This is separate from the original direct-only `fixtures` and reviewed `import` builds and from the historical v0.8 mapping. Use Coder’s existing, read-only install and the exact `bus-upper.json` from the run 454 human review packet; the command checks both the lockfile and replay file hashes. It also needs an already available esbuild (tested with 0.28.1). Do not install or fetch anything to run this demo.

```sh
# Set these to the admitted local files (no network, no server).
export A2UI_CLIENT_DIR=/path/to/a2ui-client-0.16.0
export A2UI_EXPLORATORY_REPLAY=/path/to/human-review-packet/bus-upper.json
export A2UI_ESBUILD_MODULE=/path/to/existing/esbuild/lib/main.js
node examples/explorer/build.mjs a2ui .visualaid-build/my-a2ui-notebook \
  "$A2UI_CLIENT_DIR" "$A2UI_EXPLORATORY_REPLAY"
```

Open `notebook.html` locally in Chromium. Moonpost shows optional help, a keyboard focus selector, and an ungraded draft. Save a draft, reload, select the comparable profile, then reopen: the saved presentation wins over the profile suggestion. **Switch to Technical Plate** opts in to the suggested view; save again to persist that choice. Choose **Direct VisualAid** in **Renderer** to compare without losing the open chapter’s draft. The renderer selector does not persist; the saved chapter stores the named presentation, not the renderer implementation.

For the external replay choose the Cedar/Pine route comparison (or open `notebook.html?case=bus-upper`). This uses the exact exploratory declaration as an **unapproved, human-only author preview**. It is not a reviewed import, a designated-route writer result, or a saveable chapter. Open the visual and its **Read the exact values** disclosure. Switch **Renderer** between official and direct to see the same Field Notes chart, source-bound values and text equivalent. Open **A2UI client & messages** to see registrations, the `createSurface` / `updateComponents` / `deleteSurface` batch history for the last surface, and the actual local `action` envelope. The A2UI **Return to passage** button returns keyboard focus to the passage heading. The build manifest records package versions, lockfile and bundle hashes; keep it and the notices with both HTML files.

A2UI’s `MessageProcessor` and Lit surface own the layout and instantiate the registered `VisualAid` wrapper, plus the official `Column`, `Button` and `Text` components. The wrapper verifies the revision and delegates rendering of the trusted host projection to VisualAid, including labels, keyboard focus selector, accessible equivalents and optional support. The wire receives the revision reference, not the passage, declaration, chart data, media bytes, reflection or saved state. The notebook creates its own allowlisted messages, receives the button action locally and makes no agent/provider calls. This is not a generic A2UI importer, native A2UI chart rendering, a transport or product integration, or broad assistive-technology/learning validation.

Run `./verify-visualaid` with an existing `PLAYWRIGHT_MODULE` and matching Chromium. With all three A2UI variables set, it checks both the direct-only notebook and the official-client build from the extracted VisualAid package. To run just the A2UI journey: `node scripts/a2ui-notebook-proof.mjs /path/to/preview /path/to/proof "$A2UI_EXPLORATORY_REPLAY"`. Evidence is aggregate-only except for local human-only screenshot files; do not send previews, screenshots or DOM/AX snapshots to a model.
