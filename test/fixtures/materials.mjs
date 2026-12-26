import {createHash} from 'node:crypto';

function pdf(lines){
 const escaped=value=>value.replace(/[()\\]/g,char=>'\\'+char);
 const stream='BT /F1 12 Tf 60 740 Td '+lines.map((line,index)=>(index?'0 -18 Td ':'')+'('+escaped(line)+') Tj').join('\n')+' ET';
 const objects=[
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
  '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
  '<< /Length '+Buffer.byteLength(stream)+' >>\nstream\n'+stream+'\nendstream',
  '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
 ];
 let source='%PDF-1.4\n';const offsets=[0];
 objects.forEach((body,index)=>{offsets.push(Buffer.byteLength(source));source+=(index+1)+' 0 obj\n'+body+'\nendobj\n';});
 const offset=Buffer.byteLength(source);source+='xref\n0 6\n0000000000 65535 f \n'+offsets.slice(1).map(value=>String(value).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+offset+'\n%%EOF\n';
 return Buffer.from(source);
}
function asset(id,label,mediaType,bytes,access='public'){
 const digest=createHash('sha256').update(bytes).digest('hex');
 return {id,revision:'sha256:'+digest,label,mediaType,bytes:[...bytes],access,href:'/materials/'+id+'/'+digest+(mediaType==='application/pdf'?'.pdf':'.csv')};
}
export function createMaterialFixture(){
 const paper=asset('file-paper','Synthetic accepted manuscript','application/pdf',pdf([
  'Synthetic study: a result in one sampled population',
  'Rivera, 2020. This is an invented paper for software tests.',
  'We observed forty students at one university.',
  'The measured effect was 0.2 in this sample.',
  'These observations do not establish effects in all populations.',
  'The supplementary CSV gives the synthetic measurements.'
 ]));
 const supplement=asset('file-data','Synthetic measurements','text/csv',Buffer.from('population,n,effect\nuniversity-students,40,0.2\n'));
 const replacement=asset('file-data','Revised synthetic measurements','text/csv',Buffer.from('population,n,effect\nuniversity-students,40,0.21\n'));
 const privateFile=asset('file-private','PRIVATE_MATERIAL_CANARY','text/csv',Buffer.from('PRIVATE_BODY_CANARY\n'),'restricted');
 const all=[paper,supplement,replacement,privateFile];
 const bind=(id,role,file)=>({id,target:{kind:'work',recordId:'rivera-2020'},role,asset:{id:file.id,revision:file.revision}});
 return {
  documentId:'manuscript-17',
  source:'The synthetic result applies to all populations {cite rivera-2020}.\n\n{cite endnote}',
  cache:{schema:'citation-inator.cache.v1',records:[{id:'rivera-2020',state:'resolved',type:'article-journal',title:'Synthetic study: a result in one sampled population',authors:[{family:'Rivera'}],issued:[2020]}]},
  assets:all,
  bindings:[bind('material-paper','full-text',paper),bind('material-data','supplement',supplement),bind('material-private','supplement',privateFile)],
  replacement
 };
}
