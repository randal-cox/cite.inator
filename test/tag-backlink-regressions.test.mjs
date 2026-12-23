import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {parseFragment} from 'parse5';
import {compileCitations,parseDirectives} from '../src/compiler.mjs';
import {compileHTML,compileMarkdown} from '../src/markup.mjs';
import {makeCache} from '../src/records.mjs';
import {annotateMarkers,collectMarkerTags} from '../src/tools.mjs';

const record={id:'work',type:'book',state:'resolved',title:'Synthetic reading',authors:[{family:'Bell'}],issued:[1992]};
const cache=makeCache([record]);
const options={citationStyle:'chicago-author-date'};
const allNodes=node=>[node,...(node.childNodes||[]).flatMap(allNodes)];
const hasPart=(node,name)=>node.attrs?.find(a=>a.name==='data-citation-part')?.value.split(' ').includes(name);
const nodes=(html,name)=>allNodes(parseFragment(html)).filter(node=>hasPart(node,name));

test('quoted per-item tag lists match bare tags across compiler entry points',()=>{
 for(const compile of [compileCitations,compileHTML,compileMarkdown]){
  const expected=compile('A claim {cite work tags:a,b}.\n\n{cite endnote}',cache,options);
  for(const tags of ['a, b','"a,b"','"a, b"','"a, a, b"']){
   const source=`A claim {cite work tags:${tags}}.\n\n{cite endnote}`;
   assert.deepEqual(compile(source,cache,options),expected,tags);
   assert.deepEqual(collectMarkerTags([source],cache),{work:{a:1,b:1}});
  }
 }
 assert.deepEqual(parseDirectives('{cite work tags:"a, b" locator:"p. 4"}')[0].items[0].markerTags,['a','b']);
 assert.deepEqual(compileHTML('<p>{cite work tags:&quot;a, b&quot;}</p>',cache),compileHTML('<p>{cite work tags:a,b}</p>',cache));
});

test('quoted tags retain slug validation and duplicate-option rejection',()=>{
 for(const tags of ['"a b"','""','"a,,b"','"a, "','"A,b"','"a|b"','"a;b"','"a','a"','"a\\"b"','"'+ 'a'.repeat(65)+'"']){
  const result=compileCitations(`{cite work tags:${tags}}`,cache);
  assert(result.diagnostics.some(d=>d.code==='citation-malformed'),tags);
 }
 for(const tail of ['tags:"a" tags:b','tags:a tags:"b"'])assert(compileCitations(`{cite work ${tail}}`,cache).diagnostics.some(d=>d.code==='citation-malformed'));
});

test('annotation and CLI preserve quoted tags and respect code exclusions',()=>{
 const source='Claim {cite work tags:"a, b" cue:"old"}.\n\n`{cite work tags:"ignored"}`';
 const annotated=annotateMarkers(source,cache,{...options,format:'markdown'});
 assert.match(annotated.source,/tags:"a, b"/);assert.match(annotated.source,/`\{cite work tags:"ignored"\}`/);
 assert.equal(annotateMarkers(annotated.source,cache,{...options,format:'markdown'}).source,annotated.source);
 const input={sources:[{source:annotated.source,format:'markdown'}],cache};
 const cli=spawnSync(process.execPath,['scripts/compile.mjs','--collect-tags','--json'],{input:JSON.stringify(input),encoding:'utf8'});
 assert.equal(cli.status,0,cli.stderr);assert.deepEqual(JSON.parse(cli.stdout),{work:{a:1,b:1}});
});

test('backlinks without preceding controls omit the orphan separator',()=>{
 for(const compile of [compileCitations,compileHTML,compileMarkdown])for(const count of [1,2]){
  const output=compile(Array(count).fill('A claim {cite work}.').join(' ')+'\n\n{cite endnote}',cache,options);
  assert.equal(nodes(output.html,'backlink-separator').length,0);
  const backlinks=nodes(output.html,'backlinks');assert.equal(backlinks.length,1);
  assert.equal(allNodes(backlinks[0]).filter(node=>node.tagName==='a').length,count);
 }
});

test('access links and trailing inspect controls retain their separator',()=>{
 for(const variant of [
  {cache:makeCache([{...record,identifiers:[{scheme:'doi',value:'10.1234/reading'}]}]),options},
  {cache,options:{...options,inspectAppearance:'icon',inspectPlacement:'after'}}
 ]){
  const result=compileCitations('A claim {cite work}.\n\n{cite endnote}',variant.cache,variant.options);
  const actions=nodes(result.html,'note-actions')[0];
  assert.equal(nodes(result.html,'backlink-separator').length,1);
  const preceding=actions.childNodes.filter(n=>n.tagName);assert(hasPart(preceding.at(-1),'backlinks'));assert(preceding.length>=2);
 }
 const leading=compileCitations('A claim {cite work}.\n\n{cite endnote}',cache,{...options,inspectAppearance:'icon',inspectPlacement:'before'});
 assert.equal(nodes(leading.html,'backlink-separator').length,0);
 const list=compileCitations('{cite list work}',cache,options);assert.equal(nodes(list.html,'backlinks').length,0);assert.equal(nodes(list.html,'backlink-separator').length,0);
});
