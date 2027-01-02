import {init,Style,Locale,Document,parseRuns} from 'citeprocx';
import {readCache,CACHE_SCHEMA,toCSL,httpsURL} from './records.mjs';
import {parseSourceTime} from './source-fields.mjs';

const forms=new Map([['parenthetical','shown'],['suppress-author','hidden'],['author-only','only']]);
const customFields=['inlineAuthor','citationText','citationParts','legalCitation','apaTitle'];
const looks=new Set(['italic','oblique','bold','light','smallCaps','underline','superscript','subscript','startsPart','paragraph','leftMargin','rightInline','indent']);
function text(value,name,{empty=false}={}){
 if(typeof value!=='string'||(!empty&&!value.trim())||value.length>1000000)throw new TypeError(`Supply ${name} as text.`);
 return value;
}
function runsOf(encoded){
 return parseRuns(encoded).map(run=>({text:run.text,looks:run.looks.filter(look=>looks.has(look)),...(httpsURL(run.link)&&{href:httpsURL(run.link)})}));
}
function output(encoded){const runs=runsOf(encoded);return {text:runs.map(run=>run.text).join(''),runs};}
function timeOf(value){
 if(typeof value==='string')return parseSourceTime(value);
 if(!value||typeof value!=='object'||!Number.isFinite(value.startSeconds)||value.startSeconds<0||value.endSeconds!==undefined&&(!Number.isFinite(value.endSeconds)||value.endSeconds<=value.startSeconds))throw new TypeError('Use a valid source time or range.');
 return parseSourceTime(String(value.startSeconds)+(value.endSeconds!==undefined?'..'+value.endSeconds:''));
}
function citeOf(item,index){
 if(!item||typeof item!=='object'||Array.isArray(item))throw new TypeError('Supply citation items with recordId.');
 const record=index.get(item.recordId);if(!record)throw new TypeError(`Unknown citation record ${String(item.recordId)}.`);
 const allowed=new Set(['recordId','form','locator','locatorKind','time','prefix','suffix']);
 if(Object.keys(item).some(key=>!allowed.has(key)))throw new TypeError('Use supported CSL citation fields.');
 const form=item.form===undefined?'parenthetical':item.form;if(!forms.has(form))throw new TypeError('This formatter supports parenthetical, suppress-author and author-only citations.');
 let time;if(item.time!==undefined){if(!['motion_picture','song'].includes(record.type))throw new TypeError('Use time only with a video or audio source.');if(item.locator!==undefined)throw new TypeError('Use time or locator, not both.');time=timeOf(item.time);}
 const cite={id:record.id,authors:forms.get(form)};
 for(const key of ['locator','prefix','suffix'])if(item[key]!==undefined)cite[key]=text(item[key],key,{empty:key!=='locator'});
 if(item.locatorKind!==undefined){if(item.locator===undefined)throw new TypeError('Supply a locator with its kind.');cite.label=text(item.locatorKind,'locator kind');}
 if(time){cite.label='timestamp';cite.locator=time.label;}
 return {cite,item:{recordId:record.id,...(time&&{time:{startSeconds:time.startSeconds,...(time.endSeconds!==undefined&&{endSeconds:time.endSeconds})}})}};
}
/** Optional, offline CSL formatting. Style and locale XML is host supplied; neither is fetched. Browser initialization loads the WASM asset. */
export async function createCSLFormatter({styleXML,localeXML=[],lang,wasm,limits}={}){
 text(styleXML,'CSL style XML');if(!Array.isArray(localeXML)||localeXML.some(xml=>typeof xml!=='string'))throw new TypeError('Supply locale XML as an array of strings.');
 if(lang!==undefined)text(lang,'locale language');
 await init(wasm);
 const style=Style.parse(styleXML,limits),locales=localeXML.map(xml=>Locale.parse(xml,limits));
 if(style.parent)throw new TypeError('Supply an independent CSL style, not a style linking to a parent.');
 const required=style.locales(lang);const supplied=new Set(locales.map(locale=>locale.lang));
 for(const locale of required)if(!supplied.has(locale))throw new TypeError(`Supply the required CSL locale ${locale}.`);
 return Object.freeze({
  processor:'citeprocx@0.6.0',style:{id:style.id,title:style.title},
  format({records,citations=[],uncited=[]}={}){
   if(!Array.isArray(records)||!Array.isArray(citations)||!Array.isArray(uncited))throw new TypeError('Supply records, citations and uncited arrays.');
   if(records.length>10000||citations.length>10000||uncited.length>10000)throw new TypeError('Format at most10000 records, citations or uncited IDs per document.');
   const index=readCache({schema:CACHE_SCHEMA,records}).byId,diagnostics=[];
   for(const record of index.values()){if(record.state!=='resolved')throw new TypeError(`Resolve or review source ${record.id} before CSL formatting.`);
    const fields=customFields.filter(key=>record[key]&&(typeof record[key]!=='object'||record[key].length));if(fields.length)diagnostics.push({code:'csl-record-override-not-applied',recordId:record.id,fields});
   }
   let totalItems=0;
   const clusters=citations.map(cluster=>{
    if(!cluster||!Array.isArray(cluster.items)||!cluster.items.length||cluster.items.length>1000)throw new TypeError('Supply each citation with one to1000 items.');
    totalItems+=cluster.items.length;if(totalItems>10000)throw new TypeError('Format at most10000 citation items per document.');
    if(Object.keys(cluster).some(key=>!['items','note'].includes(key)))throw new TypeError('Use supported CSL citation-cluster fields.');
    if(cluster.note!==undefined&&(!Number.isSafeInteger(cluster.note)||cluster.note<0))throw new TypeError('Use a nonnegative integer note number.');
    const items=cluster.items.map(item=>citeOf(item,index));return {cites:items.map(item=>item.cite),items:items.map(item=>item.item),...(cluster.note!==undefined&&{note:cluster.note})};
   });
   for(const id of uncited)if(!index.has(id))throw new TypeError(`Unknown uncited record ${String(id)}.`);
   const document=new Document(style,{locales,lang,limits,format:'runs',links:true});
   try{
    document.addReferences([...index.values()].map(toCSL));document.setUncited(uncited);
    for(const cluster of clusters)document.push({cites:cluster.cites,...(cluster.note!==undefined&&{note:cluster.note})});
    document.update();
    const bibliography=[];
    for(const entry of document.bibliography()){const rendered=output(entry.text);if(rendered.text.trim())bibliography.push({recordId:entry.id,...rendered});}
    const present=new Set(bibliography.map(entry=>entry.recordId));
    const omittedRecordIds=[...new Set([...clusters.flatMap(cluster=>cluster.items.map(item=>item.recordId)),...uncited])].filter(id=>!present.has(id));
    return {schema:'citation-inator.csl-document.v1',citations:document.citations().map((value,i)=>({items:clusters[i].items,...output(value)})),bibliography,omittedRecordIds,diagnostics};
   }finally{document.dispose();}
  }
 });
}
