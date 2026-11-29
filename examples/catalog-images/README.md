# Catalog image specimens

The atlas shows 20 introductory/advanced figures plus 11 supplemental image studies. The notebook shows one specimen per kind. Round two adds 11 Codex illustrations: a detailed leaf section, eight cross-subject part studies, and two new bean germination frames. `assets/<slug>/record.json` pins the exact bytes, request, rights or generation note, deterministic and vision checks, and any verified locations. `failed.json` records unsuccessful acquisitions. Several specimens deliberately reuse a photo: the plain bridge view, a parts study and a hotspot study ask different questions of the same pixels.

Build and review without provider access:

```sh
node examples/catalog-atlas/build.mjs
node examples/catalog-a2ui/build.mjs
node examples/catalog-images/screenshots.mjs
```

The atlas references the committed rasters by relative path. The existing A2UI client requires local data URIs, so the standalone notebook still embeds its raster bytes. The atlas and notebook load no third-party image URLs. `replay.mjs` hashes and re-admits the local bytes through the catalog acquisition evaluator, checking that the archived vision and overlay responses match the current replay requests. It does not invent verdicts. The tiny module-level fixtures remain for isolated conformance testing; the two demo builds use `specimens.mjs` instead.

## Live acquisition (opt in)

```sh
node scripts/catalog-image-assets.mjs --live [--rejudge] [asset-slug ...]
```

- `createCommonsSearch` uses a generic User-Agent, validates the origin of every fetched URL and selects a non-upscaled JPEG or PNG. Use it only for images cleared for vision evaluation. The portable Creative Commons BY and BY-SA editions from 2.0 to 4.0, CC0 and public domain are supported; ambiguous creator, rights or port metadata is skipped. Comparison panels are extracted from the original credited composite without scaling and written as lossless PNGs.
- `generateWithCodex` uses built-in image generation; `judgeWithCodex` and `judgeOverlayWithCodex` attach only the cleared image or local preview from the asset job. Each invocation uses an isolated temporary directory. The optional OpenAI API adapters remain available to hosts and were not run for these assets.
- `verifyOverlay` is an optional trusted hook for hosts able to render and evaluate a composite. The asset script uses the same vector annotation renderer as the figure. It records a per-mark pass or reason, moves a mark at most once, drops persistent failures, and rejects the image if fewer than half of requested marks survive. With no hook the existing evaluator's location-only mode still works.

`--rejudge` starts from the admitted, SHA-256-checked file and obtains new vision and overlay verdicts; it does not use a previous model response as an evaluation. A verification-only rerun can still generate a replacement on the one allowed retry.

## Visual review notes

Round two uses four annotation gutters with a collision-checked leader layout. A named part remains in the notes if a narrow or crowded layout cannot route it without crossings. Focusing those notes emphasizes the corresponding margin label and part when it is plotted. Hotspots use outlined regions plus native disclosures; selection also opens a visible detail beside the gutter label. Tiny or irregular shapes do not have to be the only pointer targets: the named label is clickable as well.

The first pass showed overly long leaders on portrait photos, crowded credits on mobile, and bean captions describing roots that the photographs do not show. The next pass moved portrait labels to the nearer edge, shortened credit presentation without losing its links, and corrected the bean captions. A reshoot caught a percentage-positioning error in the portrait overlays and an offscreen frame skipped by Chromium's mobile screenshot; the final pass corrected the geometry and uses a paint viewport tall enough to capture each full figure. The bean frames still have small subjects against a busy soil background. The USGS before/after photos show the same summit area but are not pixel-registered; that limitation is visible in the caption.
