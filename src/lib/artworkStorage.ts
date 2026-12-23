import {supabase} from "./supabase"
import {bucket,candidate,digest,duplicateGroups,type Asset} from "./storagePlan"

export async function owner(user:string){
 const {data,error}=await supabase.auth.getSession()
 if(error||data.session?.user.id!==user)throw Error("Sign in again before managing storage.")
}
async function list(user:string){
 const items:Asset[]=[]
 const folders=[user]
 for(const folder of folders){
  for(let offset=0;;){
   const {data,error}=await supabase.storage.from(bucket).list(folder,{limit:100,offset,sortBy:{column:"name",order:"asc"}})
   if(error||!data)throw Error("Could not list artwork. Check your connection and storage permissions.")
   for(const file of data){
    const path=folder+"/"+file.name
    if(!file.id){if(file.name&&folder.split("/").length<5)folders.push(path);continue}
    items.push({path,size:Number(file.metadata?.size)||0,updated:file.updated_at||file.created_at||"",id:file.id,used:false})
   }
   if(data.length<100)break
   offset+=data.length
  }
 }
 return items
}
export async function inventory(user:string){
 await owner(user)
 const assets=await list(user)
 const refs=new Set<string>()
 function collect(text:string){
  for(const match of text.matchAll(/[a-f0-9-]{36}\/[a-f0-9-]{36}\/[\w.-]+\.(?:png|jpg|gif|webp)/gi))refs.add(match[0])
 }
 let characters=0,worlds=0
 for(const table of ["alter_character_backups","alter_template_vault"]){
  for(let offset=0;;){
   const vault=table==="alter_template_vault"
   let query=supabase.from(table).select(vault?"kind,item,payload":"character_data").eq("owner_id",user)
   query=vault?query.eq("removed",false).order("kind").order("item"):query.order("character_data->>id")
   const {data,error}=await query.range(offset,offset+19)
   if(error||!data)throw Error("Could not check every library reference. Cleanup is paused.")
   for(const entry of data as unknown as {kind?:string}[]){
    if(!vault)characters++
    else if(entry.kind==="world")worlds++
    collect(JSON.stringify(entry))
   }
   if(data.length<20)break
   offset+=data.length
  }
 }
 for(let i=0;i<localStorage.length;i++){
  const key=localStorage.key(i)
  if(key&&key.startsWith("alter"))collect(localStorage.getItem(key)||"")
 }
 await owner(user)
 return {characters,worlds,assets:assets.map(a=>({...a,used:refs.has(a.path)}))}
}
async function read(user:string,path:string){
 await owner(user)
 if(!path.startsWith(user+"/"))throw Error("Wrong account.")
 const {data,error}=await supabase.storage.from(bucket).download(path)
 if(error||!data||!/^image\/(jpeg|png|gif|webp)$/i.test(data.type))throw Error("Could not read the original image.")
 return data
}
export async function duplicates(user:string,items:Asset[]){
 const found:string[]=[]
 for(const group of duplicateGroups(items)){
  const first=new Map<string,string>()
  for(const item of group){
   const hash=await digest(await read(user,item.path))
   const previous=first.get(hash)
   if(previous)found.push(previous,item.path)
   else first.set(hash,item.path)
  }
 }
 return new Set(found)
}
type Recovery={path:string;file:Blob;time:number}
function vault<T>(mode:IDBTransactionMode,run:(store:IDBObjectStore)=>IDBRequest<T>):Promise<T>{
 return new Promise((resolve,reject)=>{
  const open=indexedDB.open("alter-art-recovery",1)
  open.onupgradeneeded=()=>open.result.createObjectStore("files",{keyPath:"path"})
  open.onerror=()=>reject(Error("Device storage unavailable."))
  open.onsuccess=()=>{
   const db=open.result
   try{
    const tx=db.transaction("files",mode)
    const request=run(tx.objectStore("files"))
    tx.oncomplete=()=>resolve(request.result)
    tx.onabort=()=>reject(Error("Device recovery storage failed. Check available space."))
   }catch(e){reject(e)}finally{db.close()}
  }
 })
}
export async function backups(user:string){
 await owner(user)
 return vault<Recovery[]>("readonly",s=>s.getAll(IDBKeyRange.bound(user+"/",user+"/\uffff")))
}
export async function archiveUnused(user:string,asset:Asset){
 if(!candidate(asset,user))throw Error("This image is protected.")
 const file=await read(user,asset.path)
 if(file.size!==asset.size)throw Error("Artwork changed. Refresh storage.")
 const key=await vault("readwrite",s=>s.put({path:asset.path,file,time:Date.now()}))
 const saved=await vault<Recovery>("readonly",s=>s.get(key))
 if(!saved?.file||await digest(saved.file)!==await digest(file))throw Error("Backup verification failed. Original kept.")
 const fresh=(await inventory(user)).assets.find(a=>a.path===asset.path)
 if(!fresh||fresh.id!==asset.id||fresh.updated!==asset.updated||!candidate(fresh,user))throw Error("Artwork changed or is in use. Original kept.")
 const {error,data}=await supabase.storage.from(bucket).remove([asset.path])
 if(error||!data?.length)throw Error("Removal not confirmed. A recovery copy is on this device.")
}
export async function restore(user:string,item:Recovery){
 await owner(user)
 if(!item.path.startsWith(user+"/"))throw Error("Wrong account.")
 const {error}=await supabase.storage.from(bucket).upload(item.path,item.file,{upsert:false,contentType:item.file.type})
 if(error){
  const existing=await read(user,item.path)
  if(await digest(existing)!==await digest(item.file))throw Error("Could not restore without overwriting artwork.")
 }
 await forget(user,item.path)
}
export async function forget(user:string,path:string){
 await owner(user)
 if(!path.startsWith(user+"/"))throw Error("Wrong account.")
 await vault("readwrite",s=>s.delete(path))
}
