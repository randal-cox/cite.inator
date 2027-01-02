import test from 'node:test';
import assert from 'node:assert/strict';
import {createSourceRecord,parseSourceTime,sourceDate} from '../src/source-fields.mjs';
import {compileCitations,parseDirectives} from '../src/compiler.mjs';
import {normalizeRecord,toCSL} from '../src/records.mjs';
import {fromCSLJSON} from '../src/csl-json.mjs';
import {exportBibliography} from '../src/bibliography-export.mjs';
const empty=()=>({schema:'citation-inator.cache.v1',records:[]});
const communication='{cite chat type:communication person:"Example, Mira" date:2027-01-01 medium:conversation}';

test('titleless personal communication is a complete source without invented identity',()=>{
 const record=createSourceRecord({type:'communication',person:'Example, Mira',date:'2027-01-01',medium:'conversation'},{recordId:'chat'});
 assert.equal(record.type,'personal_communication');assert.equal(record.state,'resolved');assert.equal(record.title,'');assert.deepEqual(record.identifiers,[]);
 const csl=toCSL(record);assert.equal(csl.type,'personal_communication');assert(!Object.hasOwn(csl,'title'));assert.equal(csl.genre,'conversation');assert(!Object.hasOwn(csl,'medium'));
 const roundTrip=fromCSLJSON(csl,{recordId:'chat'});assert.equal(roundTrip.requiresReview,false);assert.equal(roundTrip.record.title,'');assert.deepEqual(roundTrip.record.authors,record.authors);
 const file=exportBibliography({schema:'citation-inator.cache.v1',records:[record]});assert(!file.diagnostics.some(d=>d.code==='export-incomplete-record'));
});
test('inline source creates a portable record retained after first mention is removed',()=>{
 const input=empty(),result=compileCitations(communication+'\n\nAgain {cite chat}.',input);
 assert.equal(input.records.length,0);assert.equal(result.cache.records.length,1);assert.equal(result.cache.records[0].state,'resolved');
 const reloaded=compileCitations('Again {cite chat}.',JSON.parse(JSON.stringify(result.cache)));
 assert.equal(reloaded.cache.records[0].type,'personal_communication');assert.equal(reloaded.diagnostics.some(d=>d.code==='citation-unresolved'),false);
});
test('creators stay ordered and organization names remain literal',()=>{
 const result=compileCitations('{cite web type:webpage title:"Synthetic page" person:"Example, Mira" organization:"Example Institute" date:2027-01 url:"https://example.org/page" site:"Example site" accessed:2027-01-01}',empty());
 const record=result.cache.records[0];assert.deepEqual(record.authors,[{family:'Example',given:'Mira'},{literal:'Example Institute'}]);assert.deepEqual(record.issued,[2027,1]);assert.deepEqual(toCSL(record).accessed,{'date-parts':[[2027,1,1]]});
 assert.equal(record.containerTitle,'Example site');
});
test('contradictory declarations fail rather than last-one-wins',()=>{
 assert.throws(()=>compileCitations(communication+'\n\n{cite chat date:2027-01-02}',empty()),/Conflicting issued/);
 const result=compileCitations(communication+'\n\n'+communication,empty());assert.equal(result.cache.records.length,1);
});
test('source URL ownership conflicts are not silently merged',()=>{
 const record=createSourceRecord({type:'webpage',title:'Existing page',url:'https://example.org/page'},{recordId:'existing'});
 assert.throws(()=>compileCitations('{cite other type:webpage title:"Other page" url:"https://example.org/page"}',{schema:'citation-inator.cache.v1',records:[record]}),/already belongs/);
});
test('media times are occurrence data, not work identity',()=>{
 const result=compileCitations('{cite talk type:video title:"Synthetic lecture" person:"Example, Mira" date:2027-01-01 url:"https://example.org/talk" time:"02:13–02:28"}\n\n{cite talk time:"04:05"}',empty());
 assert.equal(result.cache.records.length,1);assert.equal(result.cache.records[0].type,'motion_picture');assert(!Object.hasOwn(result.cache.records[0],'time'));
 assert.deepEqual(result.citationDescriptions[0].items[0].time,{startSeconds:133,endSeconds:148});assert.deepEqual(result.citationDescriptions[1].items[0].time,{startSeconds:245});
});
test('times preserve precision and reject reversed, impossible and duplicate locators',()=>{
 assert.deepEqual(parseSourceTime('0.1–1.025'),{startSeconds:.1,endSeconds:1.025,label:'00:00.1–00:01.025'});
 assert.equal(parseSourceTime('1:02:03').startSeconds,3723);
 for(const value of ['1:60','3–2','-1','2–2','00:01–','Infinity'])assert.throws(()=>parseSourceTime(value),undefined,value);
 assert.equal(parseDirectives('{cite talk time:"00:01" locator:"p. 1"}')[0].malformed,true);
});
test('dates and manual source requirements are real type-specific validation',()=>{
 assert.deepEqual(sourceDate('2024-02-29'),[2024,2,29]);assert.throws(()=>sourceDate('2027-02-29'));
 assert.throws(()=>createSourceRecord({type:'communication',date:'2027-01-01'}),/Name the person/);
 assert.throws(()=>createSourceRecord({type:'video'}),/title/);
 assert.throws(()=>createSourceRecord({type:'webpage',title:'A',url:'javascript:alert(1)'}),/HTTPS/);
 assert.equal(normalizeRecord({id:'old-empty',type:'document',state:'resolved'}).state,'unresolved');
});
test('director metadata round-trips as its own creator role',()=>{
 const selected=fromCSLJSON({type:'motion_picture',title:'Synthetic film',director:[{family:'Example',given:'Mira'}],issued:{'date-parts':[[2027]]}},{recordId:'film'});
 assert.equal(selected.requiresReview,false);assert.deepEqual(selected.record.authors,[]);assert.deepEqual(toCSL(selected.record).director,[{family:'Example',given:'Mira'}]);
});

