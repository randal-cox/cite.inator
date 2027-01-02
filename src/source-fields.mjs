import {normalizeRecord,normalizeIdentifier,canonicalIdentifierKey,dateParts,httpsURL,localRecordId} from './records.mjs';
import {sourceType} from './source-types.mjs';

export const SOURCE_FIELDS=new Set(['type','person','organization','director','director-literal','title','date','url','site','platform','description','accessed','updated','medium']);
export const INLINE_SOURCE_FIELDS=new Set([...SOURCE_FIELDS].filter(field=>field!=='medium'));
export const REPEATED_SOURCE_FIELDS=new Set(['person','organization','director','director-literal']);
const textFields={title:'title',site:'containerTitle',platform:'platform',description:'description',medium:'medium'};

export function sourceDate(value){
 if(typeof value!=='string'||!/^\d{4}(?:-\d{2}(?:-\d{2})?)?$/.test(value))throw new TypeError('Use a source date as YYYY, YYYY-MM or YYYY-MM-DD.');
 const date=dateParts(value.split('-').map(Number));if(!date)throw new TypeError('Use a real source date.');return date;
}
function person(value){
 if(typeof value!=='string'||!value.trim()||value.length>1000)throw new TypeError('Supply a name.');
 const parts=value.split(',').map(x=>x.trim());
 if(parts.length>3||!parts[0])throw new TypeError('Use Family, Given for a person name.');
 // A name without a comma is retained literally, never guessed into name parts.
 return parts.length===1?{literal:parts[0]}:{family:parts[0],...(parts[1]&&{given:parts[1]}),...(parts[2]&&{suffix:parts[2]})};
}
export function sourceFieldValue(field,value){
 if(!SOURCE_FIELDS.has(field)||typeof value!=='string'||!value.trim()||value.length>8192)throw new TypeError('Supply a valid source field.');
 value=value.trim();
 if(field==='type'){const type=sourceType(value);if(!type)throw new TypeError('Choose a supported source type.');return type;}
 if(['date','accessed','updated'].includes(field))return sourceDate(value);
 if(field==='url'){const url=httpsURL(value);if(!url)throw new TypeError('Use an HTTPS source URL.');return url;}
 if(['person','director'].includes(field))return person(value);
 if(['organization','director-literal'].includes(field))return {literal:value};
 return value;
}
export function sourceRecordFields(fields){
 const result={};
 for(const [field,raw] of Object.entries(fields)){
  const values=REPEATED_SOURCE_FIELDS.has(field)?(Array.isArray(raw)?raw:[raw]):[raw];
  if(values.length>100)throw new RangeError('Use at most 100 creators.');
  for(const rawValue of values){
   const value=sourceFieldValue(field,rawValue);
   if(field==='type')result.type=value;
   else if(field==='date')result.issued=value;
   else if(['accessed','updated'].includes(field))result[field]=value;
   else if(field==='url')result.identifiers=[{scheme:'url',value}];
   else if(['person','organization'].includes(field))(result.authors||=[]).push(value);
   else if(['director','director-literal'].includes(field))(result.directors||=[]).push(value);
   else result[textFields[field]]=value;
  }
 }
 return result;
}
function replacePrimaryURL(prior=[],replacement=[]){
 const first=prior.findIndex(id=>id.scheme==='url');
 return first<0?[...prior,...replacement]:prior.flatMap((id,index)=>index===first?replacement:[id]);
}
/** Pure manual-source creation; no provider request, file access or persistence. */
export function createSourceRecord(fields,{recordId,base,authors,directors}={}){
 if(!fields||typeof fields!=='object'||Array.isArray(fields))throw new TypeError('Supply source fields.');
 if(Object.keys(fields).some(field=>!SOURCE_FIELDS.has(field)))throw new TypeError('Use supported source fields.');
 const clears=Object.entries(fields).filter(([,value])=>value===''||value===null).map(([field])=>field);
 const supplied=sourceRecordFields(Object.fromEntries(Object.entries(fields).filter(([field])=>!clears.includes(field)))),type=supplied.type||base?.type;
 if(!type)throw new TypeError('Choose a type for the new source.');
 const input={...base,...supplied,type,state:'resolved',...(authors!==undefined&&{authors}),...(directors!==undefined&&{directors})};
 for(const field of clears){if(field==='date')input.issued=null;else if(['accessed','updated'].includes(field))delete input[field];else if(textFields[field])input[textFields[field]]='';else if(field==='url')input.identifiers=replacePrimaryURL(base?.identifiers,[]);else if(field==='type')throw new TypeError('Choose a source type.');}
 if(type==='personal_communication'){
  if(!input.authors?.length)throw new TypeError('Name the person or organization for this communication.');
 }else if(!input.title?.trim())throw new TypeError('Give this source a title.');
 if(supplied.identifiers)input.identifiers=replacePrimaryURL(base?.identifiers,supplied.identifiers);
 if(type==='webpage'&&input.platform&&!input.containerTitle)input.containerTitle=input.platform;
 const identity=normalizeRecord({...input,id:'source-pending'});delete identity.id;delete identity.provenance;
 input.id=recordId||base?.id||localRecordId('source',JSON.stringify(identity));
 const id=normalizeIdentifier('local:'+input.id);if(!id)throw new TypeError('Use a stable local source ID.');
 const record=normalizeRecord(input);
 if(record.state==='unresolved')throw new TypeError('Complete the source details.');
 return record;
}
/** Resolve document-authored source fields before ordinary reference planning. */
export function applySourceDeclarations(blocks,index){
 const declarations=new Map();
 for(const token of blocks.flat())for(const item of token.items||[]){
  if(!item.sourceFields)continue;
  const canonical=canonicalIdentifierKey(item.identifier);
  const bound=item.identifier.scheme==='local'?index.byId.get(item.identifier.value):index.byIdentifier.get(canonical);
  const key=bound?'local:'+bound.id:canonical,prior=declarations.get(key)||{};
  const normalized=sourceRecordFields(item.sourceFields);
  if(item.sourceCreatorOrder?.length)normalized.authors=item.sourceCreatorOrder.map(({field,value})=>sourceFieldValue(field,value));
  for(const [field,value] of Object.entries(normalized)){
   if(Object.hasOwn(prior,field)&&JSON.stringify(prior[field])!==JSON.stringify(value))throw new TypeError(`Conflicting ${field} declarations for ${item.identifier.value}.`);
   prior[field]=value;
  }
  declarations.set(key,prior);
 }
 for(const [key,supplied] of declarations){
  const identifier=normalizeIdentifier(key);
  const base=identifier.scheme==='local'?index.byId.get(identifier.value):index.byIdentifier.get(key);
  const type=supplied.type||base?.type;
  if(!type)throw new TypeError(`Supply type: for the new source ${identifier.value}.`);
  const input={...base,...supplied,type,id:base?.id||(identifier.scheme==='local'?identifier.value:localRecordId('source',key)),state:'resolved'};
  if(supplied.identifiers)input.identifiers=replacePrimaryURL(base?.identifiers,supplied.identifiers);
  if(identifier.scheme!=='local'&&!input.identifiers?.some(id=>canonicalIdentifierKey(id)===key))input.identifiers=[...(input.identifiers||[]),identifier];
  if(type==='personal_communication'&&!input.authors?.length)throw new TypeError(`Name the person for ${input.id}.`);
  if(type!=='personal_communication'&&!input.title?.trim())throw new TypeError(`Give ${input.id} a title.`);
  const changed=Object.keys(supplied).filter(field=>JSON.stringify(base?.[field])!==JSON.stringify(input[field]));
  if(changed.length)input.provenance=[...(base?.provenance||[]),{provider:'Document author',note:JSON.stringify({sourceDeclaration:supplied,prior:Object.fromEntries(changed.map(field=>[field,base?.[field]??null]))})}];
  const record=normalizeRecord(input);
  if(record.state==='unresolved')throw new TypeError(`Complete source ${record.id}.`);
  for(const id of record.identifiers){const owner=index.byIdentifier.get(canonicalIdentifierKey(id));if(owner&&owner.id!==record.id)throw new TypeError(`Source identifier already belongs to ${owner.id}.`);}
  index.byId.set(record.id,record);
  for(const [key,owner] of index.byIdentifier)if(owner.id===record.id)index.byIdentifier.delete(key);
  for(const id of record.identifiers)index.byIdentifier.set(canonicalIdentifierKey(id),record);
 }
}

