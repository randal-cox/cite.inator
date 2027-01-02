import {httpsURL} from './records.mjs';

// Keep the core independent of any processor, WASM loader or style data.
function partsOf(value){
 if(!value||typeof value.text!=='string'||!Array.isArray(value.runs)||value.runs.some(run=>typeof run?.text!=='string'||!Array.isArray(run.looks))||value.runs.map(run=>run.text).join('')!==value.text)throw new TypeError('The formatter returned invalid structured text.');
 return value.runs.map(run=>{
  if(run.looks.some(look=>!['italic','bold','startsPart'].includes(look)))throw new TypeError('This CSL layout needs formatting the citation compiler does not yet support. Use the structured formatter output.');
  return {text:run.text,...(run.looks.includes('italic')&&{emphasis:'italic'}),...(run.looks.includes('bold')&&{strong:true}),...(httpsURL(run.href)&&{href:httpsURL(run.href)})};
 });
}
export function prepareFormattedDocument(formatter,blocks,entries,{citationStyle,suffixScope,reprintYear}){
 if(!formatter||typeof formatter.format!=='function')throw new TypeError('Supply an initialized document formatter.');
 if(citationStyle!=='default'||suffixScope!=='fragment'||reprintYear!=='both')throw new TypeError('The CSL formatter owns style, year and disambiguation settings. Remove the legacy citationStyle, suffixScope or reprintYear override.');
 if(formatter.style?.usesNotes)throw new TypeError('The citation compiler currently supports in-text CSL styles. Use the structured formatter API for note styles.');
 const tokens=blocks.flat().filter(token=>token.type==='citation');
 const citations=tokens.map(token=>({items:token.items.map(item=>{
  if(item.label)throw new TypeError('Custom citation labels are not supported with the CSL formatter.');
  const value={recordId:item.entry.record.id,form:item.form};
  for(const field of ['prefix','suffix'])if(item[field]!==undefined)value[field]=item[field];
  if(item.time)value.time=item.time;
  else if(item.locator){value.locator=item.locator;if(item.locatorKind)value.locatorKind=item.locatorKind;}
  return value;
 })}));
 const cited=new Set(citations.flatMap(cluster=>cluster.items.map(item=>item.recordId)));
 const result=formatter.format({records:entries.map(entry=>entry.record),citations,uncited:entries.filter(entry=>!cited.has(entry.record.id)).map(entry=>entry.record.id)});
 if(result?.schema!=='citation-inator.csl-document.v1'||!Array.isArray(result.citations)||result.citations.length!==tokens.length||!Array.isArray(result.bibliography)||!Array.isArray(result.sourcePreviews)||!Array.isArray(result.diagnostics))throw new TypeError('Use a current compatible document formatter.');
 const known=new Set(entries.map(entry=>entry.record.id)),bibliography=new Map(),previews=new Map();
 for(const [values,target]of [[result.bibliography,bibliography],[result.sourcePreviews,previews]])for(const value of values){if(!known.has(value.recordId)||target.has(value.recordId))throw new TypeError('The formatter returned an unknown or duplicate source.');target.set(value.recordId,partsOf(value));}
 for(const id of known)if(!previews.has(id)||!previews.get(id).map(part=>part.text).join('').trim())throw new TypeError('The formatter omitted a source preview.');
 for(const [i,token]of tokens.entries()){
  const value=result.citations[i];if(!Array.isArray(value.items)||value.items.length!==token.items.length||value.items.some((item,j)=>item.recordId!==token.items[j].entry.record.id))throw new TypeError('The formatter changed citation source membership.');
  if(typeof value.text!=='string'||!value.text.trim())throw new TypeError('The CSL style produced an empty citation.');
  token.formatted={text:value.text,parts:partsOf(value)};
 }
 const order=new Map(result.bibliography.map((entry,i)=>[entry.recordId,i]));
 return {bibliography,previews,order,diagnostics:result.diagnostics,hasNote:id=>bibliography.has(id)};
}
