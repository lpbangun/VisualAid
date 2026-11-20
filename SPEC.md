# VisualAid v1 file and adapter contract

A spec is one JSON object with `version: 1`, a lowercase `id` (starts with a letter, then letters/digits/hyphens, max 64), plain-text `title` (max 80 characters), and one `objective`. Unknown fields are invalid. Text fields are trimmed and nonempty; angle brackets and control characters are rejected, and text is escaped again in HTML. The source manifest and image host are separate trusted inputs, never spec fields.

| Objective | Additional fields | Route |
| --- | --- | --- |
| `compare-legibility` | `caption` (plain text, max 64). The view supplies both treatments on one exact frame. | typed |
| `trace-crossing` | `before`: `{striped:"outside",plain:"outside"}`; `after`: `{striped:"inside",plain:"outside"}`. v1 is this stripe game's rule and states, not a general simulator. | typed |
| `adjust-volume` | `mixtureUnit:"L"`, `coverUnit:"cm"`, `greens` and `browns`: integer counts 0–6 (1 L each), `coverDepth`: integer 1–10 (displayed separately, illustrative only). | typed |
| `compare-counts` | `unit:"books"`, `rows`: array of 2–6 `{label,value}` pairs; unique plain labels (max 25), integer counts 0–100. | typed |
| `inspect-real-photo` | `assetId` (ID, not a URL or path). The view supports `earthrise`; other IDs get an explicit unsupported-asset result. | sourced |
| `imagine-fictional-scene` | `sceneId` (ID), `purpose:"fictional-illustration"`. `hill-observatory` is the only registered scene. Other IDs cannot dispatch. | generated |
| `state-a-rule` | `rule` (plain text, max 260). | text |

## Receipts

- `validation`: `invalid`, `unsupported`, or `valid`. Valid means the recognized component's rules were met, not that a free-text assertion, image, or teaching claim is true.
- `route` and `reason`: why the objective picked a component. They do not guarantee media availability. `presentation: "text-better"` means prose was chosen on purpose, not that any route failed.
- `media` (only where applicable): route-specific outcome and issue or provenance; for admitted/ingested media, SHA-256, width, height, MIME and byte length. For scenes, `called` distinguishes no-call exits from adapter invocation. `called: true` alone is not success or proof of a live provider call.
- `review`: `not-applicable` (no visual to review), `unreviewed`, or `approved`. The default demo never self-approves. An independent host can pass `humanReview: {status:"approved", key: receipt.reviewKey, reviewer: "..."}` to approve the exact versioned spec and media receipt (including the byte digest when present). `reviewKey` is a content identifier, not a signature; the host must authenticate the reviewer. Simulations stay unreviewed. A change to the trusted views that can affect review requires a renderer revision bump in `reviewKey`.
- Chart receipts include units and rows; compost receipts include initial values, not changes made later in the browser. Live measures are held in local browser storage as `{version:1, greens, browns}`.

## Source manifest

See [`fixtures/earthrise.json`](fixtures/earthrise.json) for the field names. Supply a checked identity and creator, source and byte URLs, evidence for identity and display rights, attribution, MIME and SHA-256. Display basis is `PD-USGov-NASA`, `CC-BY-4.0`, or `CC0-1.0`, with evidence URL, evidence text and checked date. `aiUse` must be `not-assessed`. The host is responsible for validating the source, applicability and attribution for each asset. Ingest does not dereference URLs or infer rights from an extension, a domain, or matching bytes alone.

## Image adapter

`prepareScene(spec)` produces a code-owned `{ sceneId, purpose, aspectRatio, prompt }` only for an eligible registered scene. `generateScene` calls at most one provided `adapter.request(request)` under all of these conditions:

1. Route explicitly `simulated` or `provider` and matches `adapter.route`.
2. Host supplies a matching `capability: {status:"verified", adapterId}` and an adapter with a callable request method.
3. Host supplies explicit `authorization: {route, adapterId, sceneId}` for that route, connection and scene.

The adapter returns `{bytes, mime, provenance:{requestId, model}, usage?}`. `bytes` is a `Uint8Array` (a `Buffer` works), `mime` is `image/png` or `image/jpeg`; the shared raster ingest bounds file size to 8 MiB and dimensions to 4096 per side. Provenance strings are plain and should be non-sensitive; `usage`, if reported, is `{imageCount: <positive safe integer>}`. No usage is recorded as `null`, not zero. PNG/JPEG envelope checks do not certify decode, rights, what the image depicts, or whether the provider followed the prompt. The host must review real output before use and never use generated scenes for documentary/high-stakes claims or critical labels. The offline simulation uses pre-made artwork and reports a synthetic image count. No provider or browser network request is needed by the prototype.
