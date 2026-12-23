import type {Page} from "./creativeModel"

export type PreviewSource={id:string;pages:Page[];example?:Record<string,string>}
export function imageFields(t:PreviewSource){
 const keys=new Set<string>()
 for(const {design:d} of t.pages)for(const k of d.order){
  if(d.hidden.includes(k)||d.removed?.includes(k))continue
  if(d.kinds?.[k]==="Image"||["avatarUrl","fullBodyUrl","bannerUrl"].includes(k))keys.add(k)
 }
 return [...keys].filter(k=>!!t.example?.[k])
}

type Archive=Record<string,string>
async function access(owner:string,id:string,action:"read"|"write"|"delete",data?:Archive){
 const key=JSON.stringify([owner,id])
 return new Promise<Archive>((resolve,reject)=>{
  const open=indexedDB.open("alter-template-previews",1)
  open.onupgradeneeded=()=>open.result.createObjectStore("images")
  open.onerror=()=>reject(open.error)
  open.onsuccess=()=>{
   const db=open.result
   const tx=db.transaction("images",action==="read"?"readonly":"readwrite")
   const store=tx.objectStore("images")
   const request=action==="read"?store.get(key):action==="write"?store.put(data,key):store.delete(key)
   tx.oncomplete=()=>{db.close();resolve(action==="read"?request.result||{}:{})}
   tx.onabort=()=>{db.close();reject(tx.error)}
  }
 })
}
export const removePreview=(owner:string,id:string)=>access(owner,id,"delete").catch(()=>({}))
export const loadPreview=(owner:string,id:string)=>access(owner,id,"read")

async function freezeImage(source:string){
 let url=source
 if(/^[0-9a-f-]{36}\//i.test(source)){
  const {getCharacterArtworkUrl}=await import("../lib/characterArtwork")
  url=await getCharacterArtworkUrl(source)
 }
 if(!/^(https?:\/\/|data:image\/|blob:|\/)/i.test(url))throw Error()
 const response=await fetch(url,{credentials:"omit",signal:AbortSignal.timeout(10000)})
 if(!response.ok)throw Error()
 const blob=await response.blob()
 if(blob.size>16*1024*1024||!/^image\/(png|jpeg|gif|webp|avif)$/i.test(blob.type))throw Error()
 const bitmap=await createImageBitmap(blob)
 try{
  const ratio=Math.min(1,1280/Math.max(bitmap.width,bitmap.height))
  const canvas=document.createElement("canvas")
  canvas.width=Math.max(1,Math.round(bitmap.width*ratio))
  canvas.height=Math.max(1,Math.round(bitmap.height*ratio))
  const ctx=canvas.getContext("2d")
  if(!ctx)throw Error()
  ctx.drawImage(bitmap,0,0,canvas.width,canvas.height)
  return canvas.toDataURL("image/webp",.88)
 }finally{bitmap.close()}
}

export async function archiveImages(t:PreviewSource,read=freezeImage){
 const cache=new Map<string,Promise<string>>()
 const data:Archive={}
 let missed=0
 await Promise.all(imageFields(t).map(async k=>{
  const source=t.example![k]
  if(!cache.has(source))cache.set(source,read(source))
  try{data[k]=await cache.get(source)!}catch{missed++}
 }))
 return {data,missed}
}
export async function savePreview(owner:string,t:PreviewSource){
 const {data,missed}=await archiveImages(t)
 if(Object.keys(data).length){
  try{await access(owner,t.id,"write",data)}
  catch{return "The layout was saved, but browser storage could not keep a separate artwork copy."}
 }
 return missed?"Some artwork could not be copied. Those images still depend on their original links.":""
}

export async function restorePreview(owner:string,id:string,data:Record<string,string>){
 if(Object.values(data).some(v=>typeof v!=="string"||!/^data:image\/(webp|png);base64,/.test(v)))throw Error("Invalid preview")
 if(Object.keys(data).length)await access(owner,id,"write",data)
}
