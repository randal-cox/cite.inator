import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createCSLFormatter} from '../src/csl-formatter.mjs';
import {createSourceRecord} from '../src/source-fields.mjs';
const styleXML=await readFile(new URL('../fixtures/csl/synthetic.csl',import.meta.url),'utf8'),localeXML=[await readFile(new URL('../fixtures/csl/en-US.xml',import.meta.url),'utf8')];
const formatter=await createCSLFormatter({styleXML,localeXML});
const source=(id,type='webpage',title='Synthetic '+id)=>createSourceRecord({type,title,...(type==='communication'?{person:'Example, Mira'}:{person:'Rivera, Ana'}),date:'2027',...(type==='webpage'?{url:'https://example.org/'+id}:{})},{recordId:id});
const citation=(...ids)=>({items:ids.map(recordId=>({recordId}))});

test('CSL formats a whole document and keeps cluster membership, source roles and time data',()=>{
 const records=[source('chat','communication',''),source('web'),source('video','video')],original=structuredClone(records);
 const result=formatter.format({records,citations:[citation('chat'),{items:[{recordId:'video',time:{startSeconds:133,endSeconds:148}},{recordId:'web'}]}]});
 assert.match(result.citations[0].text,/personal communication/);assert.match(result.citations[1].text,/02:13–02:28/);assert.equal((result.citations[1].text.match(/\(/g)||[]).length,1);assert.deepEqual(result.citations[1].items,[{recordId:'video',time:{startSeconds:133,endSeconds:148}},{recordId:'web'}]);assert(!result.bibliography.some(entry=>entry.recordId==='chat'));assert.deepEqual(result.omittedRecordIds,['chat']);assert.deepEqual(records,original);
 const web=result.bibliography.find(entry=>entry.recordId==='web');assert(web.runs.some(run=>run.looks.includes('italic')));assert(web.runs.some(run=>run.href==='https://example.org/web'));
});
test('CSL year disambiguation is document-wide and input citation order is preserved',()=>{
 const records=[source('later','webpage','Zebra'),source('earlier','webpage','Alpha')];
 const result=formatter.format({records,citations:[citation('later'),citation('earlier'),citation('later','earlier')]});
 assert.notEqual(result.citations[0].text,result.citations[1].text);assert.match(result.citations[0].text,/2027,? b/);assert.match(result.citations[1].text,/2027,? a/);assert.deepEqual(result.citations[2].items.map(item=>item.recordId),['later','earlier']);assert.deepEqual(result.bibliography.map(entry=>entry.recordId),['earlier','later']);
});
test('CSL retains uncited bibliography entries without fabricating a citation',()=>{
 const result=formatter.format({records:[source('web')],uncited:['web']});assert.deepEqual(result.citations,[]);assert.equal(result.bibliography[0].recordId,'web');assert.throws(()=>formatter.format({records:[],uncited:['missing']}),/Unknown uncited/);
});
test('CSL rejects unknown, unresolved, duplicate and unsupported citation inputs explicitly',()=>{
 const record=source('web');assert.throws(()=>formatter.format({records:[record],citations:[citation('missing')]}),/Unknown citation/);assert.throws(()=>formatter.format({records:[record,record]}),/Duplicate record ID/);assert.throws(()=>formatter.format({records:[{id:'missing',state:'unresolved',original:'Unknown source'}]}),/Resolve or review/);
 for(const item of [{recordId:'web',form:''},{recordId:'web',form:null},{recordId:'web',form:'narrative'},{recordId:'web',label:'Override'},{recordId:'web',time:'00:20'},{recordId:'web',locatorKind:'page'}])assert.throws(()=>formatter.format({records:[record],citations:[{items:[item]}]}),TypeError);
 assert.throws(()=>formatter.format({records:[],citations:[{items:[]}]}),/items/);
 const video=source('video','video');assert.throws(()=>formatter.format({records:[video],citations:[{items:[{recordId:'video',time:'00:20',locator:'5'}]}]}),/not both/);
 assert.throws(()=>formatter.format({records:[video],citations:[{items:[{recordId:'video',time:{startSeconds:20,endSeconds:10}}]}]}),/valid source time/);
});
test('CSL requires complete caller-owned XML, rejects malformed/parent styles, and recovers from errors',async()=>{
 await assert.rejects(createCSLFormatter({styleXML,localeXML:[]}),/required CSL locale/);await assert.rejects(createCSLFormatter({styleXML:'not XML',localeXML}),Error);await assert.rejects(createCSLFormatter({styleXML:styleXML.replace('<citation','<citationBROKEN'),localeXML}),Error);
 const parent='<style xmlns="http://purl.org/net/xbiblio/csl" version="1.0"><info><title>Dependent</title><id>https://example.org/dependent</id><link href="https://example.org/parent" rel="independent-parent"/></info></style>';await assert.rejects(createCSLFormatter({styleXML:parent,localeXML}),/independent CSL style/);
 assert.equal(formatter.format({records:[source('web')],citations:[citation('web')]}).citations.length,1);
});
test('CSL yields structured text for hostile titles and reports omitted custom overrides',()=>{
 const record={...source('web','webpage','<script>alert(1)</script> & text'),inlineAuthor:'Custom name'};const result=formatter.format({records:[record],citations:[citation('web')]});assert(result.bibliography[0].runs.every(run=>!run.html));assert.deepEqual(result.diagnostics,[{code:'csl-record-override-not-applied',recordId:'web',fields:['inlineAuthor']}]);assert(result.bibliography[0].runs.some(run=>run.text.includes('alert(1)')));
});

test('CSL rejects contradictory source identities sharing an exact identifier',()=>{
 const first={...source('one'),identifiers:[{scheme:'doi',value:'10.1234/example'}]},second={...source('two'),identifiers:[{scheme:'doi',value:'10.1234/example'}]};
 assert.throws(()=>formatter.format({records:[first,second],citations:[citation('one','two')]}),/Conflicting records/);
});
test('CSL diagnoses custom text/legal references and exposes every omitted cited or listed ID',async()=>{
 const record={...source('web'),citationText:'Custom full reference',legalCitation:'Custom legal citation'};const result=formatter.format({records:[record],citations:[citation('web')]});assert.deepEqual(result.diagnostics[0].fields,['citationText','legalCitation']);
 const noBibliography=await createCSLFormatter({styleXML:styleXML.replace(/<bibliography>[\s\S]*?<\/bibliography>/,''),localeXML});
 const omitted=noBibliography.format({records:[source('web'),source('video','video'),source('unused')],citations:[citation('web')],uncited:['video']});assert.deepEqual(omitted.bibliography,[]);assert.deepEqual(omitted.omittedRecordIds,['web','video']);
});
test('CSL preserves affixes and author selection and enforces its document item bound',()=>{
 const records=[source('web')];const selected=formatter.format({records,citations:[{items:[{recordId:'web',form:'author-only'}]},{items:[{recordId:'web',form:'suppress-author',prefix:'see ',suffix:' for details'}]}]});assert.match(selected.citations[0].text,/Rivera/);assert.doesNotMatch(selected.citations[0].text,/2027/);assert.match(selected.citations[1].text,/see /);assert.match(selected.citations[1].text,/for details/);assert.doesNotMatch(selected.citations[1].text,/Rivera/);
 assert.throws(()=>formatter.format({records,citations:Array.from({length:11},()=>({items:Array.from({length:1000},()=>({recordId:'web'}))}))}),/10000 citation items/);
});
