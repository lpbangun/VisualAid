# Guided explainer notebook

Open any `index.html` from disk. The pages work without a server, install, or network connection. The pinned A2UI 0.16.0 client renders the guided composition and the catalog flow in each page; the embedded static reading is retained if the client cannot start. Seals in the built pages are kept separate from the wire JSON. `brief.json`, `proposal.json`, `prompt.md`, and the host-generated `a2ui.json` are beside each page.

- **How a language model reads:** edit one sentence, probe a 36-word embedding map, inspect four causal attention heads as arcs, then change the next-token distribution, draw and replay a continuation. The decoder deliberately does not imitate a trained transformer's layer updates.
- **Slopes and surfaces:** drag a tangent point, shrink a secant gap, orbit a projected 3D bowl, and follow the same gradient-descent iterates on the bowl and its contour map. The mesh is projected in SVG; no WebGL is required.
- **Reactions and rates:** compare seeded particle encounters and products, drag the catalyst peak to change success odds, and read a second-order toy concentration law. That smooth law is a separate model, not fit to the particle positions.

## Reproduce

```sh
node examples/catalog-explainers/build.mjs
node --test tests/catalog/explainer/*.test.mjs
node examples/catalog-explainers/capture.mjs
```

The build reuses `examples/catalog-a2ui/bundle.mjs` and its already-admitted offline dependencies. It does not install them. For layout, the pages use Absolute Learning’s reading/interface/metadata type roles and spacing, with local system fallbacks where its font faces are not installed. Colors are exclusively catalog variables.

## Visual review

[The atlas screenshot folder](../catalog-atlas/screenshots/explainers/) holds 42 individual 2× captures, one for each step at 1200 and 390 CSS px. The continuation, sampled interval, collision counts, catalyst and synchronized descent show changed states, not just defaults. See [the figure review](review.md) for the per-step changes and remaining weaknesses.

The browser test exercises the offline A2UI client, keyboard actions and pointer drag, shared state, both directions of highlighting, reduced motion, 320px reflow and the no-script alternative. This is a Chromium check, not a cross-browser or assistive-technology audit.
