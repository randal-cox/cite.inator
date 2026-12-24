import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {extractImportText} from '../src/import-extraction.mjs';

const prefix='😀 &NotEqualTilde;\r\nBefore ';
const tail=' after';
const marker='{cite work cue:"Bell 1992"}';

test('backslash runs preserve exact protected marker source spans',()=>{
 for(const count of [0,1,2,3,8,31]){
  const run='\\'.repeat(count);
  const ordinary=prefix+run+'x '+marker+tail;
  const escaped=prefix+run+marker+tail;
  const encoded=prefix+'&bsol;'.repeat(count)+'&#123;cite work&#125;'+tail;
  for(const [source,start] of [[ordinary,ordinary.indexOf(marker)],[escaped,prefix.length],[encoded,prefix.length]]){
   for(const format of ['text','markdown','html'])assert.deepEqual(extractImportText(source,{format}).excludedSourceRanges,[{start,end:source.length-tail.length}],`${count} backslashes, ${format}`);
  }
 }
});

test('closing escapes, custom keywords and terminal runs keep their original protection',()=>{
 for(const close of ['\\}','\\\\}','&#92;&#125;']){
  const source=prefix+'{ref work'+close+tail;
  assert.deepEqual(extractImportText(source,{citationKeyword:'ref'}).excludedSourceRanges,[{start:prefix.length,end:source.length-tail.length}]);
 }
 for(const suffix of ['', 'x', ' ']){
  const source=prefix+'\\'.repeat(512)+suffix;
  const result=extractImportText(source);assert.equal(result.text,source);assert.deepEqual(result.excludedSourceRanges,[]);
 }
});

test('long backslash runs do not stall the public importer',()=>{
 // A generous isolated-process budget catches the multi-second regression;
 // stricter 50ms acceptance and scaling are measured separately from CI load.
 const script=String.raw`
 import {partitionImportDocument,analyzeImportDocument} from './src/import-document.mjs';
 const rows=[];
 for(const [name,run] of Object.entries({partitionImportDocument,analyzeImportDocument})){
  run('Text '+'\\'.repeat(4000)+' (Bell 1992).');
  const source='Text '+'\\'.repeat(40000)+' (Bell 1992).',start=performance.now();run(source);rows.push({name,ms:performance.now()-start});
 }
 console.log(JSON.stringify(rows));`;
 const result=spawnSync(process.execPath,['--input-type=module','-e',script],{encoding:'utf8',timeout:8000});
 assert.equal(result.status,0,result.error?.message||result.stderr);
 for(const row of JSON.parse(result.stdout))assert(row.ms<250,`${row.name}: ${row.ms.toFixed(1)}ms exceeds the regression budget`);
});
