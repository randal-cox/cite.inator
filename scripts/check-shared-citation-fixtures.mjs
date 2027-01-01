import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
import * as sourceCompiler from '../src/compiler.mjs';
import * as sourceMarkup from '../src/markup.mjs';
import * as sourceTools from '../src/tools.mjs';
import * as sourceImport from '../src/import-api.mjs';
import * as copiedCompiler from '../dist/citation-compiler.mjs';
import * as copiedTools from '../dist/citation-tools.mjs';
import * as copiedImport from '../dist/citation-import.mjs';

const fixture=JSON.parse(await readFile(new URL('../fixtures/shared-citation-compatibility.json',import.meta.url),'utf8'));
assert.equal(fixture.schema,'cite-inator.shared-compatibility-fixtures.v1');
assert.equal(new Set(fixture.cases.map(item=>item.id)).size,fixture.cases.length,'unique case IDs');
const adapters=[
 {name:'source',compiler:sourceCompiler,markup:sourceMarkup,tools:sourceTools,importer:sourceImport},
 {name:'copied bundles',compiler:copiedCompiler,markup:copiedCompiler,tools:copiedTools,importer:copiedImport}
];
const results=[];
for(const adapter of adapters){
 const {compiler,markup,tools}=adapter;
 for(const item of fixture.cases){
  const options={...fixture.options,...item.options};
  const cache=()=>structuredClone(fixture.cache);
  try{
   switch(item.operation){
    case 'equivalent':
     for(const compile of [compiler.compileCitations,markup.compileHTML,markup.compileMarkdown]){
      const expected=compile(item.source,cache(),options);
      assert(!expected.diagnostics.some(d=>d.code==='citation-malformed'),'canonical fixture must parse');
      for(const variant of item.variants)assert.deepEqual(compile(variant,cache(),options),expected);
     }
     break;
    case 'annotate':{
     const result=tools.annotateMarkers(item.source,cache(),options);
     assert.equal(result.source,item.expectedSource);
     if(item.expectedEdits)assert.deepEqual(result.edits,item.expectedEdits);
     let rebuilt=item.source;
     for(const edit of [...result.edits].reverse())rebuilt=rebuilt.slice(0,edit.start)+edit.text+rebuilt.slice(edit.end);
     assert.equal(rebuilt,item.expectedSource,'edits reproduce expected source with UTF-16 offsets');
     assert.equal(tools.annotateMarkers(result.source,cache(),options).changed,false,'second pass is stable');
     break;
    }
    case 'classify':assert.equal(tools.markerKind(item.source,options),item.expectedKind);break;
    case 'identifier':
     assert.equal(tools.formatRecordId(item.recordId,options),item.expectedMinimal);
     assert.equal(tools.formatRecordId(item.recordId,{...options,identifierForm:'explicit'}),item.expectedExplicit);
     assert.equal(tools.markerKind(`{cite ${item.expectedExplicit}}`), 'citation');
     break;
    case 'private':
     for(const compile of [compiler.compileCitations,markup.compileHTML,markup.compileMarkdown]){
      assert(!JSON.stringify(compile(item.source,cache(),options)).includes(item.forbidden),'source-only comment omitted from public result');
     }
     break;
    default:throw new Error('Unknown fixture operation: '+item.operation);
   }
  }catch(error){throw new Error(adapter.name+' / '+item.id+': '+error.message,{cause:error});}
  results.push(adapter.name+'/'+item.id);
 }
}
// New writers use canonical pipes; existing owned-field edits above keep their separators.
let writerRuns=0;
for(const adapter of adapters)for(const item of fixture.writerCases??[]){
 let result;
 if(item.operation==='annotate-new'){
  result=adapter.tools.annotateMarkers(item.source,structuredClone(fixture.cache),fixture.options).source;
  assert.equal(adapter.tools.annotateMarkers(result,structuredClone(fixture.cache),fixture.options).changed,false,item.id+' second pass');
 }else if(item.operation==='import-new'){
  const api=adapter.importer,review=api.createImportReview(item.source,api.matchCitations(api.parseInTextCitations(item.source),structuredClone(fixture.cache.records)));
  const plan=api.planImportEdits(item.source,review,{reviewId:review.reviewId,decisions:[{citationIndex:0,action:'accept',recordIds:item.recordIds}]});
  assert.equal(plan.edits.length,1,item.id+' one reviewed span');
  result=api.applyImportEdits(item.source,plan).source;
 }else throw Error('Unknown writer fixture operation: '+item.operation);
 assert.equal(result,item.expectedSource,adapter.name+' / '+item.id);writerRuns++;
}
// Optional exact owner-code check: no installed Draft dependency or application content.
let draftBlock={status:'not run',reason:'Set CITE_DRAFT_BLOCK to the declared pinned block file.'};
if(process.env.CITE_DRAFT_BLOCK){
 const pin=fixture.draftBlock,source=await readFile(process.env.CITE_DRAFT_BLOCK,'utf8');
 assert.equal(createHash('sha256').update(source).digest('hex'),pin.sha256,'Draft block must match the declared owner pin');
 const captured={},window={DRAFT_WORKS:structuredClone(pin.works),DRAFT_TOPICS:[]};
 window.CMS={registerEditorComponent:block=>{captured[block.id]=block;}};
 vm.runInNewContext(source,{window,CMS:window.CMS},{timeout:1000,filename:pin.path});
 const block=captured.citation;assert(block,'Citation block registered');
 const roundtrip=text=>text.replace(new RegExp(block.pattern.source,'g'),(raw,body)=>block.toBlock(block.fromBlock([raw,body])));
 for(const item of pin.cases){
  const result=roundtrip(item.source);assert.equal(result,item.expectedSource,item.id);
  assert.equal(roundtrip(result),result,item.id+' second pass');
 }
 draftBlock={status:'PASS',commit:pin.commit,cases:pin.cases.length,scope:pin.scope};
}
console.log(JSON.stringify({status:'PASS',node:process.version,fixture:fixture.schema,cases:fixture.cases.length,adapterRuns:results.length,writerCases:fixture.writerCases.length,writerRuns,draftBlock,proposalDecisionsPending:fixture.pendingDecisions.map(item=>item.id)}));
