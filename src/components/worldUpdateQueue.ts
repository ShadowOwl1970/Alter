import {syncPublishedWorld} from "./worldPublishing"
import type {World} from "./worldModel"
import {showcase} from "./showcaseApi"
import {compress} from "./compressArtwork"

type Cast={id:string;name:string}[]
const key=(user:string,id:string)=>"alter-world-public-update:"+JSON.stringify([user,id])
const previous=new Map<string,{world:World;cast:Cast}>()

export function queueWorldUpdate(user:string,world:World,cast:Cast){
 const k=key(user,world.id)
 if(!previous.has(k))previous.set(k,{world,cast:cast.map(({id,name})=>({id,name}))})
 // Keep a retry marker, never another copy of private world text in storage.
 try{localStorage.setItem(k,"pending")}catch{ /* current session still syncs */ }
}
export function clearWorldUpdate(user:string,id:string){
 const k=key(user,id)
 previous.delete(k)
 localStorage.removeItem(k)
}
export function pendingWorld(user:string,id:string){
 const k=key(user,id)
 return previous.has(k)||localStorage.getItem(k)==="pending"
}
export function needsBaseline(user:string,id:string){
 return pendingWorld(user,id)&&!previous.has(key(user,id))
}
export async function publishSavedWorld(user:string,after:World,baseline:World|undefined,unchanged:()=>boolean){
 const k=key(user,after.id)
 if(!pendingWorld(user,after.id)||!unchanged())return
 const saved=previous.get(k)
 let message:string
 try{
  const before=saved?.world??baseline??after
  const cast:Cast=saved?.cast??JSON.parse(localStorage.getItem("alter-characters-v3:"+user)||"[]")
   .map((c:{id:string;fields:{name?:string}})=>({id:c.id,name:c.fields.name||"Unnamed character"}))
  if(!saved)previous.set(k,{world:before,cast})
  const updated=await syncPublishedWorld(before,after,cast,async(task,options)=>{
   if(!unchanged())throw Error("World changed")
   return showcase(task,options)
  },compress)
  if(!unchanged()){
   if(updated)previous.set(k,{world:after,cast})
   return
  }
  clearWorldUpdate(user,after.id)
  message=updated?"Showcase and linked inquiries updated.":""
 }catch{
  message="World saved. Showcase update pending. Retry with Sync now or review Share to Showcase."
 }
 window.dispatchEvent(new CustomEvent("alter-world-public-status",{detail:{user,id:after.id,name:after.name,message}}))
}
