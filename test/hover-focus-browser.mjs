import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {chromium} from 'playwright-core';

export async function checkHoverFocus(browser,{runtime,adapter='copied bundle'}={}){
 runtime??=await readFile(new URL('../dist/citation-inspector.mjs',import.meta.url),'utf8');
 const css=await readFile(new URL('../dist/citation-inspector.css',import.meta.url),'utf8');
 const cases=['page-textarea','shadow-textarea','shadow-editable','nested-editable','click','keyboard'];
 for(const mode of cases){
  const context=await browser.newContext({viewport:{width:1200,height:800}});
  try{
   const page=await context.newPage(),errors=[];page.setDefaultTimeout(5000);page.on('pageerror',error=>errors.push(error.message));
   await page.route('http://hover.test/**',route=>{
    const pathname=new URL(route.request().url()).pathname;
    if(pathname==='/runtime.mjs')return route.fulfill({contentType:'text/javascript',body:runtime});
    if(pathname==='/style.css'||pathname==='/citation-inspector.css')return route.fulfill({contentType:'text/css',body:css});
    if(pathname==='/fixture.mjs')return route.fulfill({contentType:'text/javascript',body:`import './runtime.mjs';
const mode=${JSON.stringify(mode)},host=document.querySelector('#editor-host');
let root=host;
if(mode.startsWith('shadow')||mode==='nested-editable')root=host.attachShadow({mode:'open'});
if(mode==='nested-editable'){const inner=document.createElement('div');inner.id='inner-host';root.append(inner);root=inner.attachShadow({mode:'open'});}
const editor=document.createElement(mode.endsWith('editable')?'div':'textarea');editor.id='editor';
if(editor.tagName==='DIV'){editor.contentEditable='true';editor.textContent='Some text';}else editor.value='Some text';root.append(editor);
const panel=document.querySelector('citation-inspector');panel.cache={schema:'citation-inator.cache.v1',records:[{id:'example-2001',state:'resolved',title:'A made-up work',type:'book',authors:[],identifiers:[]}]};
panel.bindTrigger(document.querySelector('#cite'),{occurrenceId:'o1',anchorId:'cite',recordId:'example-2001',endnoteId:'n1',label:'Example 2001',bibliographyParts:[{text:'Example, A. (2001). A made-up work.'}]},{endnote:document.querySelector('#n1')});
window.fixtureReady=true;`});
    if(pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="en"><meta charset="utf-8"><title>Hover focus fixture</title><link rel="stylesheet" href="/style.css"><body><h1>Hover focus</h1><div id="editor-host"></div><citation-inspector activation="hover"><p>Text <a id="cite" href="#n1">Example 2001</a></p><ol><li id="n1">A made-up work.</li></ol></citation-inspector><script type="module" src="/fixture.mjs"></script></body></html>'});
    return route.abort();
   });
   await page.goto('http://hover.test/');await page.waitForFunction(()=>window.fixtureReady);await page.locator('#cite[aria-haspopup=dialog]').waitFor();
   const trigger=page.locator('#cite'),dialog=page.getByRole('dialog',{name:'cite.inator',exact:true});
   if(mode==='click'||mode==='keyboard'){
    if(mode==='click')await trigger.click();else{await trigger.focus();await page.keyboard.press('Enter');}
    await dialog.waitFor();assert(await dialog.getByRole('heading',{name:'cite.inator',exact:true}).evaluate(node=>node.getRootNode().activeElement===node),`${adapter} ${mode} focuses heading`);
   }else{
    const editor=page.locator('#editor');await editor.click();await page.keyboard.press('Home');for(let i=0;i<4;i++)await page.keyboard.press('ArrowRight');await page.keyboard.type('A');
    assert.equal(await editor.evaluate(node=>node.value??node.textContent),'SomeA text');
    await trigger.hover();await dialog.waitFor();
    const focus=await editor.evaluate(node=>{let active=document.activeElement;const chain=[];while(active){chain.push(active.id||active.tagName);if(!active.shadowRoot?.activeElement)break;active=active.shadowRoot.activeElement;}return {same:active===node,chain};});
    assert(focus.same,`${adapter} ${mode} retains focused editor; actual ${focus.chain.join(' > ')}`);
    await page.keyboard.type('B');assert.equal(await editor.evaluate(node=>node.value??node.textContent),'SomeAB text',`${adapter} ${mode} retains caret and typing`);
    assert(await dialog.evaluate(node=>node.getRootNode().activeElement===null),'hover does not focus a panel control');
   }
   assert.deepEqual(errors,[]);console.log(`Hover focus ${adapter}: ${mode} PASS`);
  }finally{await context.close();}
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const browser=await chromium.launch({headless:true,executablePath:process.env.CITATION_CHROME});
 try{
  if(process.env.CITATION_HOVER_RUNTIME)await checkHoverFocus(browser,{runtime:await readFile(process.env.CITATION_HOVER_RUNTIME,'utf8'),adapter:'specified runtime'});
  else{
   const source=await build({entryPoints:['src/browser.mjs'],bundle:true,write:false,format:'esm',platform:'browser'});
   await checkHoverFocus(browser,{runtime:source.outputFiles[0].text,adapter:'source'});await checkHoverFocus(browser);
  }
  console.log('Hover focus PASS',browser.version());
 }finally{await browser.close();}
}
