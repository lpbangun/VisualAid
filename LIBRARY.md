# VisualAid Core v1

`@visualaid/core` is a zero-dependency, Node ESM package for lesson hosts. It takes bounded lesson data and returns a visual, a text alternative, a no-fit decision or an invalid-input decision. It does not write a lesson, own a learner record, schedule a lesson or assign a grade. The app decides whether to invoke or display it; recommendations are provisional.

## Build and inspect offline

```sh
./scripts/build-library
# Open .visualaid-build/host/site/index.html in Chromium as a local file.
# To add your own input, copy/edit tests/caller-sample.json, then:
./scripts/build-library tests/caller-sample.json
```

This creates a tarball named in `.visualaid-build/archive-name.txt` by local `npm pack --offline`, extracts it into a separate host, and imports the package by name. It does not install anything. The tarball contains the server API, ESM type declarations, stylesheet and optional browser runtime, not the demo media or the host. An authorized local Node host can extract the archive's `package/` contents into `node_modules/@visualaid/core`; no registry or credentials are required. Use Node 18+ and existing npm/tar to build. For the task-first v2 framework see [FRAMEWORK.md](FRAMEWORK.md). The inspection site stays separate from `preview/` and `lane-review/`; their original commands remain available in [README.md](README.md).

```sh
PLAYWRIGHT_MODULE=/absolute/path/to/existing/playwright/index.mjs ./verify-visualaid
```

This is the full gate: unit tests, the local npm archive, public evidence and support checks against that archive, and the separate packaged consumer (including the [AL-shaped host fixture](INTEGRATION.md)), plus legacy gallery and lane browser regressions. It requires matching already-present Chromium; it never installs a browser. Set `AXE_SCRIPT` to an existing `axe.min.js` to include the six automated accessibility spot checks. Output proof defaults to `.visualaid-build/proof/`. No server is needed.

## Host interface

```js
import { readFile } from 'node:fs/promises';
import { composeAid, renderAid, browserAssets } from '@visualaid/core';

const { input, layout } = JSON.parse(await readFile('lesson.json', 'utf8'));
const result = await composeAid(input, { layout });
if (result.artifact) {
  const { html, media } = renderAid(result, {
    instanceId: 'section-three-aid', assetDirectory: 'lesson-media',
  });
  // Host writes each media file by its returned name under lesson-media,
  // serves the package stylesheet, and inserts trusted html at a chosen slot.
  // If the host declines, there is nothing to mount or save.
} else {
  // Show or log result.receipt.reason as appropriate; leave the lesson intact.
}
```

- `validateIntent(value)` checks bounded data and returns a detached validated JSON snapshot or an issue. `composeAid` also checks this; no need to validate twice. Use parsed JSON at the wire boundary, not executable objects, proxies or plugins.
- `composeAid(value, { layout?, host? })` returns a serializable v1 result/receipt, including rendered fact references, chosen composition, source and media records where applicable, suggested timing/uncertainty, and a content-based attempt identity only for an actual practice task. `invalid` means malformed/unsupported wire data or layout. `no-fit` means valid input lacks an appropriate/eligible aid. Both return `artifact: null` and have no HTML or state keys. `text` includes a direct statement, fictional text equivalent, or an exact-value table. Hosts should not replace essential lessons or checkpoints with an optional aid.
- `renderAid` consumes the validated in-process result and emits a fragment, no page chrome, inline scripts or executable payloads. Recompose from the original wire input to replay; don't treat portable receipt JSON as preapproved render commands. Use a unique lower-case `instanceId` for each embed. `assetDirectory` is `.` or a relative path of safe segments; output filenames pin original raster hashes. Host controls CSP and whether provenance links can be opened; the library never fetches them. For untrusted authors, **do not treat a self-asserted source status or correct syntax as a source review**.
- Register the local package stylesheet and, for prediction, the classic browser runtime from `browserAssets.style` and `browserAssets.runtime` (file URLs; also exported as `@visualaid/core/style.css` and `@visualaid/core/runtime.js`). After insertion, use `VisualAidV1.mount(aidRoot, practiceStore?)`; it returns a cleanup function. Without JS, native disclosures, data and photos still render; prediction controls do not. Figures have a neutral default. Hosts can supply `--visualaid-surface`, `--visualaid-subtle`, `--visualaid-ink`, `--visualaid-muted`, `--visualaid-accent`, `--visualaid-on-accent`, `--visualaid-line`, `--visualaid-radius`, `--visualaid-font`, `--visualaid-title-font` and `--visualaid-label-font`. The figure maps these tokens to mark/guide/emphasis roles without changing geometry or labels. Photo overlay colors are held separately against the image pixels. Check contrast and reflow on the actual host surface.
- `practiceStore` is a synchronous host bridge (`load(key)`, `save(key, record)`). The runtime holds session-only state if not supplied, preserves the current response if I/O fails, and says whether it saved. The record is `{version:1, action:'draft'|'predicted'|'skipped', choice, reason}`. The state key hashes lesson/intent IDs, task/prompt, challenge and bound data; layout, optional support, evidence and representation choices don't rotate that key. Scope keys to the actual learner, release and lesson slot in the host. This is editable practice, not first-attempt assessment, scoring, progress or mastery. The demo uses localStorage only in its own fixture namespace. Never forward raw learner responses to image adapters.

