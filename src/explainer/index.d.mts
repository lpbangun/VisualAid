export const version: 1;
export const assets: Readonly<{kernel: string; runtime: string; style: string}>;
export const catalog: Readonly<Record<Builtin['type'], string>>;
export type JSONValue = null | boolean | number | string | JSONValue[] | {[key: string]: JSONValue};
export type Parameters = Record<string, number | string>;
export type Range = {id: string; kind: 'range'; label: string; unit: string; unitOne?: string; presentation?: 'choices'; min: number; max: number; step: number; initial: number};
export type Select = {id: string; kind: 'select'; label: string; options: {value: string; label: string}[]; initial: string};
export type Expression = number | {param: string} | {op: 'add' | 'subtract' | 'multiply'; args: [Expression, Expression]};
export type Axis = {label: string; unit: string; domain: [number, number]};
export type Series = {id: string; label: string; coefficients: [Expression] | [Expression, Expression] | [Expression, Expression, Expression]; pole?: number | {param: string}; poleLabel?: string};
export type Metric = {label: string; unit: string; unitOne?: string; value: Expression};
export type Layer = {id: string; label: string; detail: string; pattern: 'dots' | 'lines' | 'cross'};
export type Strata<F = {fact: string; metric: string; max: number}> = {title: string; description: string; layers: (Layer & {fill?: F})[]};
type RuntimeValues = Omit<Values, 'strata'> & {strata: Strata<Metric & {max: number}>};
export interface Values {
  text: string;
  readout: {title: string; metrics: Metric[]};
  strata: Strata;
  flow: {title: string; description: string; selector?: string; join?: string; nodes: {id: string; label: string; detail: string}[]; routes: {id: string; label: string; start: string; edges: {to: string; label: string}[]}[]};
  curve: {title: string; x: Axis; y: Axis; cursor: string; series: Series[]; limits: string};
}
export type FactKind = keyof Values;
export type Scope = 'source-backed' | 'illustrative';
export type Fact = {[K in FactKind]: {id: string; kind: K; value: Values[K]; scope: Scope; refs: string[]}}[FactKind];
export type Source = {id: string; status: 'host-checked' | 'unverified'; label: string; locator: string; url?: string};
export type Lesson = {title: string; objective: string; context: string};
export type Task = {need: 'parts' | 'sequence' | 'data' | 'words' | 'custom' | 'none'; prompt: string};
export type Exercise = {prediction: string; explain: string; note: string; change?: {parameter:string;holdAtInitial:string[]}};
export interface Pack {
  version: 1; id: string; lesson: Lesson; task: Task;
  policy: {allowVisuals: boolean; preferText: boolean; allowInteraction: boolean; observationConsent: boolean};
  parameters: (Range | Select)[]; facts: Fact[]; sources: Source[];
  hint?: string; exercise?: Exercise; selfReport?: string;
  observation?: {task: string; condition: 'unassisted' | 'assisted' | 'unknown'; outcome: 'matched' | 'did-not-match' | 'unknown'};
}
export type Builtin = {type: FactKind; fact: string} | {type: 'control'; param: string} | {type: 'follow-up'};
export type Proposal = {version: 1; rows: (Builtin | {type: `x-${string}`; props: JSONValue})[][]};
declare const boundValue: unique symbol;
export type BoundValue = {readonly [boundValue]: true};
export type ExtensionOutput = JSONValue | BoundValue | readonly ExtensionOutput[] | {readonly [key: string]: ExtensionOutput};
export interface ExtensionBinding {
  fact<K extends FactKind>(id: string, kind: K): Readonly<Values[K]>;
  source(id: string, kind: FactKind, path: readonly (string|number)[]): BoundValue;
  curveAtInitial(id: string, series: string): BoundValue;
}
export type Extension = {type: `x-${string}`; revision: string; bind(props: JSONValue, api: ExtensionBinding): ExtensionOutput};
export interface RuntimeSpec {
  version: 1; id: string; key: string; lesson: Lesson; task: Task; parameters: Pack['parameters'];
  hint: string | null; exercise: Exercise | null;
  rows: ({[K in FactKind]: {type: K; value: RuntimeValues[K]}}[FactKind] | Exclude<Builtin, {fact: string}> | {type: `x-${string}`; revision: string; value: JSONValue})[][];
  interactive: boolean; allowVisuals: boolean; supportFirst: boolean; refs: Source[]; scope: Scope[];
}
export interface DecisionReceipt {
  version: 1; hostControlsDisplay: true; review: string; uncertainty: 'provisional'; reason: string;
  bindings?: Pick<Fact, 'id' | 'kind' | 'scope' | 'refs'>[];
  extensions?: {type:string;revision:string;path:string;facts:string[];scope:string;runtime:string;
    outputs:({path:string;fact:string;source:(string|number)[]} & (
      {check:'subtree-identity'|'source-selector'|'curve-cursor-reference'} | {check:'curve-at-initial';cursor:string;x:number}))[]}[];
  timing?: {when: 'before-exploration' | 'at-point-of-use'; basis: string; selfReport: string; support: 'optional-on-demand' | 'offer-before-task' | 'withheld-unverified-source' | 'none'; mastery: 'not-assessed'};
}
export type Result = {version: 1; receipt: DecisionReceipt} & ({outcome: 'visual' | 'text'; artifact: RuntimeSpec} | {outcome: 'invalid' | 'no-fit'; artifact: null});
export interface ExplainerHost {compose(proposal: unknown): Result}
export function createExplainerHost(pack: unknown, options?: {extensions?: Extension[]}): ExplainerHost;
export function runtimeSpec(result: Result): RuntimeSpec;
export interface State {
  version: 1; key: string; parameters: Parameters; hintUsed: boolean; changed: boolean; explanation: string; modelNoteRead: boolean;
  taskChanged?: boolean; // present only when exercise.change is declared
  prediction: null | {kind: 'prediction' | 'skip'; text: string; supportBefore: boolean};
}
export type Action = {type: 'hint' | 'skip' | 'reset' | 'model-note'} | {type: 'set'; id: string; value: number | string} | {type: 'predict' | 'explain'; text: string};
export interface Practice {version: 1; aid: string; condition: 'not-recorded' | 'assisted' | 'unassisted' | 'skipped'; hintOpened: boolean; explanationSupport: boolean; mastery: 'not-assessed'}
export type NumericResult = {value: number; exact: boolean};
export type CurveResult = ({kind: 'finite'} & NumericResult) | {kind: 'pole'; left: '+∞' | '-∞'; right: '+∞' | '-∞'} | {kind: 'hole'; limit: number; exact: boolean};
export function readout(expr: Expression, parameters: Parameters): NumericResult;
export function calculate(expr: Expression, parameters: Parameters): number;
export function evaluateCurve(series: Series, x: number, parameters: Parameters): CurveResult;
export function initialState(spec: RuntimeSpec): State;
export function restoreState(spec: RuntimeSpec, raw: unknown): State;
export function transition(spec: RuntimeSpec, state: State, action: Action): State;
export function practice(spec: RuntimeSpec, state: State): Practice;
export type ExplainerEvent = {version: 1; aid: string; key: string; parameters: Parameters} & ({type: 'follow-up'} | {type: Action['type']; practice: Practice});
export type BrowserExtension = {type: `x-${string}`; revision: string; mount(root: HTMLElement, props: JSONValue, context: {visual: boolean}): void | {update?(parameters: Parameters): void; destroy?(): void}};
export interface BrowserAPI {
  version: 1;
  mount(root: HTMLElement, spec: RuntimeSpec, options?: {state?: unknown; extensions?: BrowserExtension[]; onState?(s: State): void; onEvent?(e: ExplainerEvent): void}): {snapshot(): State; destroy(): void};
}
