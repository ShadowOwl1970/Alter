import {useRef,useState} from "react"
import {archive,detached,full,limits,maxBytes,paths,roomFor,unpack,type Entry,type Kind} from "./libraryFile"
import {deleteCharacterArtwork,getCharacterArtworkUrl,uploadCharacterArtwork} from "../lib/characterArtwork"
import {loadPreferences} from "./profilePreferences"
import {supabase} from "../lib/supabase"
import {validWorld} from "./worldModel"
import "./libraryFiles.css"

const nameOf=(x:Entry)=>"fields" in x?String(x.fields.name):x.name
async function embedded(path:string){
 const url=await getCharacterArtworkUrl(path)
 if(url.startsWith("data:"))return url
 const res=await fetch(url,{credentials:"omit"})
 if(!res.ok)throw Error("Could not include private artwork. Keep the original and retry.")
 const blob=await res.blob()
 return new Promise<string>((resolve,reject)=>{
  const reader=new FileReader()
  reader.onload=()=>resolve(String(reader.result))
  reader.onerror=()=>reject(Error("Artwork read failed."))
  reader.readAsDataURL(blob)
 })
}
export function LibraryFiles({kind,items,user,save}:{kind:Kind;items:Entry[];user:string;save:(item:Entry)=>boolean}){
 const [selected,pick]=useState(""),[busy,wait]=useState(false),[status,say]=useState("")
 const input=useRef<HTMLInputElement>(null)
 const current=items.find(i=>i.id===selected)??items[0]
 const available=roomFor(kind,items.length)
 const [ready,prepare]=useState<File>()
 async function run(action:()=>Promise<void>){
  if(busy)return
  wait(true);say("")
  try{await action()}catch(e){say(e instanceof Error?e.message:"Could not transfer the file. Keep your original and try again.")}finally{wait(false)}
 }
 async function exportOne(){
  prepare(undefined)
  const prefs=kind==="character"?loadPreferences(current.id):undefined
  const images:Record<string,string>={}
  let size=0
  for(const path of paths([current,prefs])){
   images[path]=await embedded(path)
   size+=images[path].length
   if(size>maxBytes)throw Error("Artwork exceeds the 64 MB file limit. Keep your original.")
  }
  const text=archive(kind,current,images,prefs)
  const file=new File([text],(nameOf(current).replace(/[^a-z0-9_-]+/gi,"-").slice(0,60)||kind)+".alter.json",{type:"application/json"})
  if(file.size>maxBytes)throw Error("File exceeds 64 MB. Keep your original.")
  unpack(text,kind)
  prepare(file);say("Copy ready. Download or share it, then verify the saved file before removing anything.")
 }
 async function restore(file:File,check:boolean){
  if(file.size>maxBytes)throw Error("Choose an Alter export under 64 MB.")
  const data=unpack(await file.text(),kind)
  const label=nameOf(data.item)
  const files=Object.entries(data.images).map(([path,src])=>{
   const bytes=Uint8Array.from(atob(src.split(",")[1]),s=>s.charCodeAt(0))
   if(!bytes.length||bytes.length>12*1024*1024)throw Error("Invalid artwork size.")
   return {path,file:new File([bytes],"image",{type:src.slice(5,src.indexOf(";"))})}
  })
  if(check){say("Valid "+kind+" file · "+label+" · "+files.length+" embedded images. No changes made.");return}
  if(!available)throw Error(full(kind))
  if(!window.confirm('Import “'+label+'” as a new private '+kind+'? This uses one slot. Existing links and published posts stay separate.'))return
  const id=crypto.randomUUID(),uploaded:string[]=[]
  let raw=JSON.stringify({item:data.item,preferences:data.preferences})
  const assertOwner=async()=>{
   if((await supabase.auth.getSession()).data.session?.user.id!==user||!input.current)throw Error("Library changed. Reopen it and try again.")
  }
  try{
   await assertOwner()
   for(const {path,file} of files){
    const replacement=await uploadCharacterArtwork(id,path.includes("/banner-")?"banner":path.includes("/fullBody-")?"fullBody":"portrait",file)
    uploaded.push(replacement)
    raw=raw.replaceAll(path,replacement)
   }
   await assertOwner()
   const restored=JSON.parse(raw)
   const entry=detached(restored.item,id)
   if(kind==="world"&&!validWorld(entry))throw Error("Invalid world data.")
   if(kind==="character"&&restored.preferences)localStorage.setItem("alter-profile-view-v1:"+id,JSON.stringify(restored.preferences))
   if(!save(entry))throw Error("Could not save. Check free slots and device storage.")
  }catch(e){
   localStorage.removeItem("alter-profile-view-v1:"+id)
   await Promise.allSettled(uploaded.map(deleteCharacterArtwork))
   throw e
  }
  say("Imported "+label+" as a private copy. Check cloud sync before switching devices.")
 }
 const verify=useRef(false)
 return <section className="library-files" aria-label={kind+" storage"}>
  <strong>Free plan · {items.length} / {limits[kind]} {kind}s</strong>
  {!available&&<p>{full(kind)}</p>}
  <div>
   {current&&<><select disabled={busy} aria-label={"Choose "+kind+" to export"} value={current.id} onChange={e=>{pick(e.target.value);prepare(undefined);say("")}}>
    {items.map(i=><option key={i.id} value={i.id}>{nameOf(i)}</option>)}
   </select>
   <button type="button" disabled={busy} onClick={()=>void run(exportOne)}>Export {kind}</button></>}
   <input hidden type="file" ref={input} accept=".json,application/json" onChange={e=>{const file=e.target.files?.[0];e.target.value="";if(file)void run(()=>restore(file,verify.current))}}/>
   <button type="button" disabled={busy||!available} onClick={()=>{verify.current=false;input.current?.click()}}>Import file</button>
   <button type="button" disabled={busy} onClick={()=>{verify.current=true;input.current?.click()}}>Verify file</button>
  </div>
  {ready&&<div><button type="button" onClick={()=>{
   const a=document.createElement("a");a.href=URL.createObjectURL(ready);a.download=ready.name
   document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
  }}>Download {ready.name}</button>
  {navigator.canShare?.({files:[ready]})&&<button type="button" onClick={()=>void run(()=>navigator.share({files:[ready]}))}>Share file</button>}</div>}
  <small>Exports include private content and uploaded artwork. External images remain links. Imports use a new slot and leave public posts, proxies and cast links separate.</small>
  <p role="status">{busy?"Preparing file…":status}</p>
 </section>
}
