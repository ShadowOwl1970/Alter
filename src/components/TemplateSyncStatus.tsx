import {useEffect,useState} from "react"
import {requestSync,syncTemplates} from "./templateSync"
export default function TemplateSyncStatus({user}:{user:string}){
 const [publication,show]=useState("")
 const [status,set]=useState("Checking your library…")
 useEffect(()=>{
  let active=true,running=false,again=false
  async function refresh(){
   if(running){again=true;return}
   running=true
   do{
    again=false
    try{
     await syncTemplates(user)
     if(active)set("Worlds and templates synced")
    }catch(error){
     const missing=typeof error==="object"&&error!==null&&"code" in error&&["42P01","PGRST205"].includes(String(error.code))
     if(active)set(error instanceof Object&&"message" in error&&String(error.message).startsWith("Free plan limit:")?String(error.message)+" Your local changes are pending.":missing?"Library sync needs the Supabase setup script. Local saves still work.":"Library sync paused. Local changes will retry automatically.")
    }
   }while(again&&active)
   running=false
  }
  const changed=(event:Event)=>{if((event as CustomEvent).detail===user){set("Syncing library…");void refresh()}}
  const published=(event:Event)=>{
   const d=(event as CustomEvent).detail
   if(d.user===user)show(d.message?d.name+" · "+d.message:"")
  }
  window.addEventListener("alter-world-public-status",published)
  window.addEventListener("alter-sync-request",changed)
  window.addEventListener("focus",refresh)
  window.addEventListener("online",refresh)
  const interval=setInterval(()=>{if(!document.hidden)void refresh()},60000)
  void refresh()
  return ()=>{active=false;clearInterval(interval);window.removeEventListener("focus",refresh);window.removeEventListener("online",refresh);window.removeEventListener("alter-sync-request",changed)}
 },[user])
 return <div className="template-sync"><small role="status">{status}{publication&&" · "+publication}</small> <button type="button" className="text-button" onClick={()=>requestSync(user)}>Sync now</button></div>
}
