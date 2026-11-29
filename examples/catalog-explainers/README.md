# Guided explainer notebook

Open any `index.html` from disk. The pages work without a server, install, or network connection. The pinned A2UI 0.16.0 client renders the guided composition and the catalog flow in each page; the embedded static reading is retained if the client cannot start. Seals in the built pages are kept separate from the wire JSON. `brief.json`, `proposal.json`, `prompt.md`, and the host-generated `a2ui.json` are beside each page.

- **How a language model reads:** edit one sentence, probe a hand-built embedding map, inspect four causal attention heads, then change the next-token distribution and draw a continuation. This decoder deliberately does not imitate a trained transformer's layer updates.
- **Slopes and surfaces:** drag the point or use the matching slider, shrink a secant gap, orbit a projected 3D bowl, and compare the exact iterates of gradient descent. The mesh is projected in SVG; no WebGL or external library is required.
- **Reactions and rates:** compare seeded particle encounters, a catalyst’s alternative energy path, and a second-order toy concentration law. The collision counter does not drive that law, and particle positions are not molecular reaction data.

## Reproduce

```sh
node examples/catalog-explainers/build.mjs
node --test tests/catalog/explainer/*.test.mjs
node examples/catalog-explainers/capture.mjs
```

The build reuses `examples/catalog-a2ui/bundle.mjs` and its already-admitted offline dependencies. It does not install them. For layout, the pages use Absolute Learning’s reading/interface/metadata type roles and spacing, with local system fallbacks where its font faces are not installed. Colors are exclusively catalog variables.

## Visual review

The first 2× capture pass revealed crowded token chips, small SVG axis text, citations stranded on their own lines, unlabelled probability scales, a weak uphill arrow and a default descent snapshot with no path. The flow was also heavier than the surrounding live figures. The revision compressed space-token chips, attached citations to the preceding word, enlarged ticks, added a probability scale and cutoff rule, redrew the lifted gradient with a separate floor projection, and accepted a larger drag target. It also added explicit peak and half-life labels and lighter flow cards. Re-shot at both widths and reviewed all 18 steps in the final contact sheets and selected individual captures at full size. `screenshots/` holds the 36 individual 2× captures; the continued sentence, collision counts, projected gradient, catalyst and descent path show changed states, not just defaults.

The browser test exercises the offline A2UI client, keyboard actions and pointer drag, shared state, both directions of highlighting, reduced motion, 320px reflow and the no-script alternative. This is a Chromium check, not a cross-browser or assistive-technology audit.
