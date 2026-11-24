export const version: 2;
export const assets: Readonly<{runtime:string; store:string; style:string; schema:string}>;
export const catalog: Readonly<{version:2; compiler:string; forms:Readonly<Record<Need,string>>; composition:string; review:string; events:readonly string[]; schema:string}>;
export const proposalSchema: Readonly<Record<string,unknown>>;
export type JSONValue = null | boolean | number | string | JSONValue[] | {[key:string]:JSONValue};
export type Need = 'spatial'|'process'|'compare'|'trend'|'photo'|'illustrate'|'words'|'other';
export type Access = 'allow'|'deny'|'unknown';
export type Claim = {id:string;text:string;scope:'source-backed'|'illustrative';sources:string[];modelInput:Access};
export type Entity = {id:string;label:string;description:string};
export type Relation = {id:string;kind:'inside'|'above'|'separate'|'flow'|'linked';from:string;to:string;claim:string};
export type Source = {id:string;status:'checked'|'unverified'|'withdrawn';label:string;locator:string;revision:string;url?:string};
export type Dataset = {id:string;claim:string;y:{label:string;unit:string}} & (
  {kind:'category';x:{label:string};rows:{entity:string;y:number}[]} |
  {kind:'numeric';x:{label:string;unit:string};rows:{x:number;y:number;entity?:string}[]});
export type Task = {id:string;need:Need;prompt:string;keep:{entities:string[];relationships:string[];claims:string[]};
  words?:string[];asset?:string;dataset?:string;imageMode?:'plain'|'annotated'|'either';correspondence?:string;reflection?:string;assumptions?:string[];gaps?:string[];needs?:string[]};
export interface Brief {
  version:2;id:string;title:string;objective:string;task:Task;
  policy:{visuals:boolean;interaction:boolean;preferWords:boolean;observationConsent:boolean;followUp:boolean};
  claims:Claim[];sources:Source[];entities:Entity[];relationships:Relation[];datasets?:Dataset[];
  supports?:Partial<Record<'hint'|'example'|'detail',string>>;
  observation?:{task:string;conditions:{help:'none'|'assisted'|'unknown';setup:'comparable'|'different'|'unknown'};outcome:'matched'|'did-not-match'|'unknown'};
  selfReport?:string;
}
export type Basis = {sha256:string;width:number;height:number};
export type Rights = Record<'display'|'adaptation'|'modelIngestion',{status:Access;evidence?:string}>;
export type PhotoManifest = {version:1;id:string;identity:string;identityEvidence:string;creator:string;sourceUrl:string;bytesUrl:string;attribution:string;
  mime:'image/jpeg'|'image/png';sha256:string;displayRights:{basis:'PD-USGov-NASA'|'CC-BY-4.0'|'CC0-1.0';evidenceUrl:string;evidence:string;checkedOn:string};aiUse:'not-assessed'};
export type Asset = {id:string;rights:Rights} & ({kind:'photo';manifest?:PhotoManifest;bytes?:Uint8Array} | {kind:'illustration';admission?:Acquisition});
export type Theme = {paper:string;ink:string;neutral:string;primary:string;secondary:string;tertiary:string};
export type Point = [number,number];
export type Role = 'neutral'|'primary'|'secondary'|'tertiary';
export type Geometry = {shape:{type:'rect'|'ellipse';width:number;height:number}|{type:'polygon'|'polyline';points:Point[]};anchors?:Record<string,Point>};
export type SceneObject = {id:string;entity?:string;parent?:string;role?:Role;geometry?:Geometry;symbol?:string;
  transform?:{move?:Point;scale?:number;turn?:number};labelAt?:Point};
export type Endpoint = {object:string;anchor?:string};
export type SceneView = {type:'scene';id:string;caption:string;size:Point;symbols?:Record<string,Geometry>;objects:SceneObject[];
  relations:{relation:string;from:Endpoint;to:Endpoint;via?:Point[];role?:Role}[]};
export type ChartView = {type:'chart';id:string;dataset:string;encoding:'bars'|'line';caption:string};
export type ImageView = {type:'image';id:string;asset:string;basis:Basis;caption:string;pins?:{entity:string;at:Point}[];crop?:{origin:Point;size:Point};turn?:90|180|270};
export type View = SceneView | ChartView | ImageView;
export type Extension = {type:`x-${string}`;revision:string;guide:string;expand(props:Readonly<Record<string,JSONValue>>,context:Readonly<{id:string}>):View};
export type Stage = {id:string;label:string;note:string;entities:string[];relations:string[]};
export type Proposal = {version:2;task:string;rationale:string} & (
  {mode:'visual';views:(View|{type:`x-${string}`;id:string;revision:string;props:Record<string,JSONValue>})[];theme?:string;stages?:Stage[];followUp?:true}|
  {mode:'words'|'no-fit'});
