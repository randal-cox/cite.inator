import {httpsURL,normalizeIdentifier} from './records.mjs';

/** Experimental owner-review contract; not yet a package export or permission service. */
export const MATERIALS_SCHEMA='inator.citation-materials.v1';
const roles=new Set(['full-text','supplement','appendix','dataset','code','protocol','slides','other']);
const accessStates=new Set(['public','restricted']);
const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const text=(value,name,max=240)=>{
 if(typeof value!=='string'||!value.trim()||value.length>max||/[\u0000-\u001f\u007f]/u.test(value))throw new TypeError('Invalid material '+name+'.');
 return value.trim();
};
const id=(value,name)=>{
 const result=text(value,name,200);
 if(result!==value||!/^[A-Za-z0-9][A-Za-z0-9._:+/-]*$/.test(result))throw new TypeError('Invalid material '+name+'.');
 return result;
};
const escape=value=>String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
function servedHref(value){
 const raw=typeof value==='string'?value.trim():'';
 if(raw.startsWith('/')&&!raw.startsWith('//')&&!/[\\\s]/u.test(raw)){
  const url=new URL(raw,'https://material.invalid');
  if(url.origin!=='https://material.invalid'||url.pathname.startsWith('//'))return '';
  return url.pathname+url.search+url.hash;
 }
 return httpsURL(value);
}

