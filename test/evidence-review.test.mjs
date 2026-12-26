import test from 'node:test';
import assert from 'node:assert/strict';
import {createReviewInventory,createReviewRequest,recordAssessment,recordResolution,recordHumanDecision,reviewCoverage,recordCitationSignoff,citationSignoffStatus} from '../src/evidence-review.mjs';
import {fixtureHuman as human,fixtureAgent as agent,fixtureTime as at,createEvidenceFixture,fixtureInputFor} from './fixtures/evidence-review.mjs';
const fixture=await createEvidenceFixture();
const execution={id:'fixture-run',providerId:'fixture-provider',modelId:'fixture-model',promptVersion:'fixture-prompt-v1',evidenceMode:'fixture'};
const assess=(request,result=fixture.result,id='assessment-1',reviewer=agent)=>{const modelInput=reviewer.kind==='agent'?fixtureInputFor(request):undefined;return recordAssessment(request,result,{id,reviewer,at,...(modelInput?{modelInput,execution:{...execution,requestKey:request.key,inputKey:modelInput.key}}:{})});};
const decide=(request,assessment,options={})=>recordHumanDecision(request,{id:'decision-1',action:'accept',statement:'Fixture only: I reviewed this citation use.',assessmentIds:[assessment.id],at,...options},{reviewer:human,assessments:[assessment]});

test('canonical inventory cannot be completed with missing units or model agreement alone',()=>{
 const {inventory,request}=fixture;
 assert.equal(inventory.uses.length,1);
 assert.equal(reviewCoverage(inventory,{responsibleActorId:human.id}).ready,false);
 const finding=assess(request,{...fixture.result,outcome:'supports'});
 const state=reviewCoverage(inventory,{requests:[request],assessments:[finding],responsibleActorId:human.id});
 assert.equal(state.ready,false);assert.equal(state.rows[0].state,'unreviewed');
 assert.throws(()=>recordHumanDecision(request,{id:'d',action:'accept',statement:'model approves',assessmentIds:[finding.id],at},{reviewer:agent,assessments:[finding]}),/human/);
});

test('claims, exact file/extraction revisions, quoted passages and coverage remain connected',()=>{
 const finding=assess(fixture.request);
 assert.equal(finding.passages[0].fileRevision,fixture.material.assets[0].revision);
 assert.equal(finding.passages[0].extractionRevision,fixture.request.sources[0].extraction.revision);
 assert.equal(finding.passages[0].pdfPage,1);assert(!Object.hasOwn(finding.passages[0],'pageLabel'));
 assert.throws(()=>assess(fixture.request,{...fixture.result,passages:[{...fixture.result.passages[0],quote:'Invented quotation'}]}),/Quoted/);
 assert.throws(()=>assess(fixture.request,{...fixture.result,inspected:[]}),/coverage/);
 assert.throws(()=>assess(fixture.request,{...fixture.result,passages:[{...fixture.result.passages[0],pdfPage:2}]}),/page locator/);
 assert.throws(()=>assess(fixture.request,{...fixture.result,outcome:'not-located',passages:[],inspected:[]}),/inspected/);
});

test('result text cannot choose its actor, execution provenance or responsibility role',()=>{
 const finding=assess(fixture.request,{...fixture.result,actor:human,execution:{id:'pretend'}});
 assert.equal(finding.actor.kind,'agent');assert.equal(finding.execution.id,'fixture-run');
 assert.throws(()=>recordAssessment(fixture.request,fixture.result,{id:'x',reviewer:agent,at,modelInput:fixtureInputFor(fixture.request),execution:{...execution,requestKey:fixture.request.key,inputKey:fixtureInputFor(fixture.request).key,evidenceMode:'live'}}),/execution/);
 assert.throws(()=>recordAssessment(fixture.request,fixture.result,{id:'x',reviewer:human,at,execution}),/human assessment/);
});

test('a human can record reasoned disagreement without erasing the independent assessment',()=>{
 const finding=assess(fixture.request),decision=decide(fixture.request,finding);
 const state={requests:[fixture.request],assessments:[finding],decisions:[decision],responsibleActorId:human.id};
 assert.equal(reviewCoverage(fixture.inventory,state).rows[0].state,'unresolved');
 const resolution=recordResolution(fixture.request,finding,{id:'resolution-1',action:'disagreed',reason:'Fixture reasoning by the responsible human.',at},{reviewer:human});
 const ready=reviewCoverage(fixture.inventory,{...state,resolutions:[resolution]});assert(ready.ready);assert.equal(finding.outcome,'qualifies');
 const reopened=recordResolution(fixture.request,finding,{id:'resolution-2',action:'deferred',reason:'Reopened for another reading.',at},{reviewer:human});
 assert(!reviewCoverage(fixture.inventory,{...state,resolutions:[resolution,reopened]}).ready);
});

