import {compileCitations} from '../../dist/citation-compiler.mjs';
import {createSourceDialog} from '../../dist/citation-sources.mjs';
let cache={schema:'citation-inator.cache.v1',records:[]},record;
const source=document.querySelector('#source'),edit=document.querySelector('#edit');
function show(existing){const editor=createSourceDialog(document.body,{cache,record:existing,onSave(next){cache=next.cache;record=next.record;source.value=next.source;document.querySelector('#summary').textContent=record.title||record.authors.map(p=>p.literal||[p.given,p.family].filter(Boolean).join(' ')).join(', ');edit.hidden=false;}});editor.open();editor.element.addEventListener('close',()=>editor.destroy(),{once:true});}
document.querySelector('#add').addEventListener('click',()=>show());edit.addEventListener('click',()=>show(record));

source.addEventListener('input',()=>{
 const status=document.querySelector('#source-status');
 try{
  const result=compileCitations(source.value,cache);
  if(result.diagnostics.some(d=>d.state==='malformed')){status.textContent='Check the citation text.';return;}
  const records=new Map(cache.records.map(record=>[record.id,record]));for(const item of result.cache.records)records.set(item.id,item);cache={schema:cache.schema,records:[...records.values()]};
  record=result.cache.records[0]||record;status.textContent='';edit.hidden=!record;
  document.querySelector('#summary').textContent=record?(record.title||record.authors.map(p=>p.literal||[p.given,p.family].filter(Boolean).join(' ')).join(', ')):'No source added.';
 }catch(error){status.textContent=error.message;}
});
