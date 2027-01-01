import {createSourceRecord,parseSourceTime} from './source-fields.mjs';
import {formatRecordId} from './compiler.mjs';
import {readCache,normalizeRecord} from './records.mjs';
export {createSourceRecord,parseSourceTime,sourceDate} from './source-fields.mjs';
export const SOURCE_NAME_FIELDS=Object.freeze(['person','organization','director','director-literal']);
export {SOURCE_FORM_TYPES} from './source-types.mjs';
const aliases={personal_communication:'communication',motion_picture:'video',song:'audio'};
const escape=value=>String(value).replace(/[\\"{};|]/g,c=>'\\'+c);
const quoted=(name,value)=>`${name}:"${escape(value)}"`;
const name=person=>person.literal||person.family+(person.given||person.suffix?', '+(person.given||''):'')+(person.suffix?', '+person.suffix:'');
const hasValue=value=>value!==undefined&&value!==null&&value!==''&&(!Array.isArray(value)||value.length>0);
const identity=record=>{const {id,provenance,...fields}=normalizeRecord(record);return JSON.stringify(fields);};
function inlineUnsupported(message){const error=new TypeError(message);error.code='SOURCE_INLINE_UNREPRESENTABLE';throw error;}
function checkInlineRecord(record){
 if(!['personal_communication','webpage','motion_picture','song'].includes(record.type))inlineUnsupported('Keep this source type in its saved reference record.');
 const supported=new Set(['id','type','state','title','authors','directors','identifiers','issued','containerTitle','platform','medium','description','accessed','updated','provenance','retrievedAt']);
 for(const [field,value]of Object.entries(record))if(!supported.has(field)&&hasValue(value))inlineUnsupported(`Keep ${field} in the saved source record.`);
 if(record.identifiers.length>1||record.identifiers.some(id=>id.scheme!=='url'))inlineUnsupported('Keep all identifiers in the saved source record.');
 for(const person of [...record.authors,...(record.directors||[])])if(person.id||person.short)inlineUnsupported('Keep creator identity and display details in the saved source record.');
 for(const person of [...record.authors,...(record.directors||[])])if(!person.literal&&[person.family,person.given,person.suffix].some(value=>value?.includes(',')))inlineUnsupported('Keep this structured name in the saved source record.');
}
const date=parts=>parts?.map((part,index)=>index?String(part).padStart(2,'0'):String(part)).join('-');
/** Serialize a complete first use or a short reuse; it never writes a document. */
export function writeSourceCitation(input,{includeSource=true,time,citationKeyword='cite'}={}){
 const record=normalizeRecord(input),fields=[];
 if(record.state==='unresolved')throw new TypeError('Complete this source before inserting it.');
 const id=formatRecordId(record.id,{citationKeyword});
 if(includeSource){
  checkInlineRecord(record);
  fields.push('type:'+(aliases[record.type]||record.type));
  if(record.title)fields.push(quoted('title',record.title));
  for(const person of record.authors)fields.push(quoted(person.literal?'organization':'person',name(person)));
  for(const person of record.directors||[])fields.push(quoted(person.literal?'director-literal':'director',name(person)));
  if(record.issued)fields.push('date:'+date(record.issued));
  if(record.containerTitle)fields.push(quoted('site',record.containerTitle));
  if(record.platform)fields.push(quoted('platform',record.platform));
  if(record.medium)fields.push(quoted('medium',record.medium));
  if(record.description)fields.push(quoted('description',record.description));
  const url=record.identifiers.find(id=>id.scheme==='url')?.value;if(url)fields.push(quoted('url',url));
  for(const field of ['accessed','updated'])if(record[field])fields.push(field+':'+date(record[field]));
 }
 if(time!==undefined){
  if(!['motion_picture','song'].includes(record.type))throw new TypeError('A media time needs a video or audio source.');
  fields.push(quoted('time',parseSourceTime(time).label));
 }
 return `{${citationKeyword} ${id}${fields.length?' '+fields.join(' '):''}}`;
}
/** Stage source+marker together. The host owns committing, Cancel, Undo and revisions. */
export function prepareSourceCitation(fields,cache,{recordId,time,citationKeyword='cite',includeSource='auto',authors,directors}={}){
 const index=readCache(cache),base=recordId?index.byId.get(recordId):undefined;
 let record=createSourceRecord(fields,{recordId,base,authors,directors});
 const existing=index.byId.get(record.id);
 if(!recordId&&existing){if(identity(existing)!==identity(record))throw new TypeError('A source ID already exists. Select that source or allocate another ID.');record=existing;}
 index.byId.set(record.id,record);
 const next={schema:cache.schema,records:[...index.byId.values()]};
 readCache(next); // Duplicate DOI/URL ownership must not be silently reassigned.
 let source,diagnostics=[];
 try{source=writeSourceCitation(record,{time,citationKeyword,includeSource:includeSource!==false});}
 catch(error){if(includeSource!=='auto'||error.code!=='SOURCE_INLINE_UNREPRESENTABLE')throw error;source=writeSourceCitation(record,{time,citationKeyword,includeSource:false});diagnostics=[{code:'source-reference-snapshot-required',recordId:record.id}];}
 return {record,cache:next,source,diagnostics};
}
