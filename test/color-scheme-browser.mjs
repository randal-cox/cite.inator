import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {compileHTML} from '../src/markup.mjs';
import {makeCache} from '../src/records.mjs';

function contrast(a,b){
  const luminance=color=>{const channels=color.match(/[\d.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});return channels[0]*.2126+channels[1]*.7152+channels[2]*.0722;};
  const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);
}

export async function checkColorSchemes(browser,evidence){
  const cache=makeCache([{id:'bell',type:'book',state:'resolved',title:'Synthetic reading',authors:[{family:'Bell'}],issued:[1992],tags:['reading'],identifiers:[{scheme:'url',value:'https://example.org/reading'}]}, {id:'plain',type:'book',state:'resolved',title:'Reading without access links',authors:[{family:'Mori'}],issued:[2001]}]);
  const source='<p>A {cite bell tags:"reading, methods"} b {cite bell} and {cite plain}. Also {cite missing cue:"Unknown work"}.</p>\n{cite endnote}';
  const result=compileHTML(source,cache,{citationStyle:'chicago-author-date'});
  const css=await readFile(process.env.CITATION_COLOR_TEST_CSS||new URL('../dist/citation-inspector.css',import.meta.url),'utf8');
  const runtime=await readFile(new URL('../dist/citation-inspector.mjs',import.meta.url),'utf8');
  const compiler=await readFile(new URL('../dist/citation-compiler.mjs',import.meta.url),'utf8');
  const expectedLight={paper:'rgb(255, 255, 255)',ink:'rgb(23, 40, 72)',accent:'rgb(33, 79, 171)',line:'rgb(169, 186, 212)',wash:'rgb(234, 241, 253)',unresolvedPaper:'rgb(255, 240, 242)',unresolvedInk:'rgb(161, 38, 53)'};
  for(const scheme of ['light','dark']){
    const context=await browser.newContext({colorScheme:scheme,viewport:{width:820,height:900}});
    try{
      const page=await context.newPage(),errors=[];page.setDefaultTimeout(5000);page.on('pageerror',e=>errors.push(e.message));
      await page.route('http://citation.test/**',async route=>{
        const path=new URL(route.request().url()).pathname;
        if(path==='/citation-inspector.css')return route.fulfill({contentType:'text/css',body:css});
        if(path==='/citation-compiler.mjs')return route.fulfill({contentType:'text/javascript',body:compiler});
        if(path==='/citation-inspector.mjs')return route.fulfill({contentType:'text/javascript',body:runtime});
        if(path==='/fixture.mjs')return route.fulfill({contentType:'text/javascript',body:`import {initializeCitationInspector} from './citation-inspector.mjs';initializeCitationInspector(document.querySelector('citation-inspector'),{cache:${JSON.stringify(result.cache)}});`});
        if(path==='/')return route.fulfill({contentType:'text/html',headers:{'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'"},body:`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Color scheme regression</title><link rel="stylesheet" href="/citation-inspector.css"><style>body{background:${scheme==='dark'?'#151515':'#fff'};color:${scheme==='dark'?'#eee':'#172848'};font:18px system-ui;margin:2rem}citation-inspector{display:contents}</style></head><body><main><h1>References</h1><section id="host"><citation-inspector>${result.html}<span data-citation-part="tag">Reading</span><button data-citation-part="access-help">Access options</button></citation-inspector></section></main><script type="module" src="/fixture.mjs"></script></body></html>`});
        return route.abort();
      });
      await page.goto('http://citation.test/');
      const compiled=await page.evaluate(async({source,cache})=>{const {compileHTML}=await import('/citation-compiler.mjs');return compileHTML(source,cache,{citationStyle:'chicago-author-date'});},{source,cache});
      assert.deepEqual(compiled,result,'browser compiler matches Node for quoted tags and control separators');
      const plain=page.locator('[data-ci-reference-record="plain"]');
      assert.equal(await plain.locator('[data-citation-part~="backlink-separator"]').count(),0);
      assert.equal(await plain.locator('[data-citation-part~="backlinks"] a').count(),1);
      const accessed=page.locator('[data-ci-reference-record="bell"]');
      assert.equal(await accessed.locator('[data-citation-part~="backlink-separator"]').count(),1);
      await page.locator('[data-ci-record="bell"][data-citation-part~="cite"]').first().click();
      const panel=page.getByRole('dialog',{name:'cite.inator',exact:true});await panel.waitFor();
      const inspect=()=>page.evaluate(()=>{
        const reader=document.querySelector('citation-inspector'),shadow=reader.shadowRoot;
        const style=node=>{const s=getComputedStyle(node);return {color:s.color,paper:s.backgroundColor,line:s.borderTopColor};};
        const backlink=document.querySelector('[data-citation-part~="backlinks"] a'),svg=backlink.querySelector('svg');
        const outer=backlink.getBoundingClientRect(),inner=svg.getBoundingClientRect();
        return {backlink:style(backlink),separator:style(document.querySelector('[data-citation-part~="backlink-separator"]')),panel:style(shadow.querySelector('[data-citation-part~="panel"]')),backdrop:getComputedStyle(shadow.querySelector('[data-citation-part~="panel"]'),'::backdrop').backgroundColor,header:style(shadow.querySelector('[data-citation-part~="panel-header"]')),tag:style(document.querySelector('[data-citation-part~="tag"]')),unresolved:style(document.querySelector('[data-ci-state="unresolved-placeholder"]')),help:style(document.querySelector('[data-citation-part~="access-help"]')),page:style(document.body),contained:inner.left>=outer.left&&inner.right<=outer.right&&inner.top>=outer.top&&inner.bottom<=outer.bottom};
      });
      const defaults=await inspect();assert(defaults.contained,'backlink arrow stays inside its box');
      if(scheme==='light'){
        for(const key of ['backlink','help']){assert.equal(defaults[key].paper,expectedLight.paper);assert.equal(defaults[key].color,expectedLight.accent);assert.equal(defaults[key].line,expectedLight.line);}
        assert.equal(defaults.backdrop,'rgba(0, 0, 0, 0)');assert.equal(defaults.panel.paper,expectedLight.paper);assert.equal(defaults.panel.color,expectedLight.ink);assert.equal(defaults.header.paper,expectedLight.wash);assert.equal(defaults.separator.color,expectedLight.ink);assert.equal(defaults.unresolved.paper,expectedLight.unresolvedPaper);assert.equal(defaults.unresolved.color,expectedLight.unresolvedInk);
      }else{
        assert.equal(defaults.backdrop,'rgba(0, 0, 0, 0)');assert.notEqual(defaults.backlink.paper,expectedLight.paper,'dark page must not keep white backlink boxes');
        for(const key of ['backlink','help','panel','tag','unresolved'])assert(contrast(defaults[key].color,defaults[key].paper)>=4.5,key+' text contrast');
        assert(contrast(defaults.backlink.line,defaults.backlink.paper)>=3,'button border contrast');
        assert(contrast(defaults.backlink.line,defaults.page.paper)>=3,'button border/page contrast');
        assert(contrast(defaults.separator.color,defaults.page.paper)>=3,'separator/page contrast');
        assert(contrast(defaults.backlink.color,defaults.backlink.paper)>=3,'arrow contrast');
      }
      await page.keyboard.press('Escape');
      await page.setViewportSize({width:390,height:900});
      await page.locator('[data-ci-record="bell"][data-citation-part~="cite"]').first().click();
      await panel.waitFor();
      const modal=await inspect();assert.equal(modal.backdrop,scheme==='dark'?'rgba(0, 0, 0, 0.6)':'rgba(20, 36, 68, 0.52)');
      for(const scope of ['html','#host','citation-inspector']){
        await page.locator(scope).evaluate(node=>{for(const [key,value] of Object.entries({paper:'#fdfbf7',ink:'#241b15',accent:'#67320c',line:'#9c805f',wash:'#eee5d9','tag-paper':'#e1d4c3','tag-border':'#76543b','unresolved-paper':'#f6dce0','unresolved-ink':'#752639','panel-backdrop':'#123456aa'}))node.style.setProperty('--citation-'+key,value);});
        const custom=await inspect();assert.equal(custom.backdrop,'rgba(18, 52, 86, 0.667)',scope+' backdrop override');assert.equal(custom.backlink.paper,'rgb(253, 251, 247)',scope+' paper override');assert.equal(custom.backlink.color,'rgb(103, 50, 12)',scope+' accent override');assert.equal(custom.backlink.line,'rgb(156, 128, 95)',scope+' line override');assert.equal(custom.panel.paper,custom.backlink.paper,scope+' shadow paper override');assert.equal(custom.panel.color,'rgb(36, 27, 21)',scope+' shadow ink override');assert.equal(custom.header.paper,'rgb(238, 229, 217)',scope+' wash override');assert.equal(custom.tag.paper,'rgb(225, 212, 195)',scope+' tag paper override');assert.equal(custom.tag.line,'rgb(118, 84, 59)',scope+' tag border override');assert.equal(custom.unresolved.paper,'rgb(246, 220, 224)',scope+' unresolved paper override');
        await page.locator(scope).evaluate(node=>node.removeAttribute('style'));
      }
      if(evidence){await mkdir(evidence,{recursive:true});await page.screenshot({path:join(evidence,'endnotes-'+scheme+'.png'),fullPage:true});}
      await page.emulateMedia({forcedColors:'active'});
      const forced=await inspect();assert(contrast(forced.backlink.color,forced.backlink.paper)>=4.5,'forced-color backlink contrast');assert(contrast(forced.panel.color,forced.panel.paper)>=4.5,'forced-color panel contrast');
      assert.deepEqual(errors,[]);console.log('Color scheme',scheme,'PASS',JSON.stringify(defaults));
    }finally{await context.close();}
  }
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const browser=await chromium.launch({headless:true,executablePath:process.env.CITATION_CHROME});
  try{await checkColorSchemes(browser,process.env.CITATION_EVIDENCE);console.log('Color schemes PASS',browser.version());}finally{await browser.close();}
}
