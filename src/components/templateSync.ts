import {clearWorldUpdate,needsBaseline,publishSavedWorld} from "./worldUpdateQueue"
import {validWorld} from "./worldModel"
import {supabase} from "../lib/supabase"
import {imageFields,loadPreview,removePreview,restorePreview,type PreviewSource} from "./previewArchive"
import {canonical,plan,stores,type Kind,type Stamp,type Remote} from "./vaultPlan"
import {validate,type Template} from "./questionnaire"

type Entry=Record<string,unknown>
const table="alter_template_vault"
const kinds=Object.keys(stores) as Kind[]
const identity=(kind:Kind,v:Entry)=>String(v[kind==="layout"||kind==="world"||kind==="worldTemplate"?"id":kind==="questions"?"name":"label"])
const slot=(user:string,kind:Kind,id:string)=>"alter-vault:v1:"+JSON.stringify([user,kind,id])
const read=(k:string)=>JSON.parse(localStorage.getItem(k)||"[]") as Entry[]
const locks=new Map<string,Promise<void>>()
const capturing=new Set<string>()
export function captureStarted(user:string,id:string){capturing.add(slot(user,"layout",id))}
export function captureEnded(user:string,id:string){
 capturing.delete(slot(user,"layout",id))
 requestSync(user)
}
export function requestSync(user:string){
 window.dispatchEvent(new CustomEvent("alter-sync-request",{detail:user}))
}
export function noteChange(user:string,kind:Kind,previous:unknown[],next:unknown[]){
 const ids=new Set((next as Entry[]).map(x=>identity(kind,x)))
 for(const entry of previous as Entry[]){
  const id=identity(kind,entry)
  if(!ids.has(id))localStorage.setItem(slot(user,kind,id)+":delete","1")
 }
 for(const id of ids)localStorage.removeItem(slot(user,kind,id)+":delete")
 requestSync(user)
}
export function watchLibrary(key:string,update:()=>void){
 const change=(e:Event)=>{
  if((e as CustomEvent).detail===key||(e as StorageEvent).key===key)update()
 }
 window.addEventListener("alter-library-change",change)
 window.addEventListener("storage",change)
 return ()=>{window.removeEventListener("alter-library-change",change);window.removeEventListener("storage",change)}
}
async function fingerprint(data:unknown){
 const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(canonical(data)))
 return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,"0")).join("")
}
async function run(user:string){
 const remote:Remote[]=[]
 for(let offset=0;;){
  const {data,error}=await supabase.from(table).select("kind,item,revision,removed").eq("owner_id",user).order("kind").order("item").range(offset,offset+99)
  if(error)throw error
  if(!data.length)break
  remote.push(...data as Remote[])
  offset+=data.length
  if(data.length<100)break
 }
 for(const kind of kinds){
  const key=stores[kind]+user
  const rows=remote.filter(r=>r.kind===kind)
  const ids=new Set([...read(key).map(x=>identity(kind,x)),...rows.map(r=>r.item)])
  // Process deletions before new worlds so a replacement can use the released slot.
  const deleted=(id:string)=>!!localStorage.getItem(slot(user,kind,id)+":delete")
  for(const id of [...ids].sort((a,b)=>Number(deleted(b))-Number(deleted(a)))){
   const meta=slot(user,kind,id)
   if(capturing.has(meta))continue
   const local=read(key).find(x=>identity(kind,x)===id)
   const original=JSON.stringify(local)
   const base=JSON.parse(localStorage.getItem(meta)||"null") as Stamp|null
   const deleting=!!localStorage.getItem(meta+":delete")&&!local
   const row=rows.find(r=>r.item===id)
   const hash=local?await fingerprint(local):""
   const action=plan(hash,base??undefined,row,deleting)
   const unchanged=()=>!capturing.has(meta)&&original===JSON.stringify(read(key).find(x=>identity(kind,x)===id))
   const stamp=(revision:string,value:string)=>{
    localStorage.setItem(meta,JSON.stringify({revision,hash:value}))
    if(unchanged())localStorage.removeItem(meta+":delete")
   }
   if(!unchanged())continue
   if(action==="same"){
    if(kind==="world"&&validWorld(local))await publishSavedWorld(user,local,undefined,unchanged)
    continue
   }
   if(kind==="world"&&action!=="push")clearWorldUpdate(user,id)
   if(action==="forget"){if(row)stamp(row.revision,"");continue}
   if(action==="push"||action==="delete"){
    const revision=crypto.randomUUID()
    const images=local&&kind==="layout"&&imageFields(local as PreviewSource).length?
     await loadPreview(user,String(local.snapshot||id)):{}
    if(!unchanged())continue
    let baseline
    if(kind==="world"&&row&&!row.removed&&needsBaseline(user,id)){
     const {data,error}=await supabase.from(table).select("payload").eq("owner_id",user).eq("kind",kind).eq("item",id).eq("revision",row.revision).single()
     if(error)throw error
     if(validWorld(data.payload.entry))baseline=data.payload.entry
     if(!unchanged())continue
    }
    const changes={revision,payload:local?{entry:local,images}:null}
    const query=row?supabase.from(table).update(changes).eq("owner_id",user).eq("kind",kind).eq("item",id).eq("revision",row.revision):
      supabase.from(table).insert({...changes,owner_id:user,kind,item:id})
    const {error}=await query.select("revision").single()
    if(error)throw error
    stamp(revision,hash)
    if(kind==="world"&&validWorld(local))await publishSavedWorld(user,local,baseline,unchanged)
    continue
   }
   if(!row)continue
   let incoming:Entry|undefined
   let incomingHash=""
   let conflict=action==="conflict"
   if(!row.removed){
    const {data,error}=await supabase.from(table).select("payload").eq("owner_id",user).eq("kind",kind).eq("item",id).eq("revision",row.revision).single()
    if(error)throw error
    const entry:Entry=data.payload.entry
    if(((kind==="world"||kind==="worldTemplate")&&!validWorld(entry as unknown))||!entry||identity(kind,entry)!==id||
       (kind==="layout"&&(!Array.isArray(entry.pages)||!entry.pages.length||!Array.isArray(entry.sections)))||
       (kind==="questions"&&validate(entry as Template))||
       (kind==="block"&&!entry.style))throw Error("Invalid saved template")
    incoming=entry
    incomingHash=await fingerprint(entry)
    conflict=action==="compare"&&hash!==incomingHash
    if(kind==="layout")await restorePreview(user,String(entry.snapshot||id),data.payload.images||{})
   }
   if(!unchanged())continue
   const latest=read(key)
   const next=latest.filter(x=>identity(kind,x)!==id)
   if(conflict&&local){
    const copy={...local}
    if(kind==="world"||kind==="worldTemplate"){
     copy.id=crypto.randomUUID()
     copy.name=String(copy.name)+" (local copy)"
    }else if(kind==="layout"){
     copy.id=crypto.randomUUID()
     copy.name=String(copy.name)+" (local copy)"
     copy.snapshot=crypto.randomUUID()
     await restorePreview(user,String(copy.snapshot),await loadPreview(user,String(local.snapshot||id)))
     if(!unchanged()||canonical(read(key))!==canonical(latest))continue
    }else{
     const field=kind==="block"?"label":"name"
     copy[field]=id.slice(0,60)+" (copy "+crypto.randomUUID().slice(0,6)+")"
    }
    next.push(copy)
   }
   if(incoming)next.unshift(incoming)
   localStorage.setItem(key,JSON.stringify(next))
   stamp(row.revision,incomingHash)
   localStorage.removeItem(meta+":delete")
   if(kind==="layout"&&local&&(!incoming||(incoming.snapshot||id)!==(local.snapshot||id)))void removePreview(user,String(local.snapshot||id))
   window.dispatchEvent(new CustomEvent("alter-library-change",{detail:key}))
   if(conflict)requestSync(user)
  }
 }
}
export function syncTemplates(user:string){
 const prior=locks.get(user)
 if(prior)return prior
 const task=run(user).finally(()=>locks.delete(user))
 locks.set(user,task)
 return task
}