function target(value,knownRecordIds){
 if(!object(value))throw new TypeError('A material target is required.');
 if(value.kind==='document')return {kind:'document'};
 if(value.kind!=='work'||normalizeIdentifier('local:'+value.recordId)?.value!==value.recordId)throw new TypeError('Invalid material work target.');
 if(knownRecordIds&&!knownRecordIds.has(value.recordId))throw new TypeError('Unknown material work target.');
 return {kind:'work',recordId:value.recordId};
}
function file(value){
 if(!object(value))throw new TypeError('A material file is required.');
 const href=servedHref(value.href);
 if(!href)throw new TypeError('A material needs a credential-free HTTPS or same-origin address.');
 const mediaType=text(value.mediaType,'media type',120);
 if(!/^[a-z0-9][a-z0-9!#$&^_.+-]*\/[a-z0-9][a-z0-9!#$&^_.+-]*$/.test(mediaType))throw new TypeError('Invalid material media type.');
 const result={id:id(value.id,'file ID'),revision:id(value.revision,'file revision'),label:text(value.label,'file label'),mediaType,href};
 if(value.bytes!==undefined){if(!Number.isSafeInteger(value.bytes)||value.bytes<0)throw new TypeError('Invalid material file size.');result.bytes=value.bytes;}
 if(value.versionLabel!==undefined)result.versionLabel=text(value.versionLabel,'version label');
 return result;
}

/** Validate an already-authorized projection, selecting portable fields only.
 * The host must decide which bindings may be disclosed before calling this API.
 */
export function normalizeMaterialManifest(input,{knownRecordIds}={}){
 if(!object(input)||input.schema!==MATERIALS_SCHEMA||!Array.isArray(input.materials)||input.materials.length>256)throw new TypeError('Invalid material manifest.');
 if(knownRecordIds!==undefined&&!(knownRecordIds instanceof Set))throw new TypeError('Material record IDs must be a Set.');
 const seen=new Set();
 return {schema:MATERIALS_SCHEMA,documentId:id(input.documentId,'document ID'),documentRevision:id(input.documentRevision,'document revision'),materials:input.materials.map(item=>{
  if(!object(item)||!roles.has(item.role)||!accessStates.has(item.access))throw new TypeError('Invalid material role or access state.');
  const materialId=id(item.id,'ID');if(seen.has(materialId))throw new TypeError('Duplicate material ID.');seen.add(materialId);
  return {id:materialId,target:target(item.target,knownRecordIds),role:item.role,file:file(item.file),access:item.access};
 })};
}

/** Join exact bindings to a host's authorized file descriptions. null means omit.
 * No credentials, access rules or files are read by this module. The host must
 * supply durable served addresses, not temporary signed or browser object URLs.
 */
export async function projectMaterialManifest({documentId,documentRevision,bindings,describeFile},{knownRecordIds}={}){
 if(!Array.isArray(bindings)||bindings.length>256||typeof describeFile!=='function')throw new TypeError('Material bindings and a host description callback are required.');
 if(knownRecordIds!==undefined&&!(knownRecordIds instanceof Set))throw new TypeError('Material record IDs must be a Set.');
 const known=knownRecordIds===undefined?undefined:new Set(knownRecordIds);
 const selected=structuredClone(bindings),seen=new Set();
 const materials=[];
 for(const binding of selected){
  if(!object(binding)||!object(binding.asset)||!roles.has(binding.role))throw new TypeError('Invalid material binding.');
  const materialId=id(binding.id,'ID');if(seen.has(materialId))throw new TypeError('Duplicate material ID.');seen.add(materialId);
  const selectedTarget=target(binding.target,known);
  const reference={id:id(binding.asset.id,'file ID'),revision:id(binding.asset.revision,'file revision')};
  const description=await describeFile({...reference});
  if(description===null)continue;
  if(!object(description))throw new TypeError('Invalid material description.');
  // Snapshot before another callback can mutate a host's reused cache object.
  const selectedFile=file(description.file);
  if(selectedFile.id!==reference.id||selectedFile.revision!==reference.revision)throw new TypeError('Material description does not match the selected file revision.');
  materials.push({id:materialId,target:selectedTarget,role:binding.role,file:selectedFile,access:description.access});
 }
 return normalizeMaterialManifest({schema:MATERIALS_SCHEMA,documentId,documentRevision,materials},{knownRecordIds:known});
}

/** Human links and machine JSON derive from the same filtered, authorized view.
 * Role/work filters are presentation choices and cannot grant access.
 */
export function createMaterialView(input,{recordId,roles:visibleRoles}={}){
 const manifest=normalizeMaterialManifest(input);
 if(recordId!==undefined&&normalizeIdentifier('local:'+recordId)?.value!==recordId)throw new TypeError('Invalid material view work ID.');
 if(visibleRoles!==undefined&&(!Array.isArray(visibleRoles)||!visibleRoles.every(role=>roles.has(role))))throw new TypeError('Invalid material view roles.');
 manifest.materials=manifest.materials.filter(item=>(recordId===undefined||item.target.kind==='work'&&item.target.recordId===recordId)&&(!visibleRoles||visibleRoles.includes(item.role)));
 const format=type=>({'application/pdf':'PDF','text/csv':'CSV','text/plain':'Text','application/json':'JSON'}[type]||type);
 const icon='<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path fill="none" stroke="currentColor" d="M4 1.5h5l3 3v10H4zM9 1.5v3h3M6 8h4M6 11h4"/></svg>';
 const labels={'full-text':'Full text',supplement:'Supplement',appendix:'Appendix',dataset:'Dataset',code:'Code',protocol:'Protocol',slides:'Slides',other:'File'};
 const html=manifest.materials.length?'<ul data-citation-part="materials">'+manifest.materials.map(item=>{
  const description=[labels[item.role],format(item.file.mediaType),item.file.versionLabel,...(item.access==='restricted'?['Restricted access']:[])].filter(Boolean).join(' · ');
  return `<li data-citation-material="${escape(item.id)}" data-citation-role="${escape(item.role)}"><a href="${escape(item.file.href)}" data-file-id="${escape(item.file.id)}" data-file-revision="${escape(item.file.revision)}">${icon}<span>${escape(item.file.label)}</span> <span>${escape(description)}</span></a></li>`;
 }).join('')+'</ul>':'';
 const json=JSON.stringify(manifest).replace(/[<>&\u2028\u2029]/g,char=>'\\u'+char.charCodeAt(0).toString(16).padStart(4,'0'));
 return {manifest,html,json};
}
