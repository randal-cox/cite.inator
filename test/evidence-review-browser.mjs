import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {build} from 'esbuild';
import {chromium} from 'playwright-core';
import {createEvidenceFixture} from './fixtures/evidence-review.mjs';
const draftRoot=process.env.CITE_REVIEW_DRAFT_ROOT,storePath=process.env.CITE_MATERIALS_COMMONS_STORE,modelsPath=process.env.CITE_REVIEW_COMMONS_MODELS;
if(!draftRoot||!storePath||!modelsPath)throw new Error('Set explicit draft, Commons revision-store and Commons models paths for this rehearsal.');
const tracked=new Set(execFileSync('git',['-C',draftRoot,'ls-files','src','vendor'],{encoding:'utf8'}).trim().split('\n'));
const fixture=await createEvidenceFixture(),data={material:fixture.material,extraction:fixture.extraction,result:fixture.result};
const bundled=await build({stdin:{contents:"export * from './src/evidence-review.mjs';export * from './src/materials.mjs';export {compileMarkdown,compileHTML} from './src/markup.mjs';export {importHash} from './src/import-hash.mjs';",resolveDir:process.cwd(),loader:'js'},bundle:true,format:'esm',target:'es2022',write:false});
const storeBytes=await readFile(resolve(storePath)),modelsBytes=await readFile(resolve(modelsPath));
const assets=new Map(fixture.material.assets.map(item=>[item.href,item]));
const modules=new Map([['/review-api.mjs',bundled.outputFiles[0].contents],['/commons-revisions.mjs',storeBytes],['/commons-models.mjs',modelsBytes],['/rehearsal.mjs',await readFile(new URL('./fixtures/evidence-review-host.mjs',import.meta.url))]]);
const html='<!doctype html><html lang="en"><meta charset="utf-8"><title>Practice citation review</title><link rel="stylesheet" href="/draft/src/editor/editor.css"><h1>Practice citation review</h1><p>Synthetic manuscript, prepared model responses and a simulated human reviewer.</p><main><div id="editor"></div><section aria-label="Citation review"><h2>Citation review</h2><div id="materials"></div><p id="outcome"></p><blockquote id="passage"></blockquote><button id="save-manuscript">Save manuscript</button><button id="request-changes">Request changes</button><button id="accept">Accept responsibility</button><button id="finish">Finish citation review</button><p id="status" role="status"></p><p id="final-state"></p><script type="application/json" id="material-json"></script></section></main><script src="/draft/src/editor/forms.js"></script><script src="/draft/src/blocks/citation.js"></script><script type="module" src="/rehearsal.mjs"></script></html>';
const server=createServer(async(req,res)=>{
 try{
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' blob: data:; object-src 'none'; base-uri 'none'");
  if(req.url==='/'){res.setHeader('Content-Type','text/html');res.end(html);}
  else if(req.url==='/fixture.json'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data));}
  else if(assets.has(req.url)){const asset=assets.get(req.url);if(asset.access!=='public'){res.writeHead(403).end();return;}res.setHeader('Content-Type',asset.mediaType);res.end(Buffer.from(asset.bytes));}
  else if(modules.has(req.url)){res.setHeader('Content-Type','text/javascript');res.end(modules.get(req.url));}
  else if(req.url.startsWith('/draft/')){
   const path=decodeURIComponent(req.url.slice(7));if(!tracked.has(path)){res.writeHead(404).end();return;}
   res.setHeader('Content-Type',extname(path)==='.css'?'text/css':extname(path)==='.svg'?'image/svg+xml':'text/javascript');res.end(await readFile(resolve(draftRoot,path)));
  }else res.writeHead(404).end();
 }catch{res.writeHead(500).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CITATION_CHROME});
 const page=await browser.newPage(),errors=[],requests=[];page.on('pageerror',error=>errors.push(error.message));page.on('request',request=>requests.push(request.url()));
 const origin='http://127.0.0.1:'+server.address().port;await page.goto(origin);await page.waitForFunction(()=>Boolean(window.reviewRehearsal));
 const assess=async()=>{await page.getByRole('menuitem',{name:'Tools',exact:true}).click();await page.getByRole('menuitem',{name:'Does this citation do what I claim it does?',exact:true}).click();};
 await assess();await page.waitForFunction(()=>document.getElementById('outcome').textContent==='Narrow the population claim');
 assert(await page.getByRole('button',{name:'Finish citation review',exact:true}).isDisabled());
 await page.getByRole('button',{name:'Request changes',exact:true}).click();await page.waitForFunction(()=>window.reviewRehearsal.snapshot().value.decisions.length===1);
 const repaired=fixture.source.replace('applies to all populations','was observed in one university sample');
 await page.getByRole('textbox',{name:'The article, in Markdown',exact:true}).fill(repaired);
 await page.getByRole('button',{name:'Save manuscript',exact:true}).click();await page.waitForFunction(()=>window.reviewRehearsal.snapshot().value.documentRevision==='r2');
 assert(await page.getByRole('button',{name:'Finish citation review',exact:true}).isDisabled());
 await assess();await page.waitForFunction(()=>document.getElementById('outcome').textContent==='Supports the narrower claim');
 assert(await page.getByRole('button',{name:'Finish citation review',exact:true}).isDisabled());
 await page.getByRole('button',{name:'Accept responsibility',exact:true}).click();await page.waitForFunction(()=>!document.getElementById('finish').disabled);
 await page.getByRole('button',{name:'Finish citation review',exact:true}).click();await page.waitForFunction(()=>document.getElementById('final-state').textContent==='Fixture citation review complete');
 const rendered=await page.evaluate(async()=>{
  const manifest=JSON.parse(document.getElementById('material-json').textContent),link=document.querySelector('[data-citation-material="material-paper"] a');
  const response=await fetch(link.href),body=await response.arrayBuffer(),digest=[...new Uint8Array(await crypto.subtle.digest('SHA-256',body))].map(value=>value.toString(16).padStart(2,'0')).join('');
  return {manifest,href:link.getAttribute('href'),revision:'sha256:'+digest,visibleIds:[...document.querySelectorAll('[data-citation-material]')].map(node=>node.dataset.citationMaterial)};
 });
 assert.equal(rendered.manifest.materials.length,2);assert(!JSON.stringify(rendered).includes('PRIVATE_'));assert.deepEqual(rendered.visibleIds,rendered.manifest.materials.map(item=>item.id));assert.equal(rendered.revision,rendered.manifest.materials.find(item=>item.id==='material-paper').file.revision);
 const before=await page.evaluate(()=>({snapshot:window.reviewRehearsal.snapshot(),phases:window.reviewRehearsal.phases}));
 assert.equal(before.snapshot.value.source,repaired);assert.equal(before.snapshot.value.assessments.length,2);assert.equal(before.snapshot.value.inputs.length,2);for(const finding of before.snapshot.value.assessments)assert(before.snapshot.value.inputs.some(input=>input.key===finding.execution.inputKey&&input.requestKey===finding.requestKey));assert.equal(before.snapshot.value.resolutions.length,1);assert(before.snapshot.value.resolutions[0].contributionId.startsWith('workspace-session-revision-'));
 assert.equal(before.snapshot.value.assessments[0].outcome,'qualifies');assert.equal(before.snapshot.value.assessments[1].outcome,'supports');assert.equal(before.snapshot.value.signoffs[0].evidenceMode,'fixture');assert.equal(before.snapshot.value.signoffs[0].actor.kind,'human');
 for(const phase of ['connecting','generating','committing'])assert(before.phases.includes(phase));
 await page.reload();await page.waitForFunction(()=>Boolean(window.reviewRehearsal));
 assert.equal(await page.getByRole('textbox',{name:'The article, in Markdown',exact:true}).inputValue(),repaired);
 assert.equal(await page.locator('#final-state').textContent(),'Fixture citation review complete');
 await page.getByRole('textbox',{name:'The article, in Markdown',exact:true}).fill(repaired+'\nNew unsaved paragraph.');
 assert.equal(await page.locator('#final-state').textContent(),'Unsaved changes need review');assert(await page.getByRole('button',{name:'Finish citation review',exact:true}).isDisabled());
 assert.deepEqual(errors,[]);assert(requests.every(url=>url.startsWith(origin+'/')));
 console.log(JSON.stringify({status:'PASS',browser:browser.version(),draftCommit:execFileSync('git',['-C',draftRoot,'rev-parse','HEAD'],{encoding:'utf8'}).trim(),commonsStoreSHA256:createHash('sha256').update(storeBytes).digest('hex'),commonsModelsSHA256:createHash('sha256').update(modelsBytes).digest('hex'),cases:['real draft Tools action','prepared fixture assessment through existing Commons work handler','human requests changes','actual editor repair and coherent host save','stale assessment cannot approve changed source','agreement case still requires human acceptance','explicit scoped signoff','provenance/history saved and reopened','unsaved edits clear displayed completion'],evidenceScope:'actual draft editor + Commons adapters in a synthetic host; prepared model responses and simulated human, not docs/CMS activation or real inference'}));
}finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