test('repair requires a fresh assessment and human decision for the changed manuscript',()=>{
 const old=assess(fixture.request);
 const repaired=fixture.requestFor({source:fixture.source.replace('applies to all populations','was observed in one university sample'),revision:'r2'});
 const repair=recordResolution(fixture.request,old,{id:'repair',action:'revised',reason:'Narrowed the population claim.',at,afterRequest:repaired.request,contributionId:'host-edit-1'},{reviewer:human});
 assert.equal(repair.afterRequestKey,repaired.request.key);assert.equal(repair.contributionId,'host-edit-1');
 const stale=reviewCoverage(repaired.inventory,{requests:[repaired.request],assessments:[old],resolutions:[repair],decisions:[decide(fixture.request,old)],responsibleActorId:human.id});
 assert(!stale.ready);assert.deepEqual(stale.staleAssessmentIds,[old.id]);
 const support=assess(repaired.request,{...fixture.result,outcome:'supports',rationale:'Fixture human assessment: the narrower claim matches the sampled population.'},'human-assessment',human);
 const decision=decide(repaired.request,support),state={requests:[repaired.request],assessments:[old,support],resolutions:[repair],decisions:[decision]};
 const final=recordCitationSignoff(repaired.inventory,state,{id:'signoff',statement:'Fixture only: I take responsibility for these current citation uses.',at},{reviewer:human});
 assert.equal(final.documentRevision,'r2');assert.equal(final.evidenceMode,'fixture');assert.equal(final.decisions[0].requestKey,repaired.request.key);assert.equal(final.actor.kind,'human');
 assert.throws(()=>recordCitationSignoff(fixture.inventory,state,{id:'old',statement:'Wrong version',at},{reviewer:human}),/inventory/);
});

test('withdrawals, conflicting decision heads and another signer cannot silently approve a unit',()=>{
 const finding=assess(fixture.request,{...fixture.result,outcome:'supports'}),first=decide(fixture.request,finding);
 const withdrawal=decide(fixture.request,finding,{id:'withdrawal',action:'withdraw',previous:first});
 const state={requests:[fixture.request],assessments:[finding],responsibleActorId:human.id};
 assert.equal(reviewCoverage(fixture.inventory,{...state,decisions:[first,withdrawal]}).rows[0].state,'withdrawn');
 const parallel=decide(fixture.request,finding,{id:'parallel'});
 assert.equal(reviewCoverage(fixture.inventory,{...state,decisions:[first,parallel]}).rows[0].state,'conflicting-decisions');
 assert(!reviewCoverage(fixture.inventory,{...state,decisions:[first],responsibleActorId:'someone-else'}).ready);
 assert.throws(()=>recordHumanDecision(fixture.request,{id:'other',action:'withdraw',statement:'Not my sign-off',assessmentIds:[finding.id],previous:first,at},{reviewer:{...human,id:'someone-else'},assessments:[finding]}),/another reviewer/);
});

test('mutated records fail while JSON object-key order does not change identity',()=>{
 const changed=structuredClone(fixture.request);changed.claim.text='Changed after capture';
 assert.throws(()=>assess(changed),/changed after capture/);
 const reordered=Object.fromEntries(Object.entries(fixture.request).reverse());assert.equal(assess(reordered).requestKey,fixture.request.key);
 const result=structuredClone(fixture.result),finding=assess(fixture.request,result);result.passages[0].quote='Changed later';
 assert.notEqual(finding.passages[0].quote,result.passages[0].quote);
});

test('new citations, malformed citations and changed reference metadata cannot inherit completion',()=>{
 const source=fixture.source+'\n\nAnother claim {cite rivera-2020}.';
 const larger=createReviewInventory({documentId:'manuscript-17',documentRevision:'r2',source,cache:fixture.material.cache});assert.equal(larger.uses.length,2);
 assert.throws(()=>reviewCoverage(larger,{requests:[fixture.request],responsibleActorId:human.id}),/inventory/);
 const broken=createReviewInventory({documentId:'manuscript-17',documentRevision:'r2',source:'{cite rivera-2020',cache:fixture.material.cache});
 assert(broken.problems.includes('citation-malformed'));assert(!reviewCoverage(broken,{responsibleActorId:human.id}).ready);
 const changedCache=structuredClone(fixture.material.cache);changedCache.records[0].title='Changed identity metadata';
 const changed=createReviewInventory({documentId:'manuscript-17',documentRevision:'r1',source:fixture.source,cache:changedCache});assert.notEqual(changed.key,fixture.inventory.key);
});