## Wire model v1

IDs are lower-case, begin with a letter and allow digits and hyphens. Input uses plain text, not Markdown/markup, executable actions, styling or remote assets. All non-optional fields must be present; use `null` for no challenge or overlay. The [types](src/library/index.d.mts), [caller-sample.json](tests/caller-sample.json) and [representative cases](consumer/cases.mjs) describe exact shapes. In the inspection site every case exposes the actual intent/layout and generated artifact/receipt JSON.

| Input | Meaning |
|---|---|
| `lesson {id,title,objective,context}` | Host's lesson, explicit purpose and context; not an instruction to execute. |
| `task {kind,fact,skill,prompt,challenge}` | Caller classifies the relationship (no language model guesses it); `compare` needs categorical data, `trend` needs numerical positions, `inspect-photo` needs a real asset, `imagine` permits fictional illustration, `recall` uses a statement, `other` gives no-fit. When enabled a graph `challenge` names two distinct row IDs with `from`/`to`. |
| `facts` and `sources` | Facts are identified, typed and reference explicit source IDs. Host verifies attribution, truth, relevance, and permissions; `illustrative` discloses invented practice values, `unverified` blocks the primary fact or optional component. Keep sensitive metadata out of artifacts intended for the browser. |
| `evidence` | `{kind:'unknown'}`, `{kind:'observed',skill,exampleId,conditions:{help,outcome}}`, or the legacy host assertion `{kind:'demonstrated',skill,exampleId}`. See below. |
| `selfReport` (optional) | `{skill,experience}` with `reports-practice`, `reports-no-practice`, or `unsure`. Can coexist with any `evidence`, including `unknown`. It is never an observed attempt. |
| `preferences` and `constraints` | `needs` can include `prefer-text` (tables or text where appropriate) and `reduced-motion` (v1 has no motion). `allowVisuals` gates pictures and plots; `imageMode` defaults by explicit caller choice to `disabled`, `fixture-only` or `host-authorized`; `reveal` is `observe` or `prediction-or-skip`. |

Dataset values are single-measure bounded nonnegative integers, using the v1 unit vocabulary (documented by the type). Ordered numeric x values must increase strictly; a line preserves their actual intervals and does not assert anything between observations. Bars start at zero and use one scale. An accessible exact data table is always available. This does not check whether any measurement is true. A prediction asks the learner to interpret the displayed facts, not to forecast an unseen measurement. Before reveal there is no verdict, highlighting, canned solution or evaluated reason; task-authored prompts, captions, hints and notes must themselves be reviewed to avoid spoilers. This is not a secrecy boundary for assessment and anyone can compute the comparison from the visible data.

### Evidence, uncertainty, and support

See [caller-evidence.json](tests/caller-evidence.json) for a self-report alongside a correct prior attempt where the solution was shown. `skill` must match the current task (also in `selfReport`); `exampleId` must identify a different example, not the current intent. Report `help` as `none`, `hint`, `worked-example`, `full-solution-shown`, or `unknown`; if the solution was shown on that attempt, record `full-solution-shown` even if lesser help was also used. Report `outcome` as `correct`, `incorrect`, or `unknown`. These are host observations, not grades inferred by the library. Do not use `none` for missing assistance records, or infer an observation from a click, coverage, or a learner report.

The library preserves `evidence` and, when supplied, `selfReport` separately in the receipt, not in the aid HTML or its practice state. Keep learner-specific receipts host-side as appropriate; the offline consumer displays synthetic evidence only. A correct observation without help on another example can suggest starting with the task, but it does not establish mastery. Unknown, assisted, or inconclusive observations retain the default of offering an eligible hint before the task. Self-report does not change routing. Legacy `demonstrated` retains its task-first recommendation as a host assertion with unspecified conditions; do not use it to encode an assisted attempt. All hints remain closed and optional for everyone, and none of these inputs change the attempt key.

