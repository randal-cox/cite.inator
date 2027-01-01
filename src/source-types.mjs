// Source vocabulary shared by normalization, manual authoring and source forms.
export const SOURCE_TYPE_IDS=Object.freeze(['article-journal','book','thesis','article','dataset','software','webpage','report','chapter','legislation','document','artwork','image','personal_communication','motion_picture','song']);
const aliases=Object.freeze({communication:'personal_communication',video:'motion_picture',audio:'song',web:'webpage'});
export function sourceType(value){const type=aliases[value]||value;return SOURCE_TYPE_IDS.includes(type)?type:null;}
export const MEDIA_SOURCE_TYPES=Object.freeze(['motion_picture','song']);
export const SOURCE_FORM_TYPES=Object.freeze([
 {id:'communication',label:'Personal communication',recordType:'personal_communication'},
 {id:'webpage',label:'Website',recordType:'webpage'},
 {id:'video',label:'Video',recordType:'motion_picture'},
 {id:'audio',label:'Audio',recordType:'song'}
].map(Object.freeze));
