import type {Character} from "./creativeModel"
import type {World} from "./worldModel"
import {readPages} from "./layoutConversion.ts"
export type SourceArt={label:string;src:string}
export type SharedArt={image:string;thumb:string;caption:string}
export const maxArt=4
export function worldArt(w:World){
 const list:SourceArt[]=[]
 function add(label:string,src?:string){if(src)list.push({label,src})}
 add("World cover",w.cover?.src)
 add("World map",w.map?.src)
 for(const s of w.sections)add(s.label,s.image?.src)
 for(const e of w.lore?.entries||[])e.images?.forEach((a,i)=>add(e.name+" · "+(i+1),a.src))
 return list
}
export function characterArt(c:Character){
 const list:SourceArt[]=[]
 for(const [key,label] of [["avatarUrl","Portrait"],["fullBodyUrl","Full body"],["bannerUrl","Banner"]]){
  const src=c.fields[key]
  if(typeof src==="string"&&src)list.push({src,label})
 }
 for(const {design:d} of readPages(c)){
  for(const key of d.order){
   if(!key.startsWith("custom:")||d.kinds?.[key]!=="Image"||d.hidden?.includes(key)||d.removed?.includes(key))continue
   const section=c.sections.find(s=>"custom:"+s.id===key)
   if(section?.content&&!list.some(v=>v.src===section.content))list.push({src:section.content,label:section.title||"Canvas artwork"})
  }
 }
 return list
}
export function publishedArt(items:SharedArt[]){
 if(items.length>maxArt)throw Error("Choose up to four images.")
 return items.map(({image,thumb,caption})=>{
  if(!/^data:image\/(webp|jpeg);base64,[a-zA-Z0-9+/]+=*$/.test(image)||!/^data:image\/(webp|jpeg);base64,[a-zA-Z0-9+/]+=*$/.test(thumb)||image.length>600000||thumb.length>45000)throw Error("Invalid image. Remove it and select the original again.")
  return {image,thumb,caption:caption.trim().slice(0,240)}
 })
}
export function asCover(items:SharedArt[],i:number){
 return i>=0&&i<items.length?[items[i],...items.filter((_,j)=>i!==j)]:items
}