test('dialog staging and authored tags produce the same portable source',async()=>{
 const {prepareSourceCitation}=await import('../src/source-authoring.mjs');
 const input=empty(),staged=prepareSourceCitation({type:'communication',person:'Example, Mira',date:'2027-01-01',medium:'conversation'},input,{recordId:'chat'});
 assert.equal(input.records.length,0);
 const result=compileCitations(staged.source,empty());assert.deepEqual(result.cache.records[0].authors,staged.record.authors);assert.equal(result.cache.records[0].medium,'conversation');
 assert.equal(compileCitations('{cite chat}',staged.cache).cache.records[0].state,'resolved');
 const {writeSourceCitation}=await import('../src/source-authoring.mjs');
 const source=writeSourceCitation({...staged.record,id:'endnote'},{citationKeyword:'ref'});assert(source.startsWith('{ref local:endnote '));
 assert.equal(compileCitations(source,empty(),{citationKeyword:'ref'}).cache.records[0].id,'endnote');
});

test('interleaved literal/person creators preserve authored order',()=>{
 const result=compileCitations('{cite web type:webpage title:"A page" person:"Example, Mira" organization:"Example Institute" person:"Rivera, Ana"}',empty());
 assert.deepEqual(result.cache.records[0].authors,[{family:'Example',given:'Mira'},{literal:'Example Institute'},{family:'Rivera',given:'Ana'}]);
});
test('conflicting declarations through existing aliases share one identity boundary',()=>{
 const record=createSourceRecord({type:'webpage',title:'Existing page',url:'https://example.org/page'},{recordId:'page'});
 assert.throws(()=>compileCitations('{cite page title:"First title"}\n\n{cite url:https://example.org/page title:"Other title"}',{schema:'citation-inator.cache.v1',records:[record]}),/Conflicting title/);
});

test('creator options participate in automatic allocation; new sources cannot overwrite one another',async()=>{
 const {prepareSourceCitation}=await import('../src/source-authoring.mjs');
 const fields={type:'communication',date:'2027-01-01',medium:'conversation'};
 const first=prepareSourceCitation(fields,empty(),{authors:[{family:'Example',given:'Mira'}]});
 const second=prepareSourceCitation(fields,first.cache,{authors:[{family:'Rivera',given:'Ana'}]});
 assert.notEqual(first.record.id,second.record.id);assert.equal(second.cache.records.length,2);assert.equal(second.cache.records[0].authors[0].family,'Example');
});
test('suffix-only people and literal directors survive complete source tags',async()=>{
 const {writeSourceCitation}=await import('../src/source-authoring.mjs');
 for(const person of [{family:'Example',suffix:'Jr.'},{literal:'Example Studio, Inc.'}]){
  const record=normalizeRecord({id:'film',type:'motion_picture',title:'Synthetic film',state:'resolved',authors:[],directors:[person]});
  const result=compileCitations(writeSourceCitation(record),empty());assert.deepEqual(result.cache.records[0].directors,[person]);
 }
 const record=normalizeRecord({id:'chat',type:'personal_communication',state:'resolved',authors:[{family:'Example',suffix:'Jr.'}]});
 assert.deepEqual(compileCitations(writeSourceCitation(record),empty()).cache.records[0].authors,record.authors);
});
test('director export removes internal identity and diagnoses narrower interchange loss',()=>{
 const record=normalizeRecord({id:'film',type:'motion_picture',title:'Synthetic film',state:'resolved',directors:[{family:'Example',given:'Mira',id:'INTERNAL_PERSON',short:'PRIVATE_SHORT'}]});
 assert.deepEqual(toCSL(record).director,[{family:'Example',given:'Mira'}]);
 for(const format of ['bibtex','ris'])assert(exportBibliography({schema:'citation-inator.cache.v1',records:[record]},{format}).diagnostics.some(d=>d.field==='director'));
});
test('rich sources retain their snapshot instead of silently losing fields in a first-use tag',async()=>{
 const {prepareSourceCitation,writeSourceCitation}=await import('../src/source-authoring.mjs');
 const book=normalizeRecord({id:'book',type:'book',title:'Synthetic book',state:'resolved',publisher:'Example Press',edition:'2',identifiers:[{scheme:'isbn',value:'9780029079379'}]});
 assert.throws(()=>writeSourceCitation(book),/saved reference/);
 const record=normalizeRecord({id:'page',type:'webpage',title:'A page',state:'resolved',publisher:'Example Press'});
 assert.throws(()=>writeSourceCitation(record),/publisher/);
 const staged=prepareSourceCitation({type:'webpage',title:'A page'},{schema:'citation-inator.cache.v1',records:[record]},{recordId:'page'});
 assert.equal(staged.source,'{cite page}');assert.equal(staged.cache.records[0].publisher,'Example Press');assert.equal(staged.diagnostics[0].code,'source-reference-snapshot-required');
});

test('reusing equal allocated metadata keeps prior provenance',async()=>{
 const {prepareSourceCitation}=await import('../src/source-authoring.mjs');
 const fields={type:'communication',person:'Example, Mira'};
 const first=prepareSourceCitation(fields,empty()),prior={...first.record,provenance:[{provider:'Earlier curator',note:'Keep this provenance.'}]};
 const repeated=prepareSourceCitation(fields,{schema:'citation-inator.cache.v1',records:[prior]});
 assert.equal(repeated.record.provenance[0].provider,'Earlier curator');assert.equal(repeated.cache.records.length,1);
});