test('readable files and incomplete/not-located outcomes never manufacture support',()=>{
 assert.throws(()=>assess(fixture.request,{...fixture.result,outcome:'supports',passages:[]}),/passage/);
 const noEvidence=assess(fixture.request,{citationUseIds:['use-0-0'],outcome:'insufficient-material',rationale:'Only a limited working copy is available.',passages:[],inspected:[]});
 assert.equal(noEvidence.outcome,'insufficient-material');
 const decision=decide(fixture.request,noEvidence);
 assert(!reviewCoverage(fixture.inventory,{requests:[fixture.request],assessments:[noEvidence],decisions:[decision],responsibleActorId:human.id}).ready);
});

test('a canonical citation cannot be attached to an unrelated paragraph context',()=>{
 const source=fixture.source+'\n\nAn unrelated uncited sentence.';
 const inventory=createReviewInventory({documentId:'manuscript-17',documentRevision:'r2',source,cache:fixture.material.cache});
 const start=source.lastIndexOf('An unrelated'),manifest={...fixture.manifest,documentRevision:'r2'};
 assert.throws(()=>createReviewRequest(inventory,source,{unitId:'wrong-paragraph',claim:{start,end:source.length},context:{start,end:source.length},citations:inventory.uses.map(use=>({...use,purpose:'support',materialIds:['material-paper']})),materials:manifest,sources:fixture.request.sources,processing:fixture.request.processing}),/outside this review context/);
 const withCode='`{cite rivera-2020}`\n\nThe result {cite rivera-2020}.';
 const mapped=createReviewInventory({documentId:'m',documentRevision:'r1',source:withCode,cache:fixture.material.cache});
 assert.equal(mapped.uses.length,1);assert.equal(mapped.uses[0].sourceRange.start,withCode.lastIndexOf('{cite'));
});

test('a denied or uninspected second cited work cannot inherit the first work judgment',()=>{
 const source='A grouped claim {cite rivera-2020; other-2021}.',cache=structuredClone(fixture.material.cache);
 cache.records.push({...cache.records[0],id:'other-2021',title:'Another synthetic work',issued:[2021]});
 const inventory=createReviewInventory({documentId:'manuscript-17',documentRevision:'r2',source,cache});
 const other={...fixture.manifest.materials[0],id:'material-other',target:{kind:'work',recordId:'other-2021'},file:{...fixture.manifest.materials[0].file,id:'other-file'}};
 const materials={...fixture.manifest,documentRevision:'r2',materials:[...fixture.manifest.materials,other]};
 const sources=[...fixture.request.sources,{materialId:'material-other',fileId:'other-file',fileRevision:other.file.revision,access:'denied',extraction:{state:'failed',text:null}}];
 const request=createReviewRequest(inventory,source,{unitId:'group',claim:{start:0,end:source.indexOf(' {cite')},context:{start:0,end:source.length},citations:inventory.uses.map((use,index)=>({...use,purpose:'support',materialIds:[index?'material-other':'material-paper']})),materials,sources,processing:fixture.request.processing});
 const finding=assess(request,{...fixture.result,citationUseIds:inventory.uses.map(item=>item.id),outcome:'supports'}),decision=decide(request,finding);
 assert.deepEqual(finding.coveredUseIds,['use-0-0']);
 const state={requests:[request],assessments:[finding],decisions:[decision],responsibleActorId:human.id};
 assert.equal(reviewCoverage(inventory,state).rows[0].state,'unassessed-citations');assert(!reviewCoverage(inventory,state).ready);
 assert.throws(()=>recordCitationSignoff(inventory,state,{id:'invalid',statement:'Not actually complete',at},{reviewer:human}),/incomplete/);
});

test('manuscript-context material does not establish inspection of a separately cited work',()=>{
 const materials=structuredClone(fixture.manifest);materials.materials[0].target={kind:'document'};
 const request=createReviewRequest(fixture.inventory,fixture.source,{unitId:'context-only',claim:fixture.request.claim,context:fixture.request.context,citations:fixture.request.citations,materials,sources:fixture.request.sources,processing:fixture.request.processing});
 const finding=assess(request,{...fixture.result,outcome:'supports'}),decision=decide(request,finding);
 assert.deepEqual(finding.coveredUseIds,[]);
 assert(!reviewCoverage(fixture.inventory,{requests:[request],assessments:[finding],decisions:[decision],responsibleActorId:human.id}).ready);
});

