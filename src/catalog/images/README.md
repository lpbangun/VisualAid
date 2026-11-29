# Catalog image lane

This is the Node 18+ host-side acquisition seam. It is independent of the kind registry and does not change the legacy v1/v2 media gate. Import `index.mjs` from the source checkout. The browser-only `mountAnnotationHotspots` is also available directly from `hotspots.mjs`.

## Capability contracts

The host supplies the following async functions. `contracts.mjs` gives the exact JSDoc types and exports validators for each request and response. Records are closed; validators throw on malformed data. Bytes are `Uint8Array` (including `Buffer`), never URLs, markup or base64 supplied by a writer.

| Capability (host property) | Request | Response |
|---|---|---|
| `image.search` (`search`) | `{query}` | `null`, or `{bytes, mime, sha256, size, attribution}`. The adapter finds and **fetches** one photo before returning. `size` reports dimensions as displayed (after JPEG EXIF orientation); `attribution` is `{title, creator, licence, sourceUrl, bytesUrl, licenceUrl, licenceEvidence, checkedOn}`. URLs are HTTPS, date is `YYYY-MM-DD`, hash is lowercase SHA-256 hex. |
| `image.generate` (`generate`) | `{prompt, size, styleName}` | `{bytes, mime}`. Target is a static 1024 × 1024 PNG, `size: {width:1024,height:1024,aspect:[1,1]}`. |
| `image.evaluate` (`evaluate`) | `{bytes, mime, lane, subject, style, locate}`. `lane` is `generated` or `sourced`, `style` is `null` for sourced, `locate` lists the annotated part IDs. | JSON **text** encoding `{subject, suitable, parts}` for sourced or `{subject, suitable, parts, noText, style}` for generated. No fences, unknown/duplicate keys or coercions. |

- `size` is `{width, height, aspect:[horizontal, vertical]}`, with positive integers and exact aspect. `subject` is `{description, parts:[{id, name}, ...]}` and `style` is `{name, description}`. The host clears those fields and the query for model use; none can contain learner data. A validator cannot determine whether arbitrary prose came from a learner. Never pass a writer proposal, full brief or learner record to an adapter.
- Each judge check is `{pass: boolean, reason: string}` with a single plain-text line (≤240 characters). `parts` has exactly one `{id, visible, location}` per named part, with no duplicate or unknown IDs. `location` is `null`, `{type:'point', at:[x,y]}` or `{type:'box', x,y,width,height}` in fractions from the top left. Return `null` for absent, unlocatable or non-requested parts. Visibility and location are separate: all named parts must be visible; at least half of the requested marks must have usable geometry. A point alone does not justify inventing the outline of a region or hotspot.
- The evaluator makes no vision call if deterministic checks fail; otherwise it makes exactly one per candidate. The verdict records the byte hash and per-check status (`pass`, `fail`, `skipped`, `not-applicable`) and reason. No hash is present (`null`) if a malformed/failed response did not contain bounded bytes. The verdict is a **host-only** audit record, not a learner caption, source claim or safe model prompt. Retry prompts use the library's remediation text for the failed checks, not arbitrary text returned by the judge.

## Acquire and store

```js
import { acquireGeneratedImage, acquireSourcedPhoto } from './index.mjs';

// All inputs and functions below come from the trusted host.
const subject = {description:'An observatory with a rotating dome.', parts:[{id:'dome', name:'Rotating dome'}]};
const style = {name:'Pencil study', description:'Clear outlines on a plain background.'};
const annotations = [{type:'pin', entity:'dome'}];
const generated = await acquireGeneratedImage({subject, style, annotations, bindEntity},
  {generate, evaluate, recordVerdict, storeImage});
const sourced = await acquireSourcedPhoto({subject, query:'observatory dome', annotations, bindEntity},
  {search, evaluate, recordVerdict, storeImage});
```

