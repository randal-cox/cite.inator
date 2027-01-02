import {createCSLFormatter} from '../../dist/citation-csl.mjs';
import {compileCitations} from '../../dist/citation-compiler.mjs';
import {createSourceDialog} from '../../dist/citation-sources.mjs';
import '../../dist/citation-inspector.mjs';
const source=document.querySelector('#source'),preview=document.querySelector('#preview'),status=document.querySelector('#format-status'),add=document.querySelector('#add');
let cache={schema:'citation-inator.cache.v1',records:[]};
try{
 const [styleXML,englishXML]=await Promise.all(['synthetic.csl','en-US.xml'].map(async file=>{const response=await fetch('../../fixtures/csl/'+file);if(!response.ok)throw new Error('Could not load the citation style. Reload this page.');return response.text();}));
 const formatter=await createCSLFormatter({styleXML,localeXML:[englishXML]});
 function compiled(text,working=cache){const result=compileCitations(text,working,{formatter,namespace:'sources'});if(result.diagnostics.some(item=>item.state==='malformed'))throw new Error('Check the citation text.');return result;}
 function commit(text,working,result){const records=new Map(working.records.map(record=>[record.id,record]));for(const record of result.cache.records)records.set(record.id,record);cache={schema:cache.schema,records:[...records.values()]};source.value=text;preview.cache=result.cache;preview.innerHTML=result.html;status.textContent='';}
 function render(){try{commit(source.value,cache,compiled(source.value));}catch(error){status.textContent=error.message;}}
 source.addEventListener('input',render);render();add.disabled=false;
 add.addEventListener('click',()=>{const start=source.selectionStart,end=source.selectionEnd,before=source.value;
  const insertion=tag=>{const left=before.slice(0,start),right=before.slice(end),leading=left&&!/\s$|[([{]$/.test(left)?' ':'',trailing=/^[\p{L}\p{N}]/u.test(right)?' ':'';return left+leading+tag+trailing+right;};
  const editor=createSourceDialog(document.body,{cache,formatPreview(next){const result=compiled(insertion(next.source),next.cache);return result.citationDescriptions.find(cluster=>cluster.items.some(item=>item.recordId===next.record.id))?.text||'';},onSave(next){if(source.value!==before)throw new Error('The document changed. Close this dialog and try again.');const text=insertion(next.source),result=compiled(text,next.cache);commit(text,next.cache,result);}});editor.open();editor.element.addEventListener('close',()=>editor.destroy(),{once:true});
 });
}catch(error){status.textContent=error.message||'Could not load citations. Reload this page.';}
