export type Id = string;
export type Unit = 'count' | 'L' | 'mL' | 'mm' | 'cm' | 'm' | 'km' | 'g' | 'kg' | 's' | 'min' | 'h' | 'day' | '°C' | '%';
export type SourceRef = { id: Id; citation: string; status: 'host-verified' | 'illustrative' | 'unverified' };
export type Evidence = { kind: 'unknown' } | { kind: 'demonstrated'; skill: Id; exampleId: Id }
  | { kind: 'observed'; skill: Id; exampleId: Id; conditions: {
    help: 'none' | 'hint' | 'worked-example' | 'full-solution-shown' | 'unknown'; outcome: 'correct' | 'incorrect' | 'unknown';
  } };
export type SelfReport = { skill: Id; experience: 'reports-practice' | 'reports-no-practice' | 'unsure' };
type FactBase = { id: Id; refs: Id[] };
export type Dataset = FactBase & { kind: 'dataset'; title: string; measure: { label: string; unit: Unit } } & (
  | { domain: { kind: 'category'; label: string }; rows: { id: Id; label: string; value: number }[] }
  | { domain: { kind: 'numeric'; label: string; unit: Unit }; rows: { id: Id; x: number; value: number }[] }
);
export type Photo = FactBase & { kind: 'photo'; assetId: Id; alt: string; overlay: null | {
  basis: { sha256: string; width: number; height: number }; anchors: { x: number; y: number; label: string; description: string }[];
} };
export type Illustration = FactBase & { kind: 'illustration'; brief: string; alternative: string; aspectRatio: '16:9' | '1:1' | '4:3' };
export type Fact = Dataset | Photo | Illustration | (FactBase & { kind: 'statement' | 'hint'; text: string });
export type Intent = {
  version: 1; id: Id; lesson: { id: Id; title: string; objective: string; context: string };
  task: { kind: 'compare' | 'trend' | 'inspect-photo' | 'imagine' | 'recall' | 'other'; fact: Id | null; skill: Id;
    prompt: string; challenge: { from: Id; to: Id } | null };
  facts: Fact[]; sources: SourceRef[]; evidence: Evidence; selfReport?: SelfReport;
  preferences: { needs: ('prefer-text' | 'reduced-motion')[] };
  constraints: { allowVisuals: boolean; imageMode: 'disabled' | 'fixture-only' | 'host-authorized'; reveal: 'observe' | 'prediction-or-skip' };
};
export type Component = 'bars' | 'line' | 'table' | 'photo' | 'illustration' | 'statement' | 'note' | 'hint' | 'prediction';
export type Layout = { version: 1; rows: { type: Component; fact: Id }[][] };
export type Manifest = { version: 1; id: Id; identity: string; identityEvidence: string; creator: string; sourceUrl: string; bytesUrl: string;
  attribution: string; mime: Mime; sha256: string; displayRights: { basis: 'PD-USGov-NASA' | 'CC-BY-4.0' | 'CC0-1.0';
    evidenceUrl: string; evidence: string; checkedOn: string }; aiUse: 'not-assessed' };
type Mime = 'image/png' | 'image/jpeg';
export type Raster = { mime: Mime; width: number; height: number; sha256: string; byteLength: number };
export type Asset = Raster & { name: string };
export type SceneRequest = Readonly<{ sceneId: Id; purpose: 'fictional-illustration'; prompt: string; aspectRatio: Illustration['aspectRatio'] }>;
type Route = 'simulated' | 'provider';
type Usage = { imageCount: number };
type SceneResponse = { requestId: string; model: string };
export type GeneratedProvenance = { route: Route; sceneId: Id; capability: 'verified'; adapterId: Id; simulation: boolean; authorization: 'granted' };
export type Host = {
  sources?: ReadonlyMap<Id, { manifest: Manifest; bytes: Uint8Array }>;
  image?: { route: 'disabled' | Route;
    capability: { status: 'verified' | 'unverified' | 'unavailable'; adapterId: Id };
    authorization?: { route: Route; adapterId: Id; sceneId: Id };
    adapter?: { id: Id; route: Route; request: (request: SceneRequest) => Promise<{ bytes: Uint8Array; mime: Mime; provenance: SceneResponse; usage?: Usage }> } };
  reviewGenerated?: (reply: { artifact: Raster & { bytes: Uint8Array }; provenance: GeneratedProvenance; response: SceneResponse; usage: Usage | null }) =>
    { sha256: string; alt: string } | null | Promise<{ sha256: string; alt: string } | null>;
};
export type MediaReceipt = {
  status: 'admitted' | 'rejected' | 'ingested' | 'unavailable' | 'disabled' | 'unverified' | 'consent-missing' | 'failed' | 'review-required';
  issue?: string; asset?: Asset; ingested?: Raster; called?: boolean;
  provenance?: GeneratedProvenance | (Manifest & { displayRights: Manifest['displayRights'] & { label: string } });
  review?: 'host-reviewed' | 'unreviewed' | 'not-applicable'; response?: SceneResponse; usage?: Usage | null;
};
export type HintDecision = { fact: Id; status: 'offered' }
  | { fact: Id; status: 'withheld'; reason: 'unverified-source'; sourceIds: Id[] }
  | { fact: Id; status: 'excluded'; reason: 'not-selected' | 'direct-statement' | 'layout-rejected' | 'no-aid' };
export type Receipt = { version: 1; reason: string; review: 'unreviewed'; author: 'deterministic-local-policy'; hostControlsDisplay: true;
  intentId?: Id; evidence?: Evidence; selfReport?: SelfReport; objective?: string; validation?: 'mechanically-checked';
  support?: { hints: HintDecision[] }; refs?: SourceRef[]; media?: MediaReceipt;
  timing?: { suggestedWhen: 'when-needed' | 'before-explanation' | 'at-point-of-use'; scaffold: 'none' | 'optional-on-demand' | 'offer-before-task';
    uncertainty: 'provisional'; basis: string; limits: string } };
export type Artifact = { version: 1; rows: Layout['rows']; facts: Fact[]; attemptKey: string | null; asset: Asset | null };
export type Result = { version: 1; receipt: Receipt } & (
  { outcome: 'visual' | 'text'; artifact: Artifact } | { outcome: 'no-fit' | 'invalid'; artifact: null });
export type EmbeddableResult = Extract<Result, { artifact: Artifact }>;
export type PracticeState = { version: 1; action: 'draft' | 'predicted' | 'skipped'; choice: '' | 'higher' | 'lower' | 'equal'; reason: string };
export type PracticeStore = { load(key: string): PracticeState | null; save(key: string, next: PracticeState): void };
export const version: 1;
export const browserAssets: Readonly<{ style: string; runtime: string }>;
export const componentCatalog: Readonly<Record<Component, string>>;
export function validateIntent(input: unknown): { valid: true; intent: Intent } | { valid: false; issue: string };
export function prepareImageRequest(input: unknown): SceneRequest | null;
export function composeAid(input: unknown, options?: { layout?: unknown; host?: Host }): Promise<Result>;
export function renderAid(result: EmbeddableResult, options: { instanceId: Id; assetDirectory?: string }): { html: string; media: (Asset & { bytes: Uint8Array })[] };
