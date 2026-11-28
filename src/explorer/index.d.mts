import type { Acquisition, ImageHost, ImageReview, JSONValue, RasterBasis, SceneRequest, Theme } from '../explainer/v2/index.mjs';

export type StyleId = 'field-notes' | 'technical-plate';
export type Style = Readonly<{ name:string; revision:number; description:string; theme:Readonly<Theme>; imageDirection:string }>;
export type Level = 'Primitive' | 'Composition' | 'Teaching pattern';
export type Component = Readonly<{id:string;level:Level;name:string;summary:string;example:string;pointer?:string;schema?:string;fragment?:JSONValue;
  inputs:string;accessibility:string;limits:string;related:readonly string[]}>;
export const version:1;
export const defaultStyle:'field-notes';
export const styles:Readonly<Record<StyleId,Style>>;
export const themes:Readonly<Record<StyleId,Readonly<Theme>>>;
export const assets:Readonly<Record<'browser.js'|'style.css'|'manifest.json',string>>;
export const manifest:Readonly<{version:1;levels:readonly Level[];components:readonly Component[]}>;
export function getStyle(id?:StyleId):Style;

export type StyledSubject = {id:string;subject:string;style:StyleId};
export type IllustrationOrigin = {route:'simulated'|'provider';sceneId:string;adapterId:string;simulation:boolean;authorization:'granted'};
export type StyleInspection = ImageReview & {style:StyleId} & (
  {basis:'host-visual-review';subjectFit:'checked';styleFit:'checked'} | {basis:'fixture-identity-only'}
);
export function styledIllustrationRequest(input:StyledSubject):SceneRequest;
export function acquireStyledIllustration(input:StyledSubject,host?:ImageHost,inspect?:(bytes:Uint8Array,details:{
  basis:RasterBasis;style:StyleId;direction:string;subject:string;origin:IllustrationOrigin;
})=>StyleInspection):Promise<
  {status:'admitted';called:true;style:StyleId;reviewBasis:StyleInspection['basis'];admission:Acquisition} |
  {status:string;called:boolean;style:StyleId;sceneId:string;fallback:string}
>;
export function replayDigest(value:JSONValue):string;