export type Diagnostic = {code:string;path:string;severity:'error'|'warning'|'withheld';message:string;repair:string};
export type Artifact = {version:2;id:string;revision:string;parent:string|null;stateKey:string;mode:'visual'|'words';
  refs:Source[];assets:{id:string;kind:'photo'|'illustration';rights:Rights;status:string;basis?:Basis;provenance?:unknown}[];
  bindings:Omit<Claim,'text'|'modelInput'>[];extensionBindings:{type:string;revision:string;view:string}[]};
export type WriterSource = Pick<Source,'id'|'locator'|'revision'>;
export type WriterAsset = {id:string;kind:Asset['kind'];status:string;permissions:Record<keyof Rights,Access>;basis?:Basis};
export type WriterArtifact = Omit<Artifact,'refs'|'assets'> & {refs:WriterSource[];assets:WriterAsset[]};
export type Review = {revision:string;reviewer:string;sourceFit:'checked';pixels:'checked'|'not-applicable';instruction:'checked'};
export type Archive = {version:2;compiler:string;hostKey:string;parent:string|null;revision:string;stateKey:string;draft:Proposal;review:Review;artifact:Artifact};
export type Release = {version:2;revision:string;stateKey:string;artifact:Artifact};
export type Receipt = {compiler:string;uncertainty:'provisional';review:string;objective:string;need:Need;keep:Task['keep'];rationale:string;gaps:string[];assumptions:string[];
  timing:{when:string;basis:string;support:string;mastery:'not-assessed';independent:boolean;selfReport:string};hostControlsDisplay:true;
  mechanics?:{structure:string;references:string;geometry:string};supports?:string[]};
export type Result = {version:2;diagnostics:Diagnostic[];receipt?:Receipt;retained?:string|null} & (
  {outcome:'visual'|'words';artifact:WriterArtifact;receipt:Receipt} | {outcome:'invalid'|'no-fit';artifact:null});
export type BoundEntity = {id:string;label:string;description:string};
export type Matrix = [number,number,number,number,number,number];
export type RasterBasis = Basis & {mime:'image/jpeg'|'image/png';byteLength:number};
export type RenderView = {id:string;caption:string;entities:string[];relationships:string[]} & (
  {type:'scene';size:Point;objects:{id:string;matrix:Matrix;entity:BoundEntity|null;role:Role;shape:Geometry['shape'];labelAt:Point|null;ancestors?:string[]}[];
    relations:(Relation & {ends:{from:string;to:string};text:string;points:Point[]|null;role:Role})[]} |
  {type:'chart';title:string;encoding:'bars'|'line';dataset:string;x:{label:string;unit?:string};y:Dataset['y'];
    rows:{x?:number;y:number;entity?:string;object:BoundEntity|null}[]} |
  {type:'image';asset:string;kind:Asset['kind'];basis:RasterBasis;size:Point;matrix:Matrix;presentation:string;
    pins:{entity:BoundEntity;at:Point;xy:Point}[];provenance:unknown});
export type RenderProjection = {audience:'host-only';spec:{version:2;phase:'preview'|'released';revision:string;stateKey:string;mode:'visual'|'words';title:string;
  objective:string;prompt:string;theme:Theme;views:RenderView[];words:string[];stages:Stage[];supports:Record<string,string>;refs:Source[];
  correspondence:{text:string;entities:BoundEntity[]}|null;reflect:string|null;followUp:boolean;illustrative:boolean;assumptions:string[];gaps:string[]};
  media:{id:string;sha256:string;mime:'image/jpeg'|'image/png';base64:string}[]};
export type WriterView = RenderView | {type:'chart';id:string;caption:string;title:string;dataset:string;entities:[];relationships:[];withheld:'model-input-deny'|'model-input-unknown'};
export type WriterProjection = {audience:'writer';spec:Omit<RenderProjection['spec'],'refs'|'views'|'phase'|'followUp'> & {
  phase:'preview';followUp:false;refs:WriterSource[];views:WriterView[]};
  redacted:{path:string;bindingPath:string;claim:string;reason:'model-input-deny'|'model-input-unknown'}[];
  media:(RenderProjection['media'][number] | (Omit<RenderProjection['media'][number],'base64'> & {withheld:'model-ingestion-deny'|'model-ingestion-unknown'}))[]};
