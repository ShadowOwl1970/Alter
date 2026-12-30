import {useEffect,useState} from "react"
import {inventory,duplicates,archiveUnused,backups,restore,forget} from "../lib/artworkStorage"
import {candidate,sizeLabel,type Asset} from "../lib/storagePlan"
import {limits} from "./libraryFile"
import {ArtworkImage} from "./CloudArtwork"
import CloudBackup from "./CloudBackup"
import {syncTemplates} from "./templateSync"
import "./storageSettings.css"

function total(list:Asset[]){return sizeLabel(list.reduce((n,f)=>n+f.size,0))}
export default function StorageSettings({user}:{user:string}){
 const [info,set]=useState<Awaited<ReturnType<typeof inventory>>>()
 const [saved,store]=useState<Awaited<ReturnType<typeof backups>>>([])
 const [found,mark]=useState<Set<string>>()
 const [message,say]=useState("")
 const [busy,wait]=useState(false)
 const [view,select]=useState("")
 const [recovery,allow]=useState(false)
 async function refresh(){
  mark(undefined);select("");set(undefined)
  try{store(await backups(user));allow(true)}catch{allow(false)}
  set(await inventory(user))
 }
 async function action(work:()=>Promise<void>,done="",reload=false){
  wait(true);say("")
  try{
   await work()
   if(reload)await refresh()
   say(done)
  }catch(e){
   if(reload)try{store(await backups(user))}catch{allow(false)}
   say(e instanceof Error?e.message:"Storage check failed. Try again.")
  }finally{wait(false)}
 }
 useEffect(()=>{void action(refresh)},[user])
 const unused=info?.assets.filter(a=>candidate(a,user))??[]
 const review=info?.assets.filter(a=>candidate(a,user)||found?.has(a.path))??[]
 const button="settings-option"
 return <section className="storage-tools" aria-busy={busy}>
  <div className="storage-actions">
   <button className={button} disabled={busy} onClick={()=>void action(refresh)}>Refresh storage</button>
   <button className={button} disabled={busy} onClick={()=>void action(async()=>{await syncTemplates(user)},"World and template sync completed.",true)}>Sync worlds & templates</button>
  </div>
  <p role="status">{busy?"Checking storage…":message}</p>
  {info&&<>
   <div className="storage-stats">
    <div>Cloud characters<strong>{info.characters} / {limits.character}</strong><progress aria-label="Cloud character slots used" max={limits.character} value={info.characters}/></div>
    <div>Cloud worlds<strong>{info.worlds} / {limits.world}</strong><progress aria-label="Cloud world slots used" max={limits.world} value={info.worlds}/></div>
    <div>Private artwork<strong>{total(info.assets)}</strong>{info.assets.length} files</div>
   </div>
   <p>Artwork totals exclude messages, published copies and external links. New large JPEGs and PNGs are optimized when the result is smaller.</p>
   <h3>Review artwork</h3>
   <p>{unused.length} possible unused files · {total(unused)}. Only files at least seven days old with no reference in your cloud library or this browser are eligible. Check drafts on other devices first.</p>
   <button className={button} disabled={busy||!info.assets.length} onClick={()=>void action(async()=>mark(await duplicates(user,info.assets)))}>Check duplicates</button>
   <small>Checks matching sizes by downloading and comparing their contents. This can use mobile data.</small>
   {found&&<p>{found.size} files have identical copies. In-use files stay protected.</p>}
   {!recovery&&<p>Local recovery storage is unavailable. Cleanup is disabled.</p>}
   {review.map(a=><article key={a.path}>
    <strong>{found?.has(a.path)?"Duplicate · ":""}{candidate(a,user)?"Possibly unused":"Protected"}</strong>
    <small>{sizeLabel(a.size)} · {new Date(a.updated).toLocaleDateString()} · {a.path.split("/").pop()?.slice(0,21)}</small>
    {view===a.path&&<ArtworkImage source={a.path} alt="Artwork preview"/>}
    <div className="storage-actions">
     <button className={button} disabled={busy} onClick={()=>select(view===a.path?"":a.path)}>{view===a.path?"Hide preview":"Preview"}</button>
     {candidate(a,user)&&<button className={button} disabled={busy||!recovery||view!==a.path} onClick={()=>{
      if(window.confirm("Move this image out of cloud storage? A recovery copy will stay only in this browser. Unsynced drafts on other devices may lose the image."))void action(()=>archiveUnused(user,a),"Moved to recovery on this device.",true)
     }}>Move to device</button>}
    </div>
   </article>)}
  </>}
  <h3>Recovery on this device</h3>
  <p>Clearing browser data can erase these copies. Restore anything you want to keep before switching devices.</p>
  {recovery&&!saved.length&&<small>No images in recovery.</small>}
  {saved.map(item=><article key={item.path}>
   <strong>{sizeLabel(item.file.size)} · {new Date(item.time).toLocaleString()}</strong>
   <small>{item.path.split("/").pop()}</small>
   <div className="storage-actions">
    <button disabled={busy} className={button} onClick={()=>void action(()=>restore(user,item),"Restored to the original cloud path.",true)}>Restore image</button>
    <button disabled={busy} className={button+" storage-delete"} onClick={()=>{
     if(confirm("Permanently delete this device’s recovery copy? This cannot be undone."))void action(()=>forget(user,item.path),"Recovery copy deleted.",true)
    }}>Delete copy</button>
   </div>
  </article>)}
  <h3>Character backup</h3>
  <CloudBackup userId={user}/>
 </section>
}