For every validated intent, `receipt.support.hints` lists each supplied hint in input order: `offered` (included, not necessarily opened), `withheld` with reason `unverified-source` and the blocking `sourceIds`, or `excluded` with reason `not-selected`, `direct-statement`, `layout-rejected`, or `no-aid`. An empty list means no hint was supplied. `not-selected` includes an additional eligible hint that did not fit the one-hint limit or one the caller omitted. `direct-statement` includes a fictional text fallback. If a hint has an unverified source it is marked withheld even when no aid can be composed. Missing/unknown reference IDs still make the intent invalid; an explicit layout with an unverified component still makes the layout invalid. The diagnostic contains IDs only, not withheld text or citations; `receipt.refs` remains the source list for included facts. `timing.scaffold: 'none'` says no hint was included, not that no support gap exists. Use the receipt to decide whether to review the source or continue without a hint.

### Declarative compositions

Omit `layout` to use the recommended order. The timing fields remain suggestions; the returned rows show the actual placement when the host provides a layout. Supply `{version:1,rows:[[{type:'bars',fact:'data'},{type:'note',fact:'context'}],[{type:'prediction',fact:'data'},{type:'hint',fact:'method'}]]}` to change composition without executable markup. The public `componentCatalog` describes the closed component set; rows have one or two columns with narrow reflow. References can bind only validated compatible facts; exactly one primary component and the required prediction (if applicable) must remain, data precedes prediction, and at most one hint/note can be added. The host can move or omit optional scaffolds without changing saved practice identity. No live agent authorship or A2UI/MCP runtime is shipped or claimed. The legacy lane includes only a static A2UI mapping.

### Media trust boundary

- **Real images:** `host.sources` maps local IDs to an admitted manifest candidate and original bytes (`Uint8Array`). Use the checked provenance shape in `fixtures/earthrise.json` as a caller example. Admission checks credited identity, a pinned SHA-256/MIME/raster envelope/dimensions, HTTPS references and a supported, checked display-rights basis. It does not look up rights, identify objects, grant an AI-use permission, or do a full image decode/content audit. Do not feed arbitrary URLs to a media server. Host separately verifies identity, rights (including territory, redistribution and annotation), and any model-processing policy. Absent/mismatched data is withheld. No photo is sent to any adapter. For point annotations, bind to exact digest/dimensions and supply coordinates normalized 0–1 from the top-left of the **as-displayed** complete frame; review actual browser orientation, positions, and readability. The original bytes aren't redrawn or modified; the SVG overlay is a separate trusted rendering, with numbered marks and text equivalents. No automatic detection, segmentation, rectangles, labels-as-image or cropping in v1.
- **Fictional image generation:** `prepareImageRequest(intent)` provides the eligible, scoped request for host review. It forwards only `sceneId`, fictional purpose, `prompt` (the allowed brief) and `aspectRatio`, not lesson evidence or learner state. To run, host must explicitly provide `image.route`, verified matching capability/adapter ID, exact authorization `{route,adapterId,sceneId}` and `adapter.request(request)`. Shape is in [types](src/library/index.d.mts). There is no discovery, network client, provider fallback, or retry. The host owns approval, rate/spend quotas, timeout, provider credentials, privacy and rights and can simply supply no adapter. Generated responses return local PNG/JPEG bytes, `{requestId,model}`, and optional `usage.imageCount`; usage is adapter-reported. A provider reply is ingested and held until a separate trusted `reviewGenerated` returns that exact SHA-256 and reviewed descriptive alt. The host must independently assess what the image actually depicts and permission for display; aspect ratio is a request, not a certified output. Failure/disabled/unavailable/unverified/no grant return cited fictional text, not a substitute for documentary evidence. The shipped fixture calls the same gate and ingress with pre-made art and is clearly labeled simulation, never a live provider result. Provider-shaped unit spies also return pre-made art.

## Evolution and integration

Version the package (SemVer) separately from the exact wire schemas (`intent.version`, optional `layout.version`, receipt/artifact and browser API v1). Package 1.1 adds the `observed` evidence variant, optional `selfReport`, and `receipt.support` to wire v1. It still accepts 1.0 inputs and layouts unchanged, with the same default placements and practice-state identity. A 1.0 validator will reject the new input forms; use them only with 1.1 or newer. When sending to a 1.0-only host, omit `selfReport` and use `unknown` rather than translating a contextual observation into `demonstrated`; preserve the original observation in host storage. Readers of portable receipts must tolerate additive fields/variants or pin the package version. A missing `support` field on a 1.0 receipt is not proof of no withheld support. v1 rejects unsupported schemas/components, never defaults unknown facts or interprets arbitrary markup. Trusted extensions land in code: define eligibility and fact/evidence binding, validate new fields, provide deterministic renderer and text/table equivalents, and include positive, negative, timing and keyboard/visual checks. Breaking encodings, shapes, disclosure or state semantics require a new version, explicit host opt-in and migration/identity tests; v1 objects are not silently upgraded. Same-version portable results are inspection records, not trust signals.

See [INTEGRATION.md](INTEGRATION.md) for the read-only Absolute Learning mapping, host boundary and outstanding checks. No real app changes or publication are part of this package.
