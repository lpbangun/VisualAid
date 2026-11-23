# VisualAid Explainer v1

`@visualaid/core` **1.2.0** adds the `@visualaid/core/explainer` entry point. The existing `@visualaid/core` entry point and its photo, annotations, reviewed generation adapter, data charts, table and teaching layout remain supported, with no wire changes. Use that entry point for real-photo or generated-image tasks today; this explainer runtime does not turn diagrams into evidence or embed unchecked media. See [LIBRARY.md](LIBRARY.md).

## Run it without a server or dependencies

```sh
mkdir -p .visualaid-build
node scripts/explainer-caller-input.mjs > .visualaid-build/explainer-caller.json
./scripts/build-library tests/caller-sample.json .visualaid-build/explainer-caller.json
# Open .visualaid-build/host/site/explainers/index.html in Chromium.
```

The build uses offline `npm pack` and extracts the actual tarball. The separate host at `explainer-consumer/` imports only the exported package subpath through normal package resolution. To reuse it in a different project, unpack `visualaid-core-1.2.0.tgz` into its `node_modules/@visualaid/core`, copy the host to a subdirectory (or change its output directory), and run `node explainer/build.mjs /absolute/path/to/brief.json`. The brief is `{pack, proposal}`; start with any JSON in `explainer-consumer/packs/`. Changes to task, facts, units, coefficients, components and default parameters do not require edits to library source. No install/runtime dependency, model, server or browser flags required for the consumer. Dev verification uses already installed Playwright and Chromium.

## Three distinct contracts

1. **Host `Pack` (v1).** The lesson host owns `lesson` (title, objective, context), the `task` (relationship and prompt), param ranges/defaults, visibility/interaction policy, optional support and exercise, and the fact/source pack. Sources have stable ids and locators, optionally a canonical HTTPS citation, plus explicit host review status. Source-backed facts require existing checked references when used. Illustrative facts must not be represented as observations. Observations are task-specific with separate condition and outcome, used only after literal boolean consent; self-report is not an observation. Do not send unconsented evidence to the compiler in production. The host must review actual entailment (including each relation, not just the presence of a reference). A `host-checked` declaration is not third-party verification.
2. **Author `Proposal` (v1).** Data only: `{version:1, rows:[[{type:'control',param:'distance'}], [{type:'curve',fact:'model'}]]}`. See exported `./explainer/proposal.schema.json` for structural validation and `index.d.mts` for typed contracts. `createExplainerHost(pack)` validates and seals a private, detached snapshot; invalid host data throws. `host.compose(proposal)` checks exact kinds, references, permissions and compatible primaries; returns `visual`, `text`, `no-fit` or `invalid`, with an inspectable rationale. A built-in or trusted registered extension can bind only a permitted fact, not create replacement values. An unknown component is invalid; an absent required relationship, disallowed exercise or unchecked primary fact returns no-fit. Binding and recommendation receipts are provisional. No learned diagnosis or universal timing claim. This is constrained authoring, not a parser for natural language intent.
3. **Host runtime/state contract (v1).** `runtimeSpec(result)` produces a detached projection only from the actual composition result. Pass that trusted projection to the browser `mount`, never use an author proposal or wire artifact as a runtime config. The projection may contain a gated answer; DOM/accessibility reveal is for low-stakes practice only, not security against viewing source. Bundle or copy the scripts under the host's script policy; no inline executable code, remote media requests or automatic telemetry. The host can mount, withhold, switch order, move, destroy, save or discard an aid. Persist the state under a host scope that includes learner (with consent), release, slot and `spec.key`; there is no automatic storage by the library. `restoreState` rejects malformed/mismatched snapshots and returns defaults. Layout permutations of the same blocks keep identity; changes to facts, selected bindings, extension output/revisions, exercise or interaction policy partition it. No migration of practice across a changed model is assumed.

```js
import { assets, createExplainerHost, runtimeSpec } from '@visualaid/core/explainer';
const host = createExplainerHost(pack, { extensions: [] }); // trusted host input
const result = host.compose(proposal);                    // bounded, untrusted JSON
if (result.artifact) {
  const spec = runtimeSpec(result);
  // Send this approved JSON to the chosen host slot. If embedding it in HTML,
  // escape `<` as a JSON Unicode escape as in explainer-consumer/build.mjs.
  // The browser scripts in assets.kernel (first) and assets.runtime expose:
  const handle = window.VisualAidExplainerV1.mount(slot, spec, {
    state: hostStorage.load(spec.key),
    onState: snapshot => hostStorage.save(spec.key, snapshot),
    onEvent: event => hostPolicy.handle(event),
  });
  // Call handle.snapshot() to keep transient work, handle.destroy() before replacing.
}
```

