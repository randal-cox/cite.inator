import test from 'node:test';
import assert from 'node:assert/strict';
import {parseFragment} from 'parse5';
import {MATERIALS_SCHEMA,normalizeMaterialManifest,projectMaterialManifest,createMaterialView} from '../src/materials.mjs';
const revision='sha256:'+'a'.repeat(64);
const paper=()=>({id:'material-paper',target:{kind:'work',recordId:'rivera-2020'},role:'full-text',file:{id:'paper',revision,label:'Accepted manuscript',mediaType:'application/pdf',bytes:100,href:'/materials/paper.pdf',versionLabel:'Accepted manuscript'},access:'public'});
const manifest=()=>({schema:MATERIALS_SCHEMA,documentId:'manuscript-17',documentRevision:'r12',materials:[paper()]});
const binding=()=>({id:'material-paper',target:{kind:'work',recordId:'rivera-2020'},role:'full-text',asset:{id:'paper',revision}});
const nodes=node=>[node,...(node.childNodes||[]).flatMap(nodes)];
const attr=(node,key)=>node.attrs?.find(item=>item.name===key)?.value;

test('material view renders the exact same IDs/revisions as its safe JSON projection',()=>{
 const input=manifest();input.materials.push({...paper(),id:'material-data',role:'supplement',file:{...paper().file,id:'data',label:'Measurements',mediaType:'text/csv',href:'https://files.example.org/data.csv'}});
 const saved=structuredClone(input),view=createMaterialView(input),json=JSON.parse(view.json);
 assert.deepEqual(json,view.manifest);assert.deepEqual(input,saved);
 const html=nodes(parseFragment(view.html));
 assert.deepEqual(html.filter(n=>attr(n,'data-citation-material')).map(n=>attr(n,'data-citation-material')),json.materials.map(item=>item.id));
 assert.deepEqual(html.filter(n=>n.tagName==='a').map(n=>[attr(n,'data-file-id'),attr(n,'data-file-revision'),attr(n,'href')]),json.materials.map(item=>[item.file.id,item.file.revision,item.file.href]));
 assert.match(view.html,/Full text · PDF · Accepted manuscript/);assert.match(view.html,/Supplement · CSV/);
});

test('material normalization selects portable fields and escapes reader and embedded JSON contexts',()=>{
 const input=manifest();input.secret='PRIVATE_PATH';input.materials[0].policy='PRIVATE_POLICY';input.materials[0].file.token='PRIVATE_TOKEN';input.materials[0].file.label='</script><img src=x onerror="bad"> & text';
 const view=createMaterialView(input);
 assert(!JSON.stringify(view).includes('PRIVATE_'));assert(!view.json.includes('<'));assert(!view.html.includes('<img'));
 assert.equal(JSON.parse(view.json).materials[0].file.label,input.materials[0].file.label);
 assert.match(view.html,/&lt;\/script&gt;/);
});

test('invalid material fields, duplicate IDs and unsafe addresses are rejected',()=>{
 const mutations=[
  value=>value.schema='other',value=>value.materials.push(paper()),value=>value.materials[0].role='trustworthy',
  value=>value.materials[0].target.recordId='doi:10.1234/work',value=>value.materials[0].access='secret',
  value=>value.materials[0].file.bytes=-1,value=>value.materials[0].file.bytes=0.5,value=>value.materials[0].file.mediaType='text/html; charset=utf8',
  ...['javascript:alert(1)','data:text/html,bad','file:///private/paper.pdf','//evil.example/paper','/\\evil.example/paper','https://user:password@example.org/paper','http://example.org/paper'].map(href=>value=>value.materials[0].file.href=href)
 ];
 for(const mutate of mutations){const input=manifest();mutate(input);assert.throws(()=>normalizeMaterialManifest(input));}
 assert.throws(()=>normalizeMaterialManifest(manifest(),{knownRecordIds:new Set(['other'])}),/Unknown/);
});

test('host authorization omission removes private metadata, without using role filters as access policy',async()=>{
 const bindings=[binding(),{...binding(),id:'PRIVATE_MATERIAL',asset:{id:'PRIVATE_FILENAME',revision}}];
 const result=await projectMaterialManifest({documentId:'manuscript-17',documentRevision:'r12',bindings,describeFile:async asset=>asset.id==='paper'?{file:paper().file,access:'public'}:null},{knownRecordIds:new Set(['rivera-2020'])});
 assert.equal(result.materials.length,1);assert(!JSON.stringify(createMaterialView(result)).includes('PRIVATE_'));
 assert.equal(createMaterialView(result,{roles:['supplement']}).manifest.materials.length,0);
 assert.equal(createMaterialView(result,{recordId:'other'}).html,'');
 assert.throws(()=>createMaterialView(result,{roles:['invented']}));
});

