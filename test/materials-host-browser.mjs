import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright-core';
import {createMaterialFixture} from './fixtures/materials.mjs';

// Read the exact Commons primitive already used by docs. This is a host-adapter
// rehearsal, not an edit to docs' project schema or a new persistent asset store.
const commonsPath=process.env.CITE_MATERIALS_COMMONS_STORE;
if(!commonsPath)throw new Error('Set CITE_MATERIALS_COMMONS_STORE to the existing workspace-revisions.js module.');
const commonsBytes=await readFile(resolve(commonsPath));
const fixture=createMaterialFixture();
const sourceFiles=['materials.mjs','records.mjs','title-parts.mjs'];
const modules=new Map(await Promise.all(sourceFiles.map(async name=>['/src/'+name,await readFile(new URL('../src/'+name,import.meta.url))])));
modules.set('/commons-revisions.mjs',commonsBytes);
const assets=new Map(fixture.assets.map(asset=>[asset.href,asset]));
const server=createServer((req,res)=>{
 if(req.url==='/'){
  res.setHeader('Content-Type','text/html');res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; connect-src 'self'; base-uri 'none'");
  res.end('<!doctype html><html lang="en"><title>Source materials</title><main><h1>Source materials</h1><div id="materials"></div></main></html>');
 }else if(modules.has(req.url)){res.setHeader('Content-Type','text/javascript');res.end(modules.get(req.url));}
 else if(assets.has(req.url)){
  const asset=assets.get(req.url);if(asset.access!=='public'){res.writeHead(403).end();return;}
  res.setHeader('Content-Type',asset.mediaType);res.end(Buffer.from(asset.bytes));
 }else res.writeHead(404).end();
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CITATION_CHROME});
 const page=await browser.newPage(),errors=[],requests=[];
 page.on('pageerror',error=>errors.push(error.message));page.on('request',request=>requests.push(request.url()));
 const origin='http://127.0.0.1:'+server.address().port;await page.goto(origin);
 const first=await page.evaluate(async fixture=>{
  const {createWorkspaceRevisionStore}=await import('/commons-revisions.mjs');
  const {projectMaterialManifest,createMaterialView}=await import('/src/materials.mjs');
  const store=createWorkspaceRevisionStore({workspaceId:'materials-fixture',databaseName:'cite-materials-fixture'});
  const value={source:fixture.source,cache:fixture.cache,bindings:fixture.bindings,assets:fixture.assets};
  const saved=await store.commit('manuscript',{expectedRevision:0,value});
  const manifest=await projectMaterialManifest({documentId:fixture.documentId,documentRevision:'r'+saved.revision,bindings:saved.value.bindings,describeFile:async ref=>{
   const asset=saved.value.assets.find(file=>file.id===ref.id&&file.revision===ref.revision);
   return !asset||asset.access!=='public'?null:{file:{...asset,bytes:asset.bytes.length},access:asset.access};
  }},{knownRecordIds:new Set(saved.value.cache.records.map(record=>record.id))});
  const view=createMaterialView(manifest);document.querySelector('#materials').innerHTML=view.html;
  const script=document.createElement('script');script.type='application/json';script.dataset.citationMaterials='';script.textContent=view.json;document.body.append(script);
  const machine=JSON.parse(script.textContent),links=[...document.querySelectorAll('[data-citation-material]')].map(node=>({id:node.dataset.citationMaterial,href:node.querySelector('a').getAttribute('href'),revision:node.querySelector('a').dataset.fileRevision}));
  const fetched=[];
  for(const link of links){const response=await fetch(link.href),bytes=await response.arrayBuffer(),hash=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(value=>value.toString(16).padStart(2,'0')).join('');fetched.push({id:link.id,status:response.status,revision:'sha256:'+hash});}
  // Cancel changes only the unsaved selection; no host commit takes place.
  const draft=structuredClone(saved.value);draft.bindings=[];
  const afterCancel=await store.read('manuscript');await store.close();
  return {machine,links,fetched,cancelRevision:afterCancel.revision,cancelBindings:afterCancel.value.bindings.length,text:document.querySelector('#materials').textContent};
 },fixture);
 assert.equal(first.machine.materials.length,2);assert(!JSON.stringify(first).includes('PRIVATE_'));
 assert.deepEqual(first.links,first.machine.materials.map(item=>({id:item.id,href:item.file.href,revision:item.file.revision})));
 assert(first.fetched.every(item=>item.status===200&&item.revision===first.links.find(link=>link.id===item.id).revision));
 assert.equal(first.cancelRevision,1);assert.equal(first.cancelBindings,3);assert.match(first.text,/Full text · PDF/);assert.match(first.text,/Supplement · CSV/);
 await page.reload();
 const second=await page.evaluate(async fixture=>{
  const {createWorkspaceRevisionStore,WorkspaceRevisionConflict}=await import('/commons-revisions.mjs');
  const store=createWorkspaceRevisionStore({workspaceId:'materials-fixture',databaseName:'cite-materials-fixture'});
  const reopened=await store.read('manuscript'),value=structuredClone(reopened.value);
  value.source+='\nA revision.';value.bindings.find(item=>item.id==='material-data').asset.revision=fixture.replacement.revision;
  const updated=await store.commit('manuscript',{expectedRevision:reopened.revision,value});
  let staleRejected=false;try{await store.commit('manuscript',{expectedRevision:1,value:reopened.value});}catch(error){staleRejected=error instanceof WorkspaceRevisionConflict;}
  const current=await store.read('manuscript'),history=await store.history('manuscript',1);
  const historicalRef=history.value.bindings.find(item=>item.id==='material-data').asset;
  const historicalBytes=history.value.assets.find(item=>item.id===historicalRef.id&&item.revision===historicalRef.revision).bytes;
  const restored=await store.commit('manuscript',{expectedRevision:current.revision,value:history.value});await store.close();
  return {reopenedRevision:reopened.revision,reopenedSource:reopened.value.source,updatedRevision:updated.revision,currentRevision:current.revision,staleRejected,historicalRef,historicalBytes,restoredRevision:restored.revision,restoredSource:restored.value.source};
 },fixture);
 assert.equal(second.reopenedRevision,1);assert.equal(second.reopenedSource,fixture.source);assert.equal(second.updatedRevision,2);assert.equal(second.currentRevision,2);assert(second.staleRejected);
 assert.equal(second.historicalRef.revision,fixture.bindings[1].asset.revision);assert.deepEqual(second.historicalBytes,fixture.assets[1].bytes);assert.equal(second.restoredRevision,3);assert.equal(second.restoredSource,fixture.source);
 assert.deepEqual(errors,[]);assert(requests.every(url=>url.startsWith(origin+'/')));
 console.log(JSON.stringify({status:'PASS',browser:browser.version(),commonsModuleSHA256:createHash('sha256').update(commonsBytes).digest('hex'),cases:['coherent text/cache/bindings/assets save','public metadata omission','matching human/JSON links','served exact-byte digest','discarded unsaved changes leave durable state','reopen','immutable historical bytes','stale save rejection','explicit restore as new revision'],evidenceScope:'Commons primitive and synthetic host adapter; not docs/CMS product integration'}));
}finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
