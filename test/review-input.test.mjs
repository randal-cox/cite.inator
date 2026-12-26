import test from 'node:test';
import assert from 'node:assert/strict';
import {createModelReviewInput,recordAssessment} from '../src/evidence-review.mjs';
import {createEvidenceFixture,fixtureInputFor,fixtureAgent as reviewer,fixtureTime as at} from './fixtures/evidence-review.mjs';
const fixture=await createEvidenceFixture();
const executionFor=(request,input)=>({id:'fixture-run',requestKey:request.key,inputKey:input.key,providerId:input.providerId,modelId:input.modelId,promptVersion:input.promptVersion,evidenceMode:'fixture'});

test('model messages use only explicitly projected context and selected source text',()=>{
 const source=fixture.source.replace('{cite rivera-2020}','{cite rivera-2020 | comment:"PRIVATE_EDITOR_NOTE"}');
 const raw=fixture.requestFor({source});assert(raw.request.context.text.includes('PRIVATE_EDITOR_NOTE'));
 const input=fixtureInputFor(raw.request,{contextText:'The projected paragraph cites use-0-0.'});
 const message=JSON.parse(input.messages[1].content);
 assert.equal(message.context,'The projected paragraph cites use-0-0.');assert.equal(message.claim,raw.request.claim.text);
 assert(!JSON.stringify(input).includes('PRIVATE_EDITOR_NOTE'));
 assert.deepEqual(Object.keys(message),['claim','context','citations','sources']);
 assert.deepEqual(message.citations,[{id:'use-0-0',purpose:'support',materialIds:['material-paper']}]);
 assert.equal(message.sources[0].text,fixture.extraction.text);assert.equal(message.sources[0].fileRevision,fixture.request.sources[0].fileRevision);
 for(const key of ['href','label','actor','documentId','recordId','sourceHash'])assert(!Object.hasOwn(message.sources[0],key));
 const finding=recordAssessment(raw.request,fixture.result,{id:'a',reviewer,at,modelInput:input,execution:executionFor(raw.request,input)});
 assert.equal(finding.execution.inputKey,input.key);assert(!Object.hasOwn(finding.execution,'messages'));
});

test('input requires exact request, host processing decision, provider and explicit text selection',()=>{
 assert.throws(()=>createModelReviewInput(fixture.request),/processing decision/);
 for(const overrides of [{requestKey:'old'},{processingDecisionId:'unapproved'},{providerId:'another-provider'}])assert.throws(()=>fixtureInputFor(fixture.request,overrides),/processing decision/);
 for(const overrides of [{claimText:undefined},{contextText:undefined},{projectionId:undefined},{materialIds:undefined},{citationUseIds:undefined}])assert.throws(()=>fixtureInputFor(fixture.request,overrides));
 assert.throws(()=>fixtureInputFor(fixture.request,{materialIds:['unknown']}),/unavailable source/);
 assert.throws(()=>fixtureInputFor(fixture.request,{citationUseIds:['unknown']}),/unknown citation/);
});

test('messages for a human-only request cannot become a model job implicitly',()=>{
 const human=fixture.requestFor({processing:{mode:'human',decisionId:'human-review-only'}});
 assert.throws(()=>fixtureInputFor(human.request),/processing decision/);
});

test('a disclosure projection cannot substitute a weaker claim for the captured claim',()=>{
 assert.throws(()=>fixtureInputFor(fixture.request,{claimText:'The result applies to this sample.'}),/exact captured claim/);
});

test('an assessment cannot claim inspection of text not sent in its exact model input',()=>{
 const input=fixtureInputFor(fixture.request,{materialIds:[]});
 assert.throws(()=>recordAssessment(fixture.request,fixture.result,{id:'unseen',reviewer,at,modelInput:input,execution:executionFor(fixture.request,input)}),/unavailable source/);
 const noUses=fixtureInputFor(fixture.request,{materialIds:[],citationUseIds:[]});
 assert.throws(()=>recordAssessment(fixture.request,{...fixture.result,inspected:[],passages:[],outcome:'insufficient-material'},{id:'unselected',reviewer,at,modelInput:noUses,execution:executionFor(fixture.request,noUses)}),/another citation use/);
});

test('changed projections, model IDs and prompts cannot be rebound to an existing execution',()=>{
 const input=fixtureInputFor(fixture.request),other=fixtureInputFor(fixture.request,{contextText:'Another authorized projection.'});assert.notEqual(input.key,other.key);
 const execution=executionFor(fixture.request,input);
 for(const options of [{modelInput:other,execution},{modelInput:input,execution:{...execution,modelId:'another-model'}},{modelInput:input,execution:{...execution,promptVersion:'another-prompt'}}])assert.throws(()=>recordAssessment(fixture.request,fixture.result,{id:'wrong-input',reviewer,at,...options}),/execution/);
 const changed=structuredClone(input);changed.messages[1].content='Changed after capture';
 assert.throws(()=>recordAssessment(fixture.request,fixture.result,{id:'mutated-input',reviewer,at,modelInput:changed,execution}),/changed after capture/);
});

test('input construction snapshots host selections and keeps multiline projected text',()=>{
 const materialIds=['material-paper'],citationUseIds=['use-0-0'];
 const input=fixtureInputFor(fixture.request,{materialIds,citationUseIds,contextText:'First projected line.\nSecond projected line.'});
 materialIds.length=0;citationUseIds.length=0;
 assert.deepEqual(input.materialIds,['material-paper']);assert.deepEqual(input.citationUseIds,['use-0-0']);assert.match(JSON.parse(input.messages[1].content).context,/\n/);
});