test('projection refuses a host description for different bytes or asset identity',async()=>{
 for(const file of [{...paper().file,revision:'r-other'},{...paper().file,id:'other'}])await assert.rejects(projectMaterialManifest({documentId:'m',documentRevision:'r1',bindings:[binding()],describeFile:async()=>({file,access:'public'})}),/selected file revision/);
});

test('asynchronous projection snapshots selected bindings instead of following a concurrent edit',async()=>{
 const selected=binding();let release;const waiting=new Promise(resolve=>release=resolve);
 const pending=projectMaterialManifest({documentId:'m',documentRevision:'r1',bindings:[selected],describeFile:async asset=>{await waiting;return {file:{...paper().file,...asset},access:'public'};}});
 selected.id='new-material';selected.asset.revision='new-revision';selected.target.recordId='different';release();
 const result=await pending;assert.equal(result.materials[0].id,'material-paper');assert.equal(result.materials[0].file.revision,revision);assert.equal(result.materials[0].target.recordId,'rivera-2020');
});

test('document materials and restricted authorized views remain descriptive, not a support judgment',()=>{
 const input=manifest();input.materials[0].target={kind:'document'};input.materials[0].access='restricted';
 const view=createMaterialView(input);assert.match(view.html,/Restricted access/);assert.equal(view.manifest.materials[0].target.kind,'document');
 assert.equal(createMaterialView(input,{recordId:'rivera-2020'}).manifest.materials.length,0);
 assert(!JSON.stringify(view.manifest).includes('supports'));
});

test('root-relative URL normalization cannot become a network-path reference',()=>{
 for(const href of ['/a/..//evil.example/paper.pdf','/a/..///evil.example/paper.pdf']){
  const input=manifest();input.materials[0].file.href=href;
  assert.throws(()=>createMaterialView(input),/address/);
 }
 const input=manifest();input.materials[0].file.href='/a/../materials/paper.pdf';
 assert.equal(normalizeMaterialManifest(input).materials[0].file.href,'/materials/paper.pdf');
});

test('a later host callback cannot mutate previously checked file metadata',async()=>{
 const shared=paper().file,bindings=[binding(),{...binding(),id:'second',asset:{id:'other',revision}}];
 const result=await projectMaterialManifest({documentId:'m',documentRevision:'r1',bindings,describeFile:async asset=>{
  if(asset.id==='paper')return {file:shared,access:'public'};
  shared.revision='changed-after-check';shared.label='changed-after-check';
  return {file:{...paper().file,id:'other'},access:'public'};
 }});
 assert.equal(result.materials[0].file.revision,revision);assert.equal(result.materials[0].file.label,'Accepted manuscript');
});

test('exact opaque identities are not silently trimmed or duplicated',async()=>{
 for(const field of ['id','revision']){
  const input=manifest();input.materials[0].file[field]=' '+input.materials[0].file[field];
  assert.throws(()=>normalizeMaterialManifest(input));
 }
 await assert.rejects(projectMaterialManifest({documentId:'m',documentRevision:'r1',bindings:[binding(),binding()],describeFile:async()=>null}),/Duplicate/);
 let received;
 await projectMaterialManifest({documentId:'m',documentRevision:'r1',bindings:[{...binding(),asset:{...binding().asset,secret:'PRIVATE_SECRET'}}],describeFile:async asset=>{received=asset;return null;}});
 assert.deepEqual(received,binding().asset);
});

test('the synthetic paper fixture is a readable one-page PDF with bounded scope',async()=>{
 const {createMaterialFixture}=await import('./fixtures/materials.mjs');
 const {extractImportFile}=await import('../src/import-files.mjs');
 const paper=createMaterialFixture().assets[0];
 const result=await extractImportFile(new Uint8Array(paper.bytes),{filename:'synthetic-paper.pdf'});
 assert.equal(result.metadata.pages,1);
 assert.match(result.text,/forty students at one university/);
 assert.match(result.text,/do not establish effects in all populations/);
});
