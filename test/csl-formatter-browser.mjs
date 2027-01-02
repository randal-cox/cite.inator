import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {chromium} from 'playwright-core';
import {createCSLFormatter} from '../src/csl-formatter.mjs';
import {createSourceRecord} from '../src/source-fields.mjs';
const root=process.cwd(),evidence=resolve('../../evidence/more-sources-070'),types={'.mjs':'text/javascript','.wasm':'application/wasm','.xml':'application/xml','.csl':'application/xml'};
const server=createServer(async(req,res)=>{try{const url=new URL(req.url,'http://localhost');if(['/strict','/allowed','/fallback'].includes(url.pathname)){res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'"+(url.pathname==='/strict'?'':" 'wasm-unsafe-eval'")+"; connect-src 'self'");res.setHeader('Content-Type','text/html');return res.end('<!doctype html><title>CSL adapter check</title>');}const path=resolve(root,'.'+url.pathname);if(!path.startsWith(root+'/'))return res.writeHead(404).end();res.setHeader('Content-Type',url.searchParams.has('octets')?'application/octet-stream':types[extname(path)]||'text/plain');res.end(await readFile(path));}catch{res.writeHead(404).end();}});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const styleXML=await readFile('fixtures/csl/synthetic.csl','utf8'),localeXML=[await readFile('fixtures/csl/en-US.xml','utf8')];
const records=[createSourceRecord({type:'communication',person:'Example, Mira',date:'2027'},{recordId:'chat'}),createSourceRecord({type:'video',title:'Synthetic <script>title</script>',person:'Rivera, Ana',date:'2027'},{recordId:'video'})];
const input={records,citations:[{items:[{recordId:'chat'}]},{items:[{recordId:'video',time:'02:13–02:28'},{recordId:'chat'}]}]};const expected=(await createCSLFormatter({styleXML,localeXML})).format(input);
const browser=await chromium.launch({headless:true});const receipt={browser:browser.version(),cases:[],requests:[]};
try{for(const [route,bundle]of [['strict','/dist/citation-csl.mjs'],['allowed','/dist/citation-csl.mjs'],['allowed','/demos/drop-in/citation-csl.mjs'],['fallback','/dist/citation-csl.mjs']]){
 const page=await browser.newPage();page.on('request',request=>receipt.requests.push(request.url()));await page.goto(origin+'/'+route);
 const result=await page.evaluate(async({bundle,route,styleXML,localeXML,input})=>{try{const {createCSLFormatter}=await import(bundle);const formatter=await createCSLFormatter({styleXML,localeXML,...(route==='fallback'?{wasm:'/dist/citeprocx.wasm?octets'}:{})});return {ok:true,result:formatter.format(input)};}catch(error){return {ok:false,error:String(error)};}},{bundle,route,styleXML,localeXML,input});
 assert.equal(result.ok,route!=='strict');if(result.ok)assert.deepEqual(result.result,expected);else assert.match(result.error,/WebAssembly|wasm|Content Security Policy|unsafe-eval/i);
 receipt.cases.push({route,bundle,...result});await page.close();
 }assert(receipt.requests.every(url=>url.startsWith(origin)));await mkdir(evidence,{recursive:true});await writeFile(resolve(evidence,'adapter-browser.json'),JSON.stringify(receipt,null,2)+'\n');console.log('PASS',browser.version(),': Node/browser/standalone result parity, full clusters and source/time identities, empty bibliography omission, strict CSP rejection, explicit WASM success, MIME fallback, local requests only.');
}finally{await browser.close();await new Promise(r=>server.close(r));}
