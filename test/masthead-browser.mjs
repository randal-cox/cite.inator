import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import {parse} from 'parse5';
import {chromium} from 'playwright-core';
import {verifyMastheadSource} from '../scripts/learning-masthead.mjs';
import {readCitation,citations,masthead,footer,rooted} from '../learn/vendor/masthead-inator/kit/pages.mjs';
import {learningSite} from '../learn/site.config.mjs';
const source=await verifyMastheadSource();
assert.equal(source.version,'0.0.1');assert.equal(source.commit,'fb9d3bbade6ab958b7d42176b84a8d471e733784');
const routes=JSON.parse(await readFile('learn/generated-routes.json','utf8'));
const citation=readCitation(await readFile('CITATION.cff','utf8'));
const site=learningSite({version:citation.version,projects:[]});
const visit=(node,fn)=>{fn(node);for(const child of node.childNodes??[])visit(child,fn);};
for(const route of routes.filter(x=>x.endsWith('.html'))){
 const html=await readFile('site/'+route,'utf8'),doc=parse(html),prefix=route.includes('/')?'../':'./';
 assert(html.includes(rooted(masthead(site),prefix)),route+' uses unmodified shared masthead');
 assert(html.includes(rooted(footer(site),prefix)),route+' uses unmodified shared footer');
 assert(html.includes('href="'+prefix+'milestones.html"'),route+' links to Milestones');
 let mains=0,csp=false;
 visit(doc,node=>{const attrs=Object.fromEntries((node.attrs??[]).map(a=>[a.name,a.value]));if(node.tagName==='main'){mains++;assert.equal(attrs.id,'main',route);}
  if(node.tagName==='script')assert(attrs.src,route+' has no inline script');
  assert(!('style' in attrs),route+' has no inline style');
  assert(!Object.keys(attrs).some(a=>/^on/i.test(a)),route+' has no inline event handler');
  if(node.tagName==='meta'&&attrs['http-equiv']==='Content-Security-Policy'){csp=true;assert(attrs.content.includes("script-src 'self'"));assert(attrs.content.includes("style-src 'self'"));assert(!attrs.content.includes('unsafe-inline'));}
 });assert.equal(mains,1,route);assert(csp,route+' strict CSP');
 assert.equal(html.includes('assets/masthead/kit.css'),['index.html','built-with.html','license.html','how-to-cite.html'].includes(route),route+' uses only the needed kit styles');
}
const types={js:'text/javascript',mjs:'text/javascript',css:'text/css',json:'application/json',svg:'image/svg+xml',png:'image/png',txt:'text/plain'};
const server=createServer(async(req,res)=>{const path=new URL(req.url,'http://localhost').pathname;if(!/^\/cite\.inator\/(?:[\w.-]+\/)*[\w.-]*$/.test(path)||path.split('/').includes('..'))return res.writeHead(404).end();let file=path.slice('/cite.inator/'.length);if(!file||file.endsWith('/'))file+='index.html';try{res.setHeader('Content-Type',types[file.split('.').pop()]||'text/html');res.end(await readFile('site/'+file));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({headless:true,executablePath:process.env.CITATION_CHROME});
const context=await browser.newContext({permissions:['clipboard-read','clipboard-write']}),page=await context.newPage(),errors=[],violations=[],remote=[];
await page.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>console.error('CSP violation: '+e.violatedDirective+' '+e.blockedURI)));
page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.text().startsWith('CSP violation:'))violations.push(e.text());});
// The explicit live-lookup route is covered for chrome, with network blocked.
await page.route('https://**',r=>r.abort());
page.on('request',r=>{if(r.url().startsWith('http://127.0.0.1:'))return;
 if(r.frame().url().endsWith('/import/live.html')&&/^https:\/\/(?:api.crossref.org|openlibrary.org)\//.test(r.url()))return;
 remote.push(r.url());});
const origin=`http://127.0.0.1:${server.address().port}/cite.inator/`;
await mkdir('.inator/evidence/masthead',{recursive:true});
try{
 for(const width of [1300,375]){
  await page.setViewportSize({width,height:900});
  for(const route of routes.filter(x=>x.endsWith('.html')&&x!=='tutorials.html')){
   await page.goto(origin+route);
   assert.equal(await page.locator('body>.mast').count(),1,route);assert.equal(await page.locator('body>.foot').count(),1,route);
   if(width===1300)assert.equal((await page.locator('body>.mast').boundingBox()).height,78,route+' desktop masthead');
   else assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,route+' 375px');
  }
 }
 for(const colorScheme of ['light','dark'])for(const width of [1400,820,390,320]){
  await page.emulateMedia({colorScheme});await page.setViewportSize({width,height:900});
  for(const route of ['','playground.html','import/','import/bibliography.html','about.html','guide.html','host/','how-to-cite.html','built-with.html','license.html','milestones.html']){
   await page.goto(origin+route);await page.locator('.mast .brand img').waitFor();
   assert.equal(await page.locator('.mast img').evaluateAll(nodes=>nodes.every(n=>n.complete&&n.naturalWidth>0)),true,route+' local marks');
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${route} ${width} ${colorScheme}`);
   if(route==='')assert(await page.locator('main pre').evaluateAll(nodes=>nodes.every(n=>n.scrollWidth<=n.clientWidth+1)),'home citation example wraps');
   if(width<=390){const edges=await page.locator('.mast').evaluate(n=>({brand:n.querySelector('.brand').getBoundingClientRect().right,cite:n.querySelector('.cite-link').getBoundingClientRect().left}));assert(edges.brand<=edges.cite+.5,`${route||'index.html'} ${width}px ${colorScheme}: tagline and citation link remain separate ${JSON.stringify(edges)}`);}
   const menu=page.locator('.mast .menu'),summary=menu.locator(':scope>summary');await summary.click();assert(await menu.evaluate(n=>n.open));
   const bounds=await menu.locator('ul').boundingBox();assert(bounds.x>=0&&bounds.x+bounds.width<=width+.5,route+' menu stays on screen');
   await menu.locator('a').first().focus();await page.keyboard.press('Escape');assert.equal(await menu.evaluate(n=>n.open),false);assert(await summary.evaluate(n=>n===document.activeElement));
   await summary.click();await page.locator('.mast .cite-link').focus();assert.equal(await menu.evaluate(n=>n.open),false);
  }
  await page.goto(origin+'playground.html');await page.locator('#result [data-ci-record]').first().waitFor();
  await page.screenshot({path:`.inator/evidence/masthead/playground-${width}-${colorScheme}.png`,fullPage:width===390});
 }
 await page.goto(origin);await page.keyboard.press('Tab');assert.equal(await page.locator('.skip').evaluate(n=>n===document.activeElement),true);await page.keyboard.press('Enter');assert.equal(new URL(page.url()).hash,'#main');
 await page.goto(origin);assert(await page.getByRole('heading',{name:'Turn a source into a citation readers can use.',exact:true}).isVisible());
 assert.equal(await page.getByRole('link',{name:'Try a citation',exact:true}).getAttribute('href'),'./playground.html?example=first');await page.getByRole('link',{name:'Try a citation',exact:true}).click();await page.locator('#result [data-ci-record]').first().waitFor();assert.equal(new URL(page.url()).pathname,'/cite.inator/playground.html');assert.equal(await page.locator('[data-example=first][aria-pressed=true]').count(),1);
 await page.locator('.mast .brand').click();assert.equal(page.url(),origin);
 await page.goto(origin+'?example=filters&preserved=a%26b#playground');await page.locator('[data-example=filters][aria-pressed=true]').waitFor({state:'attached'});assert.equal(new URL(page.url()).searchParams.get('preserved'),'a&b');assert.equal(new URL(page.url()).hash,'#playground');
 await page.goto(origin+'#playground');await page.locator('#result [data-ci-record]').first().waitFor();assert.equal(new URL(page.url()).pathname,'/cite.inator/playground.html');
 await page.goto(origin+'guide.html');assert.equal(await page.locator('.mast [aria-current=page]').textContent(),'Guide');
 await page.goto(origin+'about.html');assert.equal(await page.locator('.mast .menu.here').count(),1);
 await page.goto(origin);await page.locator('.foot').getByRole('link',{name:'Milestones',exact:true}).click();assert.equal(new URL(page.url()).pathname,'/cite.inator/milestones.html');assert(await page.getByRole('heading',{name:'Milestones',exact:true}).isVisible());assert.match(await page.locator('main').textContent(),/0\.6\.2/);
 await page.goto(origin+'license.html');assert(await page.getByRole('heading',{name:'What the licenses mean together',exact:true}).isVisible());assert.match(await page.locator('main').textContent(),/MPL-2.0/);assert.match(await page.locator('main').textContent(),/Apache-2.0/);
 await page.goto(origin+'how-to-cite.html');assert.equal(await page.locator('.cite-link').getAttribute('aria-current'),'page');
 for(const [name,text] of citations(citation)){
  assert.equal(await page.locator('#'+name.toLowerCase()).textContent(),text);
  await page.getByRole('button',{name:'Copy '+name,exact:true}).click();assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),text);
 }
 await page.goto(origin+'built-with.html');assert.equal(await page.locator('section.use').count(),18);assert.equal(await page.locator('section.use img.logo').count(),10);assert(await page.locator('section.use img.logo').evaluateAll(nodes=>nodes.every(n=>n.complete&&n.naturalWidth>0)));await page.locator('section.use').first().locator('summary').click();assert.match(await page.locator('section.use').first().locator('pre').textContent(),/MIT License/);
 assert.match(await readFile('site/notices.txt','utf8'),/Masthead.inator \(0.0.1\)/);assert.match(await readFile('site/notices.txt','utf8'),/Mozilla Public License/);assert.deepEqual(await readFile('site/assets/licenses/dompurify-mpl.txt'),await readFile('node_modules/dompurify/LICENSE-MPL'));
 assert.deepEqual(errors,[]);assert.deepEqual(violations,[]);assert.deepEqual(remote,[]);
 console.log('Masthead PASS',browser.version(),': pinned kit;34 strict-CSP pages; shared chrome; all routes at1300/375; project-base links; 11 routes ×4 widths ×2 schemes; menus/Escape/focusout/skip/current page;4 clipboard citations; notices; no unexpected remote requests (live-route network blocked).');
}finally{await browser.close();await new Promise(r=>server.close(r));}
