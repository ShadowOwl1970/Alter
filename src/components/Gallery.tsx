import {useEffect,useRef,useState,type ReactNode} from "react"
import {Icon} from "./Moon"
import {supabase} from "../lib/supabase"
import {showcase} from "./showcaseApi"
import type {Index} from "./worldShareModel"
import "./gallery.css"

const strokes={
 grid:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
 list:"M8 5h13M8 12h13M8 19h13M3 5h.5M3 12h.5M3 19h.5",
 edit:"M4 20h4L21 7l-4-4L4 16z M14 6l4 4",
 copy:"M8 8h12v13H8z M15 8V3H3v13h5",
 star:"M12 2l3.2 6.5 7.2 1-5.2 5.1 1.2 7.2-6.4-3.4-6.4 3.4 1.2-7.2-5.2-5.1 7.2-1z",
 clock:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2",
 lock:"M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3"
}
export function Mark({name}:{name:keyof typeof strokes}){
 return <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round"><path d={strokes[name]}/></svg>
}
export function useGallery(user:string,kind:string){
 const key="alter-gallery:"+user+":"+kind
 const [list,set]=useState(()=>{try{return localStorage.getItem(key)==="list"}catch{return false}})
 const views=<div className="ga-views" role="group" aria-label="Gallery view">
 {(["grid","list"] as const).map(v=><button key={v} aria-label={v==="list"?"List view":"Grid view"} aria-pressed={list===(v==="list")} onClick={()=>{set(v==="list");try{localStorage.setItem(key,v)}catch{/* session only */}}}><Mark name={v}/></button>)}
 </div>
 return {list,views}
}
export function GalleryHead({world=false,create,disabled,tools,children}:{world?:boolean;create:()=>void;disabled:boolean;tools:ReactNode;children?:ReactNode}){
 const menu=useRef<HTMLDetailsElement>(null)
 useEffect(()=>{
  function outside(e:PointerEvent){
   if(menu.current&&e.target instanceof Node&&!menu.current.contains(e.target))menu.current.open=false
  }
  document.addEventListener("pointerdown",outside)
  return ()=>document.removeEventListener("pointerdown",outside)
 },[])
 const title=world?"Worlds":"Characters"
 return <>
 <header className="ga-head"><Icon name={title}/><div><h1>{title}</h1>
 <p>{world?"Build settings, locations, and stories for your roleplays.":"Create, manage, and bring your characters to life."}</p></div>
 <div className="ga-options">{children}<button className="ga-create" disabled={disabled} onClick={create}>＋ Create {world?"World":"Character"}</button>
 <details className="ga-tools" ref={menu} onKeyDown={e=>{if(e.key==="Escape")e.currentTarget.open=false}}><summary title="Library tools">Tools</summary><div>{tools}</div></details></div>
 </header>
 {disabled&&<small className="ga-limit">All {world?"world":"character"} slots are in use. Open Tools to export a copy.</small>}
 </>
}
export function Card({name,summary,art,chips,star,open,edit,remove,duplicate,disabled,badge}:{name:string;summary:string;art:ReactNode;chips?:{key:string;text:string}[];star:ReactNode;open:()=>void;edit:()=>void;remove:()=>void;duplicate?:()=>void;disabled?:boolean;badge?:ReactNode}){
 const [more,set]=useState(false)
 return <article className="ga-card" onKeyDown={e=>{if(e.key==="Escape")set(false)}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))set(false)}}>
 <button className="ga-open" aria-label={"View "+name} onClick={open}>
 <span className="ga-art" onErrorCapture={e=>{if(e.target instanceof HTMLImageElement)e.target.hidden=true}} onLoadCapture={e=>{if(e.target instanceof HTMLImageElement)e.target.hidden=false}}>{art||<span aria-hidden="true">✦</span>}</span>
 <span className="ga-copy"><strong>{name}</strong><span>{summary}</span></span></button>
 <div className="ga-star">{star}</div>
 {chips&&<div className="ga-chips">{chips.slice(0,3).map(t=><span key={t.key} data-field={t.key} title={t.key.replace("dnd:","")+" · "+t.text}>{t.text}</span>)}</div>}
 <footer>{badge}<button onClick={edit} aria-label={"Edit "+name}><Mark name="edit"/>Edit</button>
 {duplicate&&<button disabled={disabled} title={disabled?"Requires an available slot and completed sync":"Create a private copy"} aria-label={"Duplicate "+name} onClick={duplicate}><Mark name="copy"/>Duplicate</button>}
 <button className="ga-more" aria-label={"More options for "+name} aria-expanded={more} onClick={()=>set(!more)}>•••</button>
 </footer>
 {more&&<div className="ga-pop"><button onClick={open}>View details</button><button className="ga-remove" onClick={()=>{set(false);remove()}}>Delete</button></div>}
 </article>
}
type Status={published?:boolean;interactive?:boolean}
export function useVisibility(ids:string[],enabled:boolean){
 const [map,set]=useState<Record<string,Status>>({})
 const key=JSON.stringify(ids)
 useEffect(()=>{
  if(!enabled||key==="[]")return
  let live=true
  const names:string[]=JSON.parse(key)
  async function load(){
   const access=await Promise.resolve(supabase.rpc("alter_world_access",{action_name:"mine",args:{}})).then(({data,error})=>error?undefined:(data as Index)?.rooms).catch(()=>undefined)
   const entries=await Promise.all(names.map(async id=>{
    const interactive=Array.isArray(access)?access.some(w=>w.world===id&&w.interactive):undefined
    const post=await showcase<{id?:string}>("mine",{kind:"world",source:id}).catch(()=>null)
    return [id,{interactive,published:post&&typeof post==="object"&&!Array.isArray(post)?!!post.id:undefined}] as const
   }))
   if(live)set(Object.fromEntries(entries))
  }
  void load()
  return ()=>{live=false}
 },[key,enabled])
 return map
}