function seconds(value){
 if(!/^(?:\d+:){0,2}\d+(?:\.\d{1,3})?$/.test(value))throw new TypeError('Use seconds, MM:SS or HH:MM:SS for a media time.');
 const parts=value.split(':').map(Number);
 if(parts.length>1&&parts.at(-1)>=60||parts.length===3&&parts[1]>=60)throw new TypeError('Minutes and seconds after a colon must be below 60.');
 const total=parts.reduce((sum,value)=>sum*60+value,0);
 if(!Number.isFinite(total)||!Number.isSafeInteger(Math.round(total*1000)))throw new RangeError('Media time is too large.');
 return total;
}
function timeLabel(value){
 const millis=Math.round(value*1000),total=Math.floor(millis/1000),hours=Math.floor(total/3600),minutes=Math.floor(total/60)%60;
 const tail=String(total%60).padStart(2,'0')+(millis%1000?'.'+String(millis%1000).padStart(3,'0').replace(/0+$/,''):'');
 return hours?`${hours}:${String(minutes).padStart(2,'0')}:${tail}`:`${String(Math.floor(total/60)).padStart(2,'0')}:${tail}`;
}
export function parseSourceTime(value){
 if(value&&typeof value==='object'){if(!Number.isFinite(value.startSeconds)||value.startSeconds<0||value.endSeconds!==undefined&&(!Number.isFinite(value.endSeconds)||value.endSeconds<=value.startSeconds))throw new TypeError('Use a valid source time or range.');value=String(value.startSeconds)+(value.endSeconds!==undefined?'..'+value.endSeconds:'');}
 if(typeof value!=='string'||value.length>80)throw new TypeError('Supply a media time or range.');
 const parts=value.trim().split(/\s*(?:–|—|\.\.|-)\s*/);
 if(parts.length<1||parts.length>2||parts.some(x=>!x))throw new TypeError('Use one media time or a start–end range.');
 const startSeconds=seconds(parts[0]),endSeconds=parts.length===2?seconds(parts[1]):undefined;
 if(endSeconds!==undefined&&endSeconds<=startSeconds)throw new TypeError('The end time must follow the start time.');
 return {startSeconds,...(endSeconds!==undefined&&{endSeconds}),label:timeLabel(startSeconds)+(endSeconds!==undefined?'–'+timeLabel(endSeconds):'')};
}