export interface ExplainerHost {
  discover():typeof catalog & {themes:Record<string,Theme>;extensions:Omit<Extension,'expand'>[];proposalSchema:typeof proposalSchema};
  authorBrief(): Omit<Brief,'observation'|'selfReport'|'sources'|'policy'> & {policy:Omit<Brief['policy'],'observationConsent'>;withheldClaimIds:string[];
    sources:WriterSource[];recommendation:{basis:string;initial:string;independent:boolean;mastery:'not-assessed';uncertainty:'provisional';selfReport:string};
    assets:WriterAsset[]};
  authorImage(id:string):{basis:RasterBasis;bytes:Uint8Array}|null;
  compile(proposal:unknown):Result; revise(current:Result|Release,baseRevision:string,proposal:unknown):Result;
  authorPreview(entry:Result|Release):WriterProjection;
  /** Human/learner only. Never give this projection, its mount, or screenshots to a model. */
  render(entry:Result|Release):RenderProjection; approve(candidate:Result,review:Review):Release;
  archive(release:Release):Archive; reopen(archive:unknown):{ok:true;release:Release;diagnostics:Diagnostic[]}|{ok:false;diagnostics:Diagnostic[]};
}
export function createExplainerHost(brief:Brief, options?:{assets?:Asset[];themes?:Record<string,Theme>;extensions?:Extension[]}):ExplainerHost;
export type Illustration = {id:string;prompt:string};
export type SceneRequest = {sceneId:string;purpose:'fictional-illustration';prompt:string;aspectRatio:'16:9'};
export type ImageHost = {route:'disabled'|'simulated'|'provider';capability?:{status:'verified'|'unverified'|'unavailable';adapterId:string};
  authorization?:{route:'simulated'|'provider';adapterId:string;sceneId:string};adapter?:{id:string;route:'simulated'|'provider';request(data:SceneRequest):Promise<{
    bytes:Uint8Array;mime:'image/jpeg'|'image/png';provenance:{requestId:string;model:string};usage?:{imageCount:number}}>}};
export type Acquisition = {status:string;called?:boolean;basis?:RasterBasis;review?:string;provenance?:unknown;usage?:{imageCount:number}|null};
export type ImageReview = {sha256:string;reviewer:string;alt:string};
export function prepareIllustration(input:Illustration):SceneRequest;
export function acquireIllustration(input:Illustration,host?:ImageHost,review?:ImageReview):Promise<Acquisition>;
export function reviewIllustration(pending:Acquisition, inspect:(bytes:Uint8Array, details:Acquisition & {basis:RasterBasis})=>ImageReview):Acquisition;
export type Stored<T> = {token:string;value:T};
export interface Store<T> {
  read(key:string):Stored<T>|null|Promise<Stored<T>|null>;
  compareAndSwap(key:string,expectedToken:string|null,value:T):{status:'conflict'}|{status:'written';token:string}|Promise<{status:'conflict'}|{status:'written';token:string}>;
}
export type Failure = {ok:false;code:string;message:string};
export function readStored<T>(store:Pick<Store<T>,'read'>,key:string):Promise<{ok:true;record:Stored<T>|null}|Failure>;
export function writeStored<T>(store:Store<T>, key:string,expectedToken:string|null,value:T):Promise<{ok:true;record:Stored<T>}|Failure>;
export type State = {version:2;stateKey:string;stage:string|null;opened:('hint'|'example'|'detail')[];reflection:string};
export type ExplainerEvent = {version:2;kind:'stage'|'follow-up';revision:string;stage:string|null};
/** Bounded computed paint and geometry evidence for the selected mode (including required strokes), not a compositor or semantic check. */
export type AssociationObservation = {verified:boolean};
export type SceneLabelObservation = {view:string;measured:boolean;mode:'direct'|'keyed'|'text'|'unmeasured';
  association:AssociationObservation;
  findings:{kind:string;object?:string;with?:string;repair?:string}[];keyed:{object:string;entity:string;key:string}[]};
export type ChartIdentityObservation = {view:string;measured:boolean;mode:'direct'|'keyed';
  association:AssociationObservation;
  findings:{kind:'blank'|'collision'|'verification-unavailable';bars:number[];message:string;repair:string}[];
  keyed:{bar:number;key:string}[]};
export interface Handle {
  snapshot():State;
  save(store:Store<State>,key:string,expectedToken:string|null):ReturnType<typeof writeStored<State>>;
  inspect():{phase:string;revision:string;stateKey:string;stage:string|null;scrollViews:{view:string;width:number;contentWidth:number}[];media:{view:string;status:string}[];labels:SceneLabelObservation[];charts:ChartIdentityObservation[];note:string};
  destroy():void;
}
declare global {
  var VisualAidExplainerV2: {mount(target:Element,projection:RenderProjection|WriterProjection,options?:{state?:unknown;onEvent?:(event:ExplainerEvent)=>void}):Handle;
    validateState(spec:RenderProjection['spec'],state:unknown):{ok:true;state:State}|Failure};
  var VisualAidStoreV2: {readStored:typeof readStored;writeStored:typeof writeStored};
}
