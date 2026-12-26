import {createMaterialFixture} from './materials.mjs';
import {extractImportFile} from '../../src/import-files.mjs';
import {importHash} from '../../src/import-hash.mjs';
import {MATERIALS_SCHEMA} from '../../src/materials.mjs';
import {createReviewInventory,createReviewRequest,createModelReviewInput} from '../../src/evidence-review.mjs';

export const fixtureHuman={id:'fixture-human',kind:'human',name:'Fixture human reviewer',basis:'simulated test actor'};
export const fixtureAgent={id:'fixture-agent',kind:'agent',name:'Fixture model reviewer',basis:'simulated test actor'};
export const fixtureTime='2026-12-26T18:00:00.000Z';
export async function createEvidenceFixture(){
 const material=createMaterialFixture(),paper=material.assets[0];
 const extraction=await extractImportFile(new Uint8Array(paper.bytes),{filename:'synthetic-paper.pdf'});
 const materialId='material-paper';
 function requestFor({source=material.source,revision='r1',evidenceMode='fixture',processing={mode:'local-model',providerId:'fixture-provider',decisionId:'fixture-processing-decision'}}={}){
  const inventory=createReviewInventory({documentId:material.documentId,documentRevision:revision,source,cache:material.cache,evidenceMode});
  const manifest={schema:MATERIALS_SCHEMA,documentId:material.documentId,documentRevision:revision,materials:[{id:materialId,target:{kind:'work',recordId:'rivera-2020'},role:'full-text',file:{...paper,bytes:paper.bytes.length},access:'public'}]};
  const end=source.indexOf('\n\n');
  const request=createReviewRequest(inventory,source,{unitId:'paragraph-claim-1',claim:{start:0,end:source.indexOf(' {cite')},context:{start:0,end:end<0?source.length:end},citations:inventory.uses.map(use=>({...use,purpose:'support',materialIds:[materialId]})),materials:manifest,sources:[{materialId,fileId:paper.id,fileRevision:paper.revision,access:'available',extraction:{state:'readable',revision:'sha256:'+importHash(extraction.text),text:extraction.text,pages:[{number:1,start:0,end:extraction.text.length}]}}],processing});
  return {inventory,request,manifest,source};
 }
 const passage='These observations do not establish effects in all populations.';
 const start=extraction.text.indexOf(passage);
 const result={citationUseIds:['use-0-0'],outcome:'qualifies',rationale:'Fixture response: the synthetic paper covers one university sample, not all populations.',inspected:[{materialId,start:0,end:extraction.text.length}],passages:[{materialId,start,end:start+passage.length,quote:passage,pdfPage:1}]};
 return {material,extraction,requestFor,result,...requestFor()};
}

// Only synthetic test context is approved by this fixture helper. A real host
// supplies its own permitted exact claim and audience-authorized/redacted paragraph projection.
export function fixtureInputFor(request,overrides={}){
 return createModelReviewInput(request,{requestKey:request.key,processingDecisionId:request.processing.decisionId,providerId:request.processing.providerId,modelId:'fixture-model',promptVersion:'fixture-prompt-v1',projectionId:'fixture-context-v1',claimText:request.claim.text,contextText:request.context.text,citationUseIds:request.citations.map(use=>use.id),materialIds:request.sources.filter(source=>source.extraction.text!==null).map(source=>source.materialId),...overrides});
}
