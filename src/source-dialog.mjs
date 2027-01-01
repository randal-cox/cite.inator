import {readCache,normalizeRecord} from './records.mjs';
import {prepareSourceCitation,SOURCE_FORM_TYPES} from './source-authoring.mjs';

/** Native modal source editor. Persistence and formatting are host callbacks. */
export function createSourceDialog(container,{cache,record,onSave,formatPreview,citationKeyword='cite',time}={}){
 if(!container?.ownerDocument||typeof onSave!=='function')throw new TypeError('Supply a container and a source-save callback.');
 if(record&&!SOURCE_FORM_TYPES.some(t=>t.recordType===record.type))throw new TypeError('This source type is not available in this form.');
 const sourceIndex=readCache(cache||{schema:'citation-inator.cache.v1',records:[]});
 if(record){const selected=normalizeRecord(record),current=sourceIndex.byId.get(selected.id);if(current&&JSON.stringify(current)!==JSON.stringify(selected))throw new TypeError('The source changed. Reopen it before editing.');sourceIndex.byId.set(selected.id,selected);}
 const sourceCache={schema:'citation-inator.cache.v1',records:[...sourceIndex.byId.values()]};
 const hadTitle=Boolean(record?.title),hadURL=Boolean(record?.identifiers?.some(id=>id.scheme==='url'));
 const document=container.ownerDocument,dialog=document.createElement('dialog');dialog.className='ci-source-dialog';
 const node=(tag,text,className)=>{const el=document.createElement(tag);if(text)el.textContent=text;if(className)el.className=className;return el;};
 const heading=node('h2',record?'Edit source':'Add a source');heading.id='ci-source-title-'+Math.random().toString(36).slice(2);dialog.setAttribute('aria-labelledby',heading.id);
 const form=node('form'),layout=node('div',null,'ci-source-layout'),fields=node('div',null,'ci-source-fields'),preview=node('aside',null,'ci-source-preview');
 const sourcePreview=node('p'),tagPreview=node('pre'),error=node('p',null,'ci-source-error');error.setAttribute('role','alert');error.hidden=true;
 const controls={};
 function field(name,label,{type='text',options,placeholder}={}){
  const wrap=node('label',label),input=document.createElement(options?'select':'input');input.name=name;
  input.setAttribute('aria-label',label);
  if(options)for(const [value,text]of options){const item=node('option',text);item.value=value;input.append(item);}else input.type=type;
  if(placeholder)input.placeholder=placeholder;wrap.append(input);fields.append(wrap);controls[name]={wrap,input};return input;
 }
 const type=field('type','Source type',{options:SOURCE_FORM_TYPES.map(t=>[t.id,t.label])});
 const creators=node('fieldset'),creatorLegend=node('legend','Creators'),creatorRows=node('div'),addCreator=node('button','Add creator');addCreator.type='button';creators.append(creatorLegend,creatorRows,addCreator);fields.append(creators);const rows=[];
 function creatorRow(person={},role='person'){
  const row=node('div',null,'ci-source-creator'),roleLabel=node('label','Role'),roleInput=document.createElement('select');
  for(const [value,text]of [['person','Creator'],['director','Director']]){const option=node('option',text);option.value=value;roleInput.append(option);}roleInput.value=role;roleInput.setAttribute('aria-label','Role');roleLabel.append(roleInput);
  const kindLabel=node('label','Name type'),kind=document.createElement('select');for(const [value,text]of [['person','Person'],['organization','Organization']]){const option=node('option',text);option.value=value;kind.append(option);}kind.value=person.literal?'organization':'person';kind.setAttribute('aria-label','Name type');kindLabel.append(kind);
  const input=(label,value='')=>{const wrap=node('label',label),el=document.createElement('input');el.value=value;wrap.append(el);return {wrap,input:el};};
  const given=input('Given name',person.given||''),family=input('Family name',person.family||''),organization=input('Organization name',person.literal||''),suffix=input('Suffix',person.suffix||'');
  const nameDetails=node('details'),nameSummary=node('summary','More name details');nameDetails.open=Boolean(person.suffix);nameDetails.append(nameSummary,suffix.wrap);
  const remove=node('button','Remove creator');remove.type='button';row.append(roleLabel,kindLabel,given.wrap,family.wrap,organization.wrap,nameDetails,remove);creatorRows.append(row);
  const model={row,roleInput,kind,given,family,organization,suffix,nameDetails,original:{...person}};rows.push(model);
  remove.addEventListener('click',()=>{rows.splice(rows.indexOf(model),1);row.remove();previewSource();});
  return model;
 }
 addCreator.addEventListener('click',()=>{creatorRow();previewSource();rows.at(-1).kind.focus();});
 const title=field('title','Title'),date=field('date','Date',{placeholder:'YYYY-MM-DD'});
 const medium=field('medium','Medium',{options:[['conversation','Conversation'],['email','Email'],['letter','Letter'],['message','Message'],['interview','Interview'],['other','Other']]});
 const url=field('url','URL',{type:'url'}),site=field('site','Website name'),platform=field('platform','Platform');
 const accessed=field('accessed','Accessed',{placeholder:'YYYY-MM-DD'}),passage=field('time','Time or range',{placeholder:'02:13–02:28'});
 const more=node('details'),moreTitle=node('summary','More details'),descriptionLabel=node('label','Description'),description=document.createElement('textarea');description.name='description';descriptionLabel.append(description);more.append(moreTitle,descriptionLabel);fields.append(more);
 const previewHeading=node('h3','Preview'),notation=node('details'),notationTitle=node('summary','Citation tag');notation.append(notationTitle,tagPreview);preview.append(previewHeading,sourcePreview,notation);
 layout.append(fields,preview);
 const actions=node('div',null,'ci-source-actions'),cancel=node('button','Cancel'),save=node('button',record?'Save source':'Insert citation');cancel.type='button';save.type='submit';actions.append(cancel,save);
 form.append(heading,layout,error,actions);dialog.append(form);container.append(dialog);
 let saving=false,closed=false,previousFocus;
 const alias={personal_communication:'communication',motion_picture:'video',song:'audio'};type.value=alias[record?.type]||record?.type||'communication';
 if(!type.value)type.value='communication';
 for(const author of record?.authors||[])creatorRow(author);for(const director of record?.directors||[])creatorRow(director,'director');if(!rows.length)creatorRow();
 const dateText=value=>value?.map((n,i)=>i?String(n).padStart(2,'0'):String(n)).join('-')||'';
 title.value=record?.title||'';date.value=dateText(record?.issued);url.value=record?.identifiers?.find(id=>id.scheme==='url')?.value||'';
 site.value=record?.containerTitle||'';platform.value=record?.platform||'';accessed.value=dateText(record?.accessed);description.value=record?.description||'';passage.value=time||'';
 if(record?.medium){if(![...medium.options].some(o=>o.value===record.medium)){const option=node('option',record.medium);option.value=record.medium;medium.append(option);}medium.value=record.medium;}
 function visible(name,show){const {wrap,input}=controls[name];wrap.hidden=!show;input.disabled=!show;}
 function updateFields(){
  const communication=type.value==='communication',media=['video','audio'].includes(type.value);
  for(const row of rows){const person=row.kind.value==='person';row.given.wrap.hidden=!person;row.given.input.disabled=!person;row.family.wrap.hidden=!person;row.family.input.disabled=!person;row.organization.wrap.hidden=person;row.organization.input.disabled=person;row.nameDetails.hidden=!person;row.suffix.input.disabled=!person;row.roleInput.closest('label').hidden=!media&&row.roleInput.value!=='director';}
  visible('title',!communication||hadTitle);visible('medium',communication);visible('url',!communication||hadURL);visible('site',type.value==='webpage');visible('platform',media);visible('accessed',type.value==='webpage');visible('time',media);
  title.required=!communication;
 }
 function staged(){
  const values={type:type.value};
  const authors=[],directors=[];
  for(const row of rows){let person;
   if(row.kind.value==='organization'){if(row.organization.input.value.trim())person={...(row.original.literal?row.original:{}),literal:row.organization.input.value.trim()};}
   else if(row.family.input.value.trim()){person={...(!row.original.literal?row.original:{}),family:row.family.input.value.trim()};for(const field of ['given','suffix']){const value=row[field].input.value.trim();if(value)person[field]=value;else delete person[field];}}
   else if(row.given.input.value.trim())throw new TypeError('Add a family name, or choose Organization.');
   if(person)(row.roleInput.value==='director'?directors:authors).push(person);
  }
  if(type.value==='communication'&&!authors.length)throw new TypeError('Name the person for this communication.');
  for(const name of ['title','date','medium','url','site','platform','accessed']){const input=controls[name].input;if(!input.disabled)values[name]=input.value.trim();}
  values.description=description.value.trim();
  return prepareSourceCitation(values,sourceCache,{recordId:record?.id,authors,directors,time:!passage.disabled&&passage.value.trim()?passage.value.trim():undefined,citationKeyword});
 }
 function previewSource(){
  updateFields();error.hidden=true;
  try{const next=staged();tagPreview.textContent=next.source;sourcePreview.textContent=formatPreview?formatPreview(next):next.record.title||next.record.authors.map(p=>p.literal||[p.given,p.family].filter(Boolean).join(' ')).join(', ');}
  catch{sourcePreview.textContent='';tagPreview.textContent='';}
 }
 function close(){if(saving)return;closed=true;dialog.close();previousFocus?.focus?.();}
 dialog.addEventListener('close',()=>{closed=true;previousFocus?.focus?.();});
 cancel.addEventListener('click',close);dialog.addEventListener('cancel',event=>{if(saving)event.preventDefault();});
 form.addEventListener('input',previewSource);form.addEventListener('change',previewSource);
 form.addEventListener('submit',async event=>{
  event.preventDefault();if(saving)return;
  const disabled=new Map();
  try{
   const next=staged();for(const input of form.querySelectorAll('input,select,textarea,button')){disabled.set(input,input.disabled);input.disabled=true;}saving=true;save.disabled=true;cancel.disabled=true;save.textContent='Saving…';error.hidden=true;
   await onSave(next);saving=false;close();
  }catch(failure){saving=false;error.textContent=failure?.message||'Could not save this source. Try again.';error.hidden=false;}
  finally{for(const [input,prior]of disabled)input.disabled=prior;save.disabled=false;cancel.disabled=false;save.textContent=record?'Save source':'Insert citation';}
 });
 previewSource();
 return {element:dialog,open(){if(closed)throw new Error('Create a new source dialog after closing it.');previousFocus=document.activeElement;while(previousFocus?.shadowRoot?.activeElement)previousFocus=previousFocus.shadowRoot.activeElement;dialog.showModal();type.focus();},close,destroy(){if(saving)throw new Error('Wait for the source save to finish.');dialog.remove();},get pending(){return saving;}};
}
