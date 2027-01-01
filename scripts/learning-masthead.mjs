import {readFile,writeFile,mkdir,copyFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {parse,serialize,serializeOuter} from 'parse5';
import {masthead,footer,shell,rooted,readCitation,citeBody,licenseBody,usesBody,notices,esc} from '../learn/vendor/masthead-inator/kit/pages.mjs';
import {learningSite} from '../learn/site.config.mjs';
import {brandIconMarkup} from '../src/icons.mjs';
const vendor=new URL('../learn/vendor/masthead-inator/',import.meta.url);
const walk=(node,fn)=>{fn(node);for(const child of node.childNodes??[])walk(child,fn);};
const attr=(node,name)=>node.attrs?.find(a=>a.name===name)?.value;
const collect=(doc,predicate)=>{const result=[];walk(doc,node=>{if(predicate(node))result.push(node);});return result;};
const find=(doc,tag)=>collect(doc,node=>node.tagName===tag)[0];
function asset(href,route){
 if(/^[a-z]+:|^\/\//i.test(href))throw Error('Learning pages use local script/style assets: '+href);
 const url=new URL(href,'https://learning.invalid/'+route);
 if(url.origin!=='https://learning.invalid'||url.search||url.hash)throw Error('Unexpected learning asset: '+href);
 return decodeURIComponent(url.pathname.slice(1));
}
// Legacy product CSS owns the work surfaces, not the shared masthead/footer.
// :where keeps its original specificity. The vendored kit is never rewritten.
export function scopeLearningChrome(css){
 for(const [selector,excluded] of [['header','.mast'],['footer','.foot'],['nav','.mast nav, .foot nav'],['a','.mast a, .foot a'],['summary','.mast summary'],['details','.mast details']]){
  const re=new RegExp('(?<![\\w-])'+selector+'(?![\\w-])','g');
  css=css.replace(re,selector+':where(:not('+excluded+'))');
 }
 return css.replace(/\.brand(?![\w-])/g,'.brand:where(:not(.mast .brand))');
}
export async function verifyMastheadSource(){
 const source=JSON.parse(await readFile(new URL('SOURCE.json',vendor),'utf8'));
 for(const [file,expected] of Object.entries(source.files)){
  const actual=createHash('sha256').update(await readFile(new URL(file,vendor))).digest('hex');
  if(actual!==expected)throw Error('Masthead pinned file changed: '+file);
 }
 return source;
}
async function projects(root){
 const results=[
  {name:'Masthead.inator',href:'https://github.com/randal-cox/masthead.inator',by:'Masthead.inator contributors',version:'0.0.1',license:'MIT',text:'assets/masthead/LICENSE',what:'The shared website shell, menus, citation formats and information pages.'},
  {name:'draft.inator',href:'https://github.com/randal-cox/draft.inator',by:'Randal Cox and contributors',version:'0.3.0',license:'MIT',text:'host/DRAFT_LICENSE.txt',what:'The editor in the worked integration recipe.'},
  {name:'DOMPurify',href:'https://github.com/cure53/DOMPurify',by:'Cure53 and contributors',version:JSON.parse(await readFile('node_modules/dompurify/package.json','utf8')).version,license:'Apache-2.0 OR MPL-2.0',text:'assets/LEARNING_THIRD_PARTY.txt',more:[['DOMPurify’s MPL-2.0 alternative','assets/licenses/dompurify-mpl.txt']],what:'Sanitizes the Playground’s editable HTML preview.'}
 ];
 const entries=[['parse5','LICENSE','HTML parsing'],['marked','LICENSE.md','Markdown rendering'],['entities','LICENSE','HTML entity parsing'],['@noble/hashes','LICENSE','Exact-input content hashes'],['fflate','LICENSE','Local ZIP and native-document archives'],['@xmldom/xmldom','LICENSE','Native-document XML parsing'],['pdfjs-dist','LICENSE','Local PDF text extraction'],['@citation-js/core','LICENSE.md','Bibliography interchange'],['@citation-js/plugin-bibtex','LICENSE.md','BibTeX parsing'],['@citation-js/plugin-ris','LICENSE.md','RIS parsing'],['@citation-js/name','../core/LICENSE.md','Bibliographic names'],['@citation-js/date','../core/LICENSE.md','Bibliographic dates'],['moo','LICENSE','Bibliography tokenization'],['sync-fetch-undici','LICENSE','Bibliography adapter support'],['whatwg-mimetype','LICENSE.txt','Bibliography media-type parsing']];
 await mkdir(root+'/assets/licenses',{recursive:true});
 await copyFile('node_modules/dompurify/LICENSE-MPL',root+'/assets/licenses/dompurify-mpl.txt');
 for(const [name,file,what] of entries){
  const pkg=JSON.parse(await readFile(`node_modules/${name}/package.json`,'utf8')),licensePath='assets/licenses/'+name.replaceAll('/','-').replace('@','')+'.txt';
  await copyFile(`node_modules/${name}/${file}`,root+'/'+licensePath);
  const repository=typeof pkg.repository==='string'?pkg.repository:pkg.repository?.url;
  let href=(pkg.homepage||repository||'https://www.npmjs.com/package/'+name).replace(/^git\+/,'').replace(/^git:\/\//,'https://').replace(/\.git$/,'');
  if(!/^https?:\/\//.test(href))href='https://github.com/'+href;
  results.push({name,href,by:typeof pkg.author==='string'?pkg.author:pkg.author?.name||name+' contributors',version:pkg.version,license:typeof pkg.license==='string'?pkg.license:'See license',text:licensePath,what:what+'.'});
 }
 const logos=JSON.parse(await readFile('learn/vendor/project-logos/SOURCE.json','utf8'));
 await mkdir(root+'/assets/project-logos',{recursive:true});
 for(const entry of logos.files){const bytes=await readFile('learn/vendor/project-logos/'+entry.file);if(createHash('sha256').update(bytes).digest('hex')!==entry.sha256)throw Error('Project logo pin changed: '+entry.file);await writeFile(root+'/assets/project-logos/'+entry.file,bytes);}
 await copyFile('learn/vendor/project-logos/SOURCE.json',root+'/assets/project-logos/SOURCE.json');
 const named={'Masthead.inator':'masthead.svg','draft.inator':'draft.svg',parse5:'parse5.png',marked:'marked.svg','pdfjs-dist':'pdfjs.svg'};
 for(const project of results){const logo=named[project.name]||(project.name.startsWith('@citation-js/')?'citation-js.png':null);if(logo)project.logo='assets/project-logos/'+logo;}
 return results;
}
export async function applyLearningMasthead({root='site',routes,version,description}){
 const source=await verifyMastheadSource();await mkdir(root+'/assets/masthead',{recursive:true});
 for(const name of ['masthead.css','kit.css','kit.js','cite-mark.svg'])await copyFile(new URL('kit/'+name,vendor),root+'/assets/masthead/'+name);
 for(const name of ['LICENSE','SOURCE.json'])await copyFile(new URL(name,vendor),root+'/assets/masthead/'+name);
 await writeFile(root+'/assets/cite-mark.svg',brandIconMarkup.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" '));
 await copyFile('learn/masthead-site.css',root+'/masthead-site.css');
 const site=learningSite({version,projects:await projects(root)}),citation=readCitation(await readFile('CITATION.cff','utf8'));
 if(citation.version!==version||citation.title!=='cite.inator')throw Error('Site citation and package identity disagree.');
 const texts=new Map();for(const file of [site.license.text,...site.uses.projects.flatMap(p=>[p.text,...(p.more??[]).map(([,file])=>file)])])texts.set(file,await readFile(root+'/'+file,'utf8'));
 texts.set('site/pages/license-summary.html',await readFile('learn/license-summary.html','utf8'));
 const read=file=>{if(!texts.has(file))throw Error('Undeclared site notice: '+file);return texts.get(file);};
 const info={
  [site.cite.page]:{title:'How to cite · cite.inator',body:citeBody(site,citation)},
  [site.license.page]:{title:'License · cite.inator',body:licenseBody(site,read(site.license.text),read)},
  [site.uses.page]:{title:'Built with · cite.inator',body:usesBody(site,read)}
 };
 await writeFile(root+'/'+site.uses.notices,notices(site,read));
 const csp="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob: https:; connect-src 'self' https:; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-src 'self'; form-action 'self'";
 for(const route of routes.filter(name=>name.endsWith('.html'))){
  let title,body,mainAttrs='',kind='learning-site',styles=[],scripts=[],refresh=[];
  if(info[route])({title,body}=info[route]);
  else{
   const doc=parse(await readFile(root+'/'+route,'utf8')),head=find(doc,'head'),main=find(doc,'main'),bodyNode=find(doc,'body');
   title=serialize(find(head,'title'));
   if(!main){if(route!=='tutorials.html')throw Error('Learning page lacks main content: '+route);body=serialize(bodyNode);}else{
    // Inert configuration is data, not an inline executable script. Existing
    // clients read it by ID/textContent; keep that contract under strict CSP.
    for(const node of collect(doc,n=>n.tagName==='script'&&!attr(n,'src'))){
     if(attr(node,'type')!=='application/json')throw Error('Inline executable script in learning page: '+route);
     node.tagName=node.nodeName='div';node.attrs=node.attrs.filter(a=>a.name!=='type');node.attrs.push({name:'hidden',value:''});
    }
    body=serialize(main);
    mainAttrs=(main.attrs??[]).filter(a=>a.name!=='id').map(a=>' '+a.name+'="'+esc(a.value)+'"').join('');
    if(attr(main,'id')&&attr(main,'id')!=='main')body='<span id="'+esc(attr(main,'id'))+'"></span>'+body;
    const data=collect(doc,n=>n.tagName==='div'&&n.attrs?.some(a=>a.name==='hidden')&&attr(n,'id')==='citation-import-config');
    for(const node of data)if(!collect(main,n=>n===node).length)body=serializeOuter(node)+body;
   }
   kind=(attr(bodyNode,'class')??'')+' learning-site';
   styles=collect(head,n=>n.tagName==='link'&&attr(n,'rel')==='stylesheet').map(n=>asset(attr(n,'href'),route));
   scripts=collect(doc,n=>n.tagName==='script'&&attr(n,'src')).map(n=>asset(attr(n,'src'),route)).filter(s=>s!=='assets/learning-footer.mjs');
   refresh=collect(head,n=>n.tagName==='meta'&&attr(n,'http-equiv')?.toLowerCase()==='refresh');
   if(route==='host/index.html'){
    const footer=find(bodyNode,'footer');if(footer)body+='<aside class="upstream-credit">'+serialize(footer)+'</aside>';
   }
  }
  const sharedPage=Boolean(info[route]||route==='index.html');
  styles=sharedPage?['masthead-site.css']:[...new Set(['assets/masthead/masthead.css','learning.css',...styles,'assets/citation-inspector.css','masthead-site.css'])];
  scripts=[...new Set([...scripts,'assets/learning-footer.mjs'])];
  const depth=route.split('/').length-1,prefix=depth?'../'.repeat(depth):'./';
  const page=sharedPage?shell(site,{title,description:esc(description),body,kind:kind+' information-page',styles,scripts,csp}):`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="${csp}"><title>${title}</title><meta name="description" content="${esc(description)}"><link rel="icon" href="@${site.icon}">${styles.map(s=>'<link rel="stylesheet" href="@'+s+'">').join('')}<script src="@${site.kit}kit.js" defer></script></head><body class="${esc(kind)}">${masthead(site)}<main id="main"${mainAttrs}>${body}</main>${footer(site)}${scripts.map(s=>'<script '+(/\.mjs$/.test(s)?'type="module" ':'')+'src="@'+s+'"></script>').join('')}</body></html>`;
  let html=rooted(page,prefix);
  if(refresh.length)html=html.replace('</head>',refresh.map(node=>serializeOuter(node)).join('')+'\n</head>');
  await writeFile(root+'/'+route,html);
 }
 // Scope only product-owned legacy styles; no changes to reader/editor/kit CSS.
 for(const file of ['learning.css','import/import-demo.css','import/bibliography.css','tools/article-tools-demo.css','host/host.css'])await writeFile(root+'/'+file,scopeLearningChrome(await readFile(root+'/'+file,'utf8')));
 return {version:source.version,commit:source.commit,projects:site.uses.projects.length};
}
