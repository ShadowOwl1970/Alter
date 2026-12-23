import {saveExample,validWorld,type World} from "./worldModel.ts"
import type {CloudCharacter} from "./CharacterCloudSync"
export const limits={character:5,world:2}
export type Kind=keyof typeof limits
export type Entry=CloudCharacter|World
export const roomFor=(kind:Kind,total:number,added=1)=>added===0||total+added<=limits[kind]
export const full=(k:Kind)=>'Free plan limit of '+limits[k]+' '+k+'s. Export a copy, check the file, then remove an item to free a slot.'
export const maxBytes=64*1024*1024
export const paths=(v:unknown)=>[...new Set(JSON.stringify(v).match(/[a-f0-9-]{36}\/[a-f0-9-]{36}\/[\w.-]+\.(?:png|jpg|webp|gif)/gi)??[])]
export function archive(kind:Kind,item:Entry,images:Record<string,string>,preferences?:unknown){
 return JSON.stringify({format:"alter-library",version:1,kind,item,images,preferences})
}
export function unpack(text:string,kind:Kind){
 const file=JSON.parse(text,(k,v)=>{
  if(['__proto__','constructor','prototype'].includes(k))throw Error('Invalid file key.')
  return v
 })
 const invalid=()=>Error('Choose a valid Alter '+kind+' export.')
 if(file?.format!=='alter-library'||file.version!==1||file.kind!==kind||!file.item||!file.images||typeof file.images!=='object'||Array.isArray(file.images))throw invalid()
 const item=file.item
 if(kind==='world'){
  if(!validWorld(item))throw invalid()
 }else{
  const str=(v:unknown)=>typeof v==='string'
  if(!item.fields||typeof item.fields!=='object'||Array.isArray(item.fields)||typeof item.fields.name!=='string'||!item.fields.name.trim()||
   !Object.values(item.fields).every(v=>str(v)||(Array.isArray(v)&&v.every(str)))||
   !Array.isArray(item.sections)||!item.sections.every((s:Record<string,unknown>)=>s&&str(s.id)&&str(s.title)&&str(s.content)))throw invalid()
 }
 const keys=paths([item,file.preferences])
 if(keys.length!==Object.keys(file.images).length||keys.some(k=>typeof file.images[k]!=='string'||!/^data:image\/(jpeg|webp|gif|png);base64,[A-Za-z0-9+/]+=*$/.test(file.images[k])))throw invalid()
 return {item:item as Entry,images:file.images as Record<string,string>,preferences:file.preferences}
}
export function detached(item:Entry,id:string):Entry{
 if('cast' in item)return {...saveExample(item),id,collection:item.collection,tags:item.tags}
 return {id,fields:{...item.fields},sections:item.sections}
}
