import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { earthrise } from '../framework-consumer/scenarios.mjs';

export const privateSource = 'PRIVATE-SOURCE-FIXTURE';
export const privateMedia = 'PRIVATE-MANIFEST-FIXTURE';
export const bytes = readFileSync(new URL('../fixtures/observatory.png',import.meta.url)); // synthetic artwork, not a real source photo
const basis = {sha256:createHash('sha256').update(bytes).digest('hex'),width:bytes.readUInt32BE(16),height:bytes.readUInt32BE(20)};
export function syntheticRaster(ingestion='deny') {
  const {brief,draft}=earthrise(basis,'turned');
  brief.title='Synthetic frame and marker positions';
  brief.objective='Check the admitted frame geometry without publishing the raster.';
  brief.task.assumptions=[];
  for (const c of brief.claims) c.text=`Synthetic fixture ${c.id}`;
  brief.sources=[{id:'test-source',status:'checked',label:privateSource,locator:privateSource,revision:'fixture-1',url:'https://example.invalid/PRIVATE-SOURCE-FIXTURE'}];
  for (const c of brief.claims) c.sources=['test-source'];
  const asset={id:'earthrise',kind:'photo',bytes,manifest:{version:1,id:'earthrise',identity:'Synthetic fixture raster',identityEvidence:privateMedia,
    creator:'Fixture author',sourceUrl:'https://example.invalid/PRIVATE-MANIFEST-FIXTURE',bytesUrl:'https://example.invalid/raster.png',attribution:privateMedia,
    mime:'image/png',sha256:basis.sha256,displayRights:{basis:'CC0-1.0',evidenceUrl:'https://example.invalid/fixture',evidence:'Synthetic test record',checkedOn:'2025-01-01'},aiUse:'not-assessed'},
    rights:{display:{status:'allow',evidence:'Synthetic test display'},adaptation:{status:'allow',evidence:'Synthetic test overlay'},modelIngestion:{status:ingestion,...(ingestion==='allow'?{evidence:'Synthetic test raster only'}:{})}}};
  return {brief,draft,assets:[asset]};
}
export const review = r => ({revision:r.artifact.revision,reviewer:'Synthetic fixture host',sourceFit:'checked',pixels:r.outcome==='words'?'not-applicable':'checked',instruction:'checked'});
export const marker = id => `PRIVATE-TEXT-${id}-END`;