`bindEntity(id)` synchronously returns `{id,label,description}` after checking the host’s evidence bindings. Neither these display labels nor the descriptions are added to a provider call. Use the kind's existing text alternative (bound to the same sources) with either result and on fallback; it describes the whole visual. The returned `key` and `dropped` lists supplement that alternative. A missing model location never fabricates a mark.

`recordVerdict(verdict)` must persist each attempt, including repeated hashes, before resolving. `storeImage({bytes,mime,width,height,sha256,lane,label,attribution?})` must store those exact bytes under a local asset ID and return that ID. There is no built-in filesystem, fetch, service discovery, or paid fallback. On `status:'show'` the `asset` metadata has the local `id` but no bytes; never use `attribution.bytesUrl` as a learner image URL. For the sourced lane, show the lane label, creator, licence and original source link. Ensure the host has rights for display, annotations/adaptation as applicable, and forwarding the candidate to the vision model; the licence allowlist is not a ruling on ingestion rights, attribution law or photographic truth. The **generated** lane label is always `Generated illustration` and that lane never carries evidence.

On `status:'fallback'`, use the kind's declared fallback with the same sources and text alternative. Generation retries once after a failed image evaluation. A failed search candidate returns to the kind immediately; the library neither searches again nor calls a generator as part of the sourced flow. Missing capabilities or storage failure are not grounds for extra provider calls. `evaluateImage(candidate, {lane, subject, style?, annotations?, bindEntity?, evaluate})` is also available when a host manages its own lifecycle; it returns a verdict without persisting or issuing a display asset.

## Annotation rendering

Evaluated-image proposals use `annotationIntentSchema` (mark type and entity ID only). `approvedAnnotationSchema` and `compileApprovedAnnotations` support already-approved lesson image geometry: `pin` takes a point, `region` and `hotspot` take a box or polygon, and `callout` takes a point or region. Approved-source coordinates must be bound by the host to the exact approved raster basis. All marks use top-left fractions of the displayed image (after JPEG EXIF orientation), one per entity, at most twelve. The runtime validators additionally check bounds and simple polygons.

Call `renderAnnotationOverlay(annotations, width, height)` for a plain SVG to place directly over the displayed raster rectangle, with the same dimensions in **CSS pixels**. Recompute on resize. Numbers are collision-avoiding labels, with leader lines; if the viewport is too small for a badge, its position and meaning remain in the visible numbered key. `renderAnnotationKey(annotations, groupId)` emits that key using a document-unique group ID, or render `numberedTextKey(annotations)` into the shared frame. Keep the key visible (the overlay is hidden from assistive technology). For interactive kinds, optionally bridge pointer clicks to the key with `mountAnnotationHotspots(svg, keyElement)` and call its cleanup before replacing the overlay or key. The native disclosures provide keyboard access. A static kind can render the structured key without interactive controls.

## Decoder boundary

The library decodes static, noninterlaced 1–8 bit PNG at the supported depths, checking CRCs and exact DEFLATE consumption. It also decodes 8-bit Huffman baseline and progressive JPEG in grayscale or YCbCr, including chroma subsampling and restart markers. For JPEG, the decoder reads EXIF IFD0 orientation; it reports displayed dimensions without rotating, rewriting or changing the hash of the stored bytes. Verdicts include `format` (`png`, `jpeg`, or `null` when decoding did not succeed) and, on successful decoding, `width` and `height`.

Limits are 8 MiB encoded and 4096 × 4096 pixels, with additional JPEG segment, scan count and cumulative scan work limits. Unsupported input (e.g. APNG, PNG EXIF, interlaced or 16-bit PNG, CMYK or arithmetic-coded JPEG) and malformed streams fail the decode check. JPEG is evaluated independently of the legacy source-photo admission path, which still refuses orientation metadata.

Blank/near-uniform means a maximum spatial RGB channel standard deviation below 4 on an 8-bit scale, composited over catalog white for PNG. This check uses decoded samples, not colour management, visual semantics or OCR. JPEG uses nearest-neighbor chroma upsampling, so contrast is not meant to match a viewer pixel for pixel. Colour tokens apply to library-drawn marks and labels, not to photographic pixels.
