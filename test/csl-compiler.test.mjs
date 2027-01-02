import test from 'node:test';import assert from 'node:assert/strict';import {readFile} from 'node:fs/promises';
import {createCSLFormatter} from '../src/csl-formatter.mjs';import {compileCitations,planCitationOccurrences} from '../src/compiler.mjs';import {compileHTML,compileMarkdown} from '../src/markup.mjs';import {createSourceRecord} from '../src/source-fields.mjs';
const styleXML=await readFile(new URL('../fixtures/csl/synthetic.csl',import.meta.url),'utf8'),localeXML=[await readFile(new URL('../fixtures/csl/en-US.xml',import.meta.url),'utf8')],formatter=await createCSLFormatter({styleXML,localeXML});
const empty=()=>({schema:'citation-inator.cache.v1',records:[]});
const chat='{cite chat type:communication person:"Example, Mira" date:2027-01-01}',video='{cite video type:video title:"Synthetic lecture" person:"Rivera, Ana" date:2027 time:"02:13–02:28"}',web='{cite web type:webpage title:"Synthetic webpage" organization:"Example Institute" date:2026 url:"https://example.org/page"}';
test('CSL compiler uses exact whole clusters and never invents an endnote for communication',()=>{
 const result=compileCitations(`${chat}.\n\n${video}.\n\n${web}.\n\nTogether {cite chat; video time:"04:05–04:18"; web}.\n\n{cite endnote}`,empty(),{formatter,namespace:'paper'});
 const index=new Map(result.cache.records.map(record=>[record.id,record]));const expected=formatter.format({records:[...index.values()],citations:[{items:[{recordId:'chat'}]},{items:[{recordId:'video',time:'02:13–02:28'}]},{items:[{recordId:'web'}]},{items:[{recordId:'chat'},{recordId:'video',time:'04:05–04:18'},{recordId:'web'}]}]});
 assert.deepEqual(result.citationDescriptions.map(cluster=>cluster.text),expected.citations.map(c=>c.text));assert(result.html.includes(expected.citations[3].text));assert(!result.html.includes('paper-note-chat'));assert(result.html.includes('id="paper-note-video"'));assert(result.html.includes('id="paper-note-web"'));assert.doesNotMatch(result.html,/Unresolved citation/);assert.deepEqual(result.citationDescriptions[3].items.map(item=>item.recordId),['chat','video','web']);assert.deepEqual(result.citationDescriptions[3].items[1].time,{startSeconds:245,endSeconds:258});
 assert(result.html.includes('data-ci-inspect-label="Inspect reference: (Example, personal communication, 2027)"'));assert.match(result.html,/Inspect sources:<\/span>/);assert.equal((result.html.match(/data-ci-inspect-label/g)||[]).length,3);
});
test('CSL endnote order matches the processor and first-declaration deletion retains metadata',()=>{
 const source='{cite zebra type:webpage title:"Zebra" person:"Rivera, Ana" date:2027}\n\n{cite alpha type:webpage title:"Alpha" person:"Rivera, Ana" date:2027}';const result=compileCitations(source,empty(),{formatter});assert(result.html.indexOf('id="cit-note-alpha"')<result.html.indexOf('id="cit-note-zebra"'));assert.match(result.citationDescriptions[0].text,/2027,? b/);assert.match(result.citationDescriptions[1].text,/2027,? a/);const again=compileCitations('{cite zebra}\n\n{cite alpha}',result.cache,{formatter});assert.deepEqual(again.cache.records,result.cache.records);assert.deepEqual(again.citationDescriptions,result.citationDescriptions);
});
test('CSL structured occurrences expose null for omitted endnotes and retain numeric media ranges',()=>{
 const cache={schema:empty().schema,records:[createSourceRecord({type:'communication',person:'Example, Mira',date:'2027'},{recordId:'chat'}),createSourceRecord({type:'video',title:'Lecture',date:'2027'},{recordId:'video'})]};
 const plan=planCitationOccurrences([{occurrenceId:'one',recordId:'chat'},{occurrenceId:'two',recordId:'video',time:{startSeconds:133,endSeconds:148}}],cache,{namespace:'editor',formatter});assert.equal(plan.occurrences[0].endnoteId,null);assert.match(plan.occurrences[0].label,/personal communication/);assert.deepEqual(plan.occurrences[1].time,{startSeconds:133,endSeconds:148});assert.equal(plan.endnotes.length,1);assert.equal(plan.endnotes[0].recordId,'video');assert.match(plan.occurrences[1].label,/02:13–02:28/);
});
test('CSL reading lists and bibliography-less styles do not create dead fragments',async()=>{
 const compiled=compileCitations(chat+'\n\n{cite list chat}',empty(),{formatter});assert.doesNotMatch(compiled.html,/#cit-note-chat/);assert.match(compiled.html,/No bibliography entries/);
 const noBibliography=await createCSLFormatter({styleXML:styleXML.replace(/<bibliography>[\s\S]*?<\/bibliography>/,''),localeXML});const result=compileCitations(web,empty(),{formatter:noBibliography});assert.doesNotMatch(result.html,/cit-note-web/);assert.match(result.html,/href="https:\/\/example.org\/page"/);
});
test('CSL works through HTML and Markdown adapters and escapes hostile metadata',()=>{
 for(const compile of [compileHTML,compileMarkdown]){const result=compile(`<p>${video}</p>`,empty(),{formatter});assert.match(result.html,/02:13–02:28/);assert.match(result.html,/Synthetic lecture/);}
 const result=compileCitations('{cite bad type:webpage title:"<img src=x onerror=alert(1)>" date:2027}',empty(),{formatter});assert.doesNotMatch(result.html,/<img src=x/);assert.match(result.html,/&lt;img/);
});
test('CSL explicitly rejects unsupported forms, layouts and legacy style overrides',async()=>{
 const cache=compileCitations(web,empty()).cache;for(const options of [{citationStyle:'apa'},{suffixScope:'cache'},{reprintYear:'original'}])assert.throws(()=>compileCitations('{cite web}',cache,{formatter,...options}),/owns style/);
 for(const fields of ['form:narrative','form:suppress-year','label:"Custom"'])assert.throws(()=>compileCitations('{cite web '+fields+'}',cache,{formatter}),/supports|supported/);
 const smallCaps=await createCSLFormatter({styleXML:styleXML.replace('font-style="italic"','font-variant="small-caps"'),localeXML});assert.throws(()=>compileCitations('{cite web}',cache,{formatter:smallCaps}),/layout needs formatting/);
 const noteStyle=await createCSLFormatter({styleXML:styleXML.replace('class="in-text"','class="note"'),localeXML});assert.throws(()=>compileCitations('{cite web}',cache,{formatter:noteStyle}),/in-text CSL styles/);
});

test('CSL listed occurrence exports never point at omitted bibliography targets',async()=>{
 for(const selected of [formatter,await createCSLFormatter({styleXML:styleXML.replace(/<bibliography>[\s\S]*?<\/bibliography>/,''),localeXML})]){
  const result=compileCitations(chat+'\n\n'+web+'\n\n{cite nocite chat; web}\n\n{cite endnote}',empty(),{formatter:selected});
  for(const occurrence of result.occurrences.filter(item=>item.kind==='listed'))assert(result.html.includes('id="'+occurrence.anchorId+'"'));
  assert(!result.occurrences.some(item=>item.kind==='listed'&&item.recordId==='chat'));
 }
});

test('CSL audio ranges share one source and remain occurrence metadata',()=>{
 const result=compileCitations('{cite recording type:audio title:"Synthetic interview" person:"Example, Mira" date:2027 time:"00:10–00:20"}\n\n{cite recording time:"01:00"}',empty(),{formatter});assert.equal(result.cache.records.length,1);assert.equal(result.cache.records[0].type,'song');assert.deepEqual(result.citationDescriptions.map(c=>c.items[0].time),[{startSeconds:10,endSeconds:20},{startSeconds:60}]);assert.match(result.citationDescriptions[0].text,/00:10–00:20/);assert.match(result.citationDescriptions[1].text,/01:00/);
});

test('CSL bridge rejects empty source previews and legacy new-kind fallback requests review',()=>{
 const cache=compileCitations(chat,empty()).cache;const invalid={style:formatter.style,format(input){const result=formatter.format(input);result.sourcePreviews[0]={recordId:'chat',text:'',runs:[]};return result;}};assert.throws(()=>compileCitations('{cite chat}',cache,{formatter:invalid}),/omitted a source preview/);
 const fallback=compileCitations(chat,empty());assert(fallback.diagnostics.some(item=>item.code==='citation-source-formatting-review-required'));assert.doesNotMatch(fallback.html,/Unresolved citation/);assert.match(fallback.html,/Personal communication/);assert(!compileCitations(chat,empty(),{formatter}).diagnostics.some(item=>item.code==='citation-source-formatting-review-required'));
});