test('a late execution result cannot be rebound to the repaired request',()=>{
 const after=fixture.requestFor({source:fixture.source.replace('applies to all populations','was observed in one university sample'),revision:'r2'});
 assert.throws(()=>recordAssessment(after.request,fixture.result,{id:'late',reviewer:agent,at,modelInput:fixtureInputFor(after.request),execution:{...execution,requestKey:fixture.request.key,inputKey:fixtureInputFor(after.request).key}}),/execution/);
 const finding=assess(after.request);assert.equal(finding.execution.requestKey,after.request.key);
});

test('bibliography-only uses remain mapped and can be reviewed as further reading',()=>{
 const source='{cite nocite rivera-2020}\n\n{cite endnote}';
 const inventory=createReviewInventory({documentId:'manuscript-17',documentRevision:'r2',source,cache:fixture.material.cache});
 assert.equal(inventory.uses.length,1);assert.equal(inventory.uses[0].kind,'listed');assert.equal(inventory.uses[0].sourceRange.start,0);
 const request=createReviewRequest(inventory,source,{unitId:'further-reading',claim:{start:0,end:inventory.uses[0].sourceRange.end},context:{start:0,end:inventory.uses[0].sourceRange.end},citations:inventory.uses.map(use=>({...use,purpose:'further-reading',materialIds:['material-paper']})),materials:{...fixture.manifest,documentRevision:'r2'},sources:fixture.request.sources,processing:fixture.request.processing});
 const finding=assess(request,{...fixture.result,citationUseIds:[inventory.uses[0].id],outcome:'supports',rationale:'Fixture human assessment: suitable further reading, no paragraph support inferred.'},'reading-assessment',human);
 assert.equal(reviewCoverage(inventory,{requests:[request],assessments:[finding],decisions:[decide(request,finding)],responsibleActorId:human.id}).ready,true);
});

test('unknown exact HTML source mappings fail closed instead of assigning another occurrence',()=>{
 const source='<p>{cite rivera-2020 | cue:&quot;Rivera 2020&quot;}</p>';
 const inventory=createReviewInventory({documentId:'manuscript-17',documentRevision:'r2',source,cache:fixture.material.cache,format:'html'});
 assert.equal(inventory.uses.length,1);assert(inventory.problems.includes('citation-source-map-incomplete'));assert.equal(inventory.uses[0].sourceRange,null);
 assert(!reviewCoverage(inventory,{responsibleActorId:human.id}).ready);
});

test('source file mismatches, impossible timestamps and absent assessment references fail',()=>{
 const sources=structuredClone(fixture.request.sources);sources[0].fileRevision='different';
 assert.throws(()=>createReviewRequest(fixture.inventory,fixture.source,{unitId:'wrong-extraction',claim:fixture.request.claim,context:fixture.request.context,citations:fixture.request.citations,materials:fixture.manifest,sources,processing:fixture.request.processing}),/another file revision/);
 assert.throws(()=>recordAssessment(fixture.request,fixture.result,{id:'date',reviewer:human,at:'2026-02-30T00:00:00.000Z'}),/timestamp/);
 assert.throws(()=>recordHumanDecision(fixture.request,{id:'missing',action:'accept',statement:'Missing evidence',assessmentIds:['missing'],at},{reviewer:human,assessments:[]}),/missing or stale/);
});


test('a saved signoff is historical after withdrawal or a reopened concern',()=>{
 const finding=assess(fixture.request,{...fixture.result,outcome:'supports'}),decision=decide(fixture.request,finding);
 const state={requests:[fixture.request],assessments:[finding],decisions:[decision]};
 const signoff=recordCitationSignoff(fixture.inventory,state,{id:'signoff',statement:'Fixture responsibility',at},{reviewer:human});
 assert(citationSignoffStatus(signoff,fixture.inventory,state).current);
 const withdrawal=decide(fixture.request,finding,{id:'withdrawn',action:'withdraw',previous:decision});
 assert.equal(citationSignoffStatus(signoff,fixture.inventory,{...state,decisions:[decision,withdrawal]}).reason,'review-incomplete');
 const newConcern=assess(fixture.request,fixture.result,'new-concern');
 assert.equal(citationSignoffStatus(signoff,fixture.inventory,{...state,assessments:[finding,newConcern]}).reason,'review-incomplete');
 const resolution=recordResolution(fixture.request,newConcern,{id:'resolved',action:'disagreed',reason:'New human reasoning',at},{reviewer:human});
 assert.equal(citationSignoffStatus(signoff,fixture.inventory,{...state,assessments:[finding,newConcern],resolutions:[resolution]}).reason,'review-state-changed');
});