The package exports `initialState`, `restoreState`, `transition`, `practice`, `calculate` and `evaluateCurve` for public, pure tested logic (call with validated spec/declared numeric input). For a requested prediction, plot, readouts and controls are not created until prediction or explicit skip. Opening the hint before prediction records `assisted`; opening it after does not rewrite that condition but does mark explanation support. Any real control change unlocks explanation practice, and the model note opens only by explicit action. Control reset returns defaults **without erasing** the first prediction, help flags, or explanation. Text is ungraded; the learner’s own prediction is reviewable. Practice flags are in-widget observations (e.g. a hint opened), not a claim about all outside assistance, correctness, progress or mastery. Earlier v1 scored-comparison behavior is unchanged. Events contain parameters, an aid/key and event kind, not learner text; only the host's separate persistence callback receives text. `follow-up` is explicit and passes just the selected parameters and identity; no chat or transport is wired. Hosts should curate/redact what, if anything, leaves their process.

## Components and model semantics

| Component | Host-owned data and invariant |
|---|---|
| `strata` | Ordered layers **bottom to top** in a single cross-section. Explicit read order and different textures. It is schematic, not an automatically scaled layer thickness or physical CAD model. |
| `flow` | Stable node ids and ordered, directed labeled edges, grouped into routes. No cycles within a route; shared stages can appear more than once. Optional selector is mapped to exact route ids plus `all`. The words view follows the same selection. |
| `control` | Labeled native range/select, with explicit bounds and current values. Params have a unique id per pack. Ranges support a six-decimal step grid, require aligned endpoints, and reject invalid restored/off-grid values. |
| `readout`, `curve` | Labeled quantities and units (`1` means dimensionless). Charts use numerical axes and explicitly supplied domains, not category spacing or invented observations. `curve` binds one cursor and 1–3 series. Its axis units must match the cursor; its y-unit is common per chart. Polynomials through degree 2 use coefficients `[constant, linear, quadratic]`; adding `pole` divides by `x − pole` (both scalar and direct param bindings allowed). Expressions use bounded `add`, `subtract`, `multiply`, literals and parameter ids, never arbitrary JS. Plot breaks at poles, marks removable holes, and clips off-scale samples. Finite readouts show the computed JS number, not rounded axis ticks. Readouts/table distinguish exact focus from near focus, one-sided divergence from a finite limit at a hole, and off-plot values from zero. Curves are sampled for display. Mathematical correctness outside the approved domain, dimensions across expressions, and appropriate axis choices are host model-review jobs; IEEE 754 floating values are not symbolic algebra. |
| `text`, `follow-up` | Cited statement or explicit host handover. Only checked support/answer content is used, and reserved hint/note refs cannot be pulled into an ordinary block. |

Controls and equivalent HTML text/table work without visual encoding, where appropriate. Set `preferText` or deny visuals; deny interaction separately for static reading aids. Runtime CSS is scoped; set the `--ink`, `--paper-*`, `--accent`, `--sans`, `--serif` and related inherited tokens. See the fixture’s `reader.css` for the chosen AL views-v2 interpretation. It is not tied to AL, React, or a remote font. Use modern web APIs (`structuredClone`, `ResizeObserver`, CSS container queries).

### Extension example

Only the trusted host registers executable extensions. Supply a compiler entry `{type:'x-cost-gap', revision:'gap-v1', bind(props, {fact})}` and a browser counterpart `{type, revision, mount(node, props, {visual})}`. `bind` validates exact author props and requests typed host facts via `fact(id, kind)`; it returns only bounded JSON. `mount` returns `update(parameters)` and optionally `destroy()`; execute only preinstalled code you trust, make `visual:false` useful without the encoding, and provide readable/keyboard-operable semantics. Browser renderer revision mismatch fails explicitly. The print-run fixture compares already bound price curves and uses the custom renderer to tell which plan costs less (or ties). The revised quote reuses the extension after changing rates, units, ranges, default parameters and order. See both `cost-gap.*` files. This is an executable host extension point, not a sandbox for agent-written code.

New optional additive package exports may be added under semver. Breaking wire shape or event/state semantics require new versioned schemas/kernel/runtime. Unsupported versions are rejected; a host explicitly migrates/recomposes source JSON and decides how to retain older learner work, rather than coercing an old snapshot to fit new facts.

## What these examples establish

Fixtures are hand-authored, not the output of a live model. Compost distinguishes equal scoop counts for the mix from the separate cover depth and limits the borrowed guidance to its backyard-composting context. Photosynthesis cites the retained local AL encyclopedia selection (chloroplast, photosystem, Calvin cycle); carbon enters via CO₂ and ends up in G3P, while light capture supplies ATP and NADPH for the cycle. The diagram does not depict all inputs/outputs or evidence of rates. The source check in the earlier lesson was partial: these are narrow paraphrases, not a claim of a new independent subject review or authority over underlying references. Trace and quote scenarios are not quizzes. The concave mirror is an ideal signed-distance model, not measured data. Print prices are invented. The prior Earthrise photo is a real admitted asset; its annotation stays separate. Prior observatory pixels are pre-made simulated adapter output, not live imagery, and retain their original scope. See [INTEGRATION.md](INTEGRATION.md) for the read-only AL seam. Independent design/subject/learning review of this candidate, live authoring and provider quality, comparison with commercial tools, and any actual AL or chat integration are separate work and have not been demonstrated here.
