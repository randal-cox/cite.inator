import {mountEditor} from '/draft/src/editor/editor.js';
import * as api from '/review-api.mjs';
import {createWorkspaceRevisionStore} from '/commons-revisions.mjs';
import {createModelWorkHandler} from '/commons-models.mjs';
const fixture=await(await fetch('/fixture.json')).json();
const human={id:'fixture-human',kind:'human',name:'Fixture human reviewer',basis:'simulated test actor'};
const agent={id:'fixture-agent',kind:'agent',name:'Fixture model reviewer',basis:'simulated test actor'};
const store=createWorkspaceRevisionStore({workspaceId:'review-fixture',databaseName:'cite-review-fixture'});
let saved=await store.read('session');
if(!saved)saved=await store.commit('session',{expectedRevision:0,value:{source:fixture.material.source,documentRevision:'r1',cache:fixture.material.cache,assets:fixture.material.assets,bindings:fixture.material.bindings,requests:[],inputs:[],assessments:[],resolutions:[],decisions:[],signoffs:[]}});
const phases=[];
const now=()=>new Date().toISOString();
const materialId='material-paper';
const node=id=>document.getElementById(id);
let editor,busy=false,lastError='';
function capture(value=saved.value){
 const inventory=api.createReviewInventory({documentId:fixture.material.documentId,documentRevision:value.documentRevision,source:value.source,cache:value.cache,evidenceMode:'fixture'});
 const file=value.assets.find(asset=>asset.id===value.bindings[0].asset.id&&asset.revision===value.bindings[0].asset.revision);
 const materials={schema:api.MATERIALS_SCHEMA,documentId:fixture.material.documentId,documentRevision:value.documentRevision,materials:value.bindings.flatMap(binding=>{const asset=value.assets.find(item=>item.id===binding.asset.id&&item.revision===binding.asset.revision);return !asset||asset.access!=='public'?[]:[{id:binding.id,target:binding.target,role:binding.role,file:{...asset,bytes:asset.bytes.length},access:asset.access}];})};
 const end=value.source.indexOf('\n\n');
 const request=api.createReviewRequest(inventory,value.source,{unitId:'paragraph-claim-1',claim:{start:0,end:value.source.indexOf(' {cite')},context:{start:0,end:end<0?value.source.length:end},citations:inventory.uses.map(use=>({...use,purpose:'support',materialIds:[materialId]})),materials,sources:[{materialId,fileId:file.id,fileRevision:file.revision,access:'available',extraction:{state:'readable',revision:'sha256:'+api.importHash(fixture.extraction.text),text:fixture.extraction.text,pages:[{number:1,start:0,end:fixture.extraction.text.length}]}}],processing:{mode:'local-model',providerId:'fixture-provider',decisionId:'fixture-processing-decision'}});
 return {inventory,request,materials};
}
const state=()=>({requests:saved.value.requests.filter(request=>request.inventoryKey===capture().inventory.key),assessments:saved.value.assessments,resolutions:saved.value.resolutions,decisions:saved.value.decisions});
const latest=request=>saved.value.assessments.findLast(item=>item.requestKey===request.key);
function draw(){
 const {inventory,request,materials}=capture(),finding=latest(request),unsaved=editor&&editor.text!==saved.value.source;
 const coverage=api.reviewCoverage(inventory,{...state(),responsibleActorId:human.id});
 const view=api.createMaterialView(materials);node('materials').innerHTML=view.html;node('material-json').textContent=view.json;
 node('outcome').textContent=finding?({supports:'Supports the narrower claim',qualifies:'Narrow the population claim'}[finding.outcome]||finding.outcome):'Not assessed';
 node('passage').textContent=finding?.passages[0]?.quote||'';
 node('status').textContent=lastError||(unsaved?'Unsaved changes':coverage.ready?'Citation use accepted':finding?'Human review needed':'Ready to assess');
 node('accept').disabled=busy||unsaved||finding?.outcome!=='supports';
 node('finish').disabled=busy||unsaved||!coverage.ready;
 node('request-changes').disabled=busy||unsaved||!finding;
 node('save-manuscript').disabled=busy;
 const signoff=saved.value.signoffs.at(-1);
 node('final-state').textContent=unsaved?'Unsaved changes need review':signoff?(api.citationSignoffStatus(signoff,inventory,state()).current?'Fixture citation review complete':'Earlier sign-off needs review'):'';
}
async function persist(value){saved=await store.commit('session',{expectedRevision:saved.revision,value});draw();}
async function run(action){
 if(busy)return;lastError='';busy=true;draw();
 try{await action();}catch(error){lastError=error.message;}
 finally{busy=false;draw();}
}
async function saveManuscript(){
 editor.flush();const source=editor.text;if(source===saved.value.source)return;
 const before=capture(),finding=latest(before.request);
 const value=structuredClone(saved.value);value.source=source;value.documentRevision='r'+(Number(value.documentRevision.slice(1))+1);
 const after=capture(value);value.requests.push(after.request);
 if(finding)value.resolutions.push(api.recordResolution(before.request,finding,{id:'repair-'+crypto.randomUUID(),action:'revised',reason:'Fixture human narrowed the claim in the editor.',at:now(),afterRequest:after.request,contributionId:'workspace-session-revision-'+(saved.revision+1)},{reviewer:human}));
 await persist(value);
}
const handler=createModelWorkHandler({providers:new Map([['fixture-provider',{
 capabilities:async()=>({providerId:'fixture-provider',location:'local',operations:['invoke']}),
 async invoke(input,{onActivity}){
  await onActivity({type:'token'});
  // A prepared synthetic response, deliberately not a real inference provider.
  const narrowed=JSON.parse(input.messages[1].content).claim.includes('one university sample');
  await onActivity({type:'completed'});
  const quote=narrowed?'We observed forty students at one university.':fixture.result.passages[0].quote;
  const start=fixture.extraction.text.indexOf(quote);
  return {output:{...fixture.result,passages:[{materialId,start,end:start+quote.length,quote,pdfPage:1}],outcome:narrowed?'supports':'qualifies',rationale:narrowed?'Prepared fixture response: the narrower population matches the source.':'Prepared fixture response: the source does not establish a result in all populations.'}};
 }
}]])});
async function assess(){
 if(editor.text!==saved.value.source)throw new Error('Save the manuscript before assessing.');
 const {request}=capture();
 // Only this fixture's authorized synthetic claim/context and selected paper
 // enter the provider envelope. Real hosts need their own audience/redaction policy.
 const modelInput=api.createModelReviewInput(request,{requestKey:request.key,processingDecisionId:request.processing.decisionId,providerId:request.processing.providerId,modelId:'fixture-model',promptVersion:'fixture-v1',projectionId:'fixture-only-context-v1',claimText:request.claim.text,contextText:request.context.text,citationUseIds:request.citations.map(use=>use.id),materialIds:request.sources.map(source=>source.materialId)});
 const result=await handler({requestId:modelInput.key,providerId:modelInput.providerId,modelId:modelInput.modelId,promptVersion:modelInput.promptVersion,schemaVersion:'fixture-assessment-v1',placement:{mode:'local-only'},messages:modelInput.messages},{reportActivity:event=>phases.push(event.phase)});
 const finding=api.recordAssessment(request,result.output,{id:'assessment-'+crypto.randomUUID(),reviewer:agent,at:now(),modelInput,execution:{id:'fixture-execution-'+crypto.randomUUID(),requestKey:request.key,inputKey:modelInput.key,providerId:modelInput.providerId,modelId:modelInput.modelId,promptVersion:modelInput.promptVersion,evidenceMode:'fixture'}});
 const value=structuredClone(saved.value);if(!value.requests.some(item=>item.key===request.key))value.requests.push(request);value.inputs.push(modelInput);value.assessments.push(finding);await persist(value);
}
async function decide(action){
 const {request}=capture(),finding=latest(request);if(!finding)throw new Error('Assess this version first.');
 const value=structuredClone(saved.value),previous=value.decisions.findLast(item=>item.requestKey===request.key&&item.actor.id===human.id);
 value.decisions.push(api.recordHumanDecision(request,{id:'decision-'+crypto.randomUUID(),action,statement:action==='accept'?'Fixture only: I reviewed and take responsibility for this citation use.':'Fixture only: revise this claim before final review.',assessmentIds:[finding.id],at:now(),previous},{reviewer:human,assessments:value.assessments}));await persist(value);
}
node('save-manuscript').onclick=()=>run(saveManuscript);
node('request-changes').onclick=()=>run(()=>decide('changes-requested'));
node('accept').onclick=()=>run(()=>decide('accept'));
node('finish').onclick=()=>run(async()=>{const {inventory}=capture(),value=structuredClone(saved.value);value.signoffs.push(api.recordCitationSignoff(inventory,state(),{id:'signoff-'+crypto.randomUUID(),statement:'Fixture only: I take responsibility for these current citation uses.',at:now()},{reviewer:human}));await persist(value);});
window.DRAFT_WORKS=fixture.material.cache.records.map(record=>({id:record.id,note:'Rivera 2020',title:record.title}));
editor=mountEditor(node('editor'),{text:saved.value.source,blocks:['citation'],actor:human,render:markdown=>api.compileMarkdown(markdown,saved.value.cache).html,citations:{compileHTML:api.compileHTML,cache:saved.value.cache},tools:{items:[{id:'assess-citation',label:'Does this citation do what I claim it does?',run:()=>run(assess)}]},file:{save:false},versions:false,storageKey:null});
await editor.ready;editor.on('input',()=>{lastError='';draw();});draw();
window.reviewRehearsal={editor,phases,capture,state,snapshot:()=>structuredClone(saved),close:()=>store.close()};
