import {Fragment,useEffect,useRef,useState,type ReactNode} from "react"
import {watchLibrary} from "./templateSync"
import {validWorld,type World} from "./worldModel"
import {stores} from "./vaultPlan"
import {Picture} from "./WorldArt"
import {ArtworkImage} from "./CloudArtwork"
import {limits} from "./libraryFile"
import "./moon.css"

const logoUrl=import.meta.env.BASE_URL+"images/alter-logo.png"
const icons={
 Home:"M3 10 12 3l9 7v11h-6v-7H9v7H3z",
 Studio:"M2 7l10-5 10 5-10 5z M2 12l10 5 10-5M2 17l10 5 10-5",
 Characters:"M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M3 21v-2c0-8 18-8 18 0v2z",
 Worlds:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2c-7 5-7 15 0 20 7-5 7-15 0-20",
 Templates:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
 Showcase:"M3 4h18v16H3z M3 16l6-6 5 5 3-3 4 4 M15 8h.01",
 Match:"M12 20 4 12C-2 5 7 -1 12 6c5-7 14-1 8 6z",
 Messages:"M5 3h14q3 0 3 3v10q0 3-3 3H8l-6 3V6q0-3 3-3M7 11h.1M12 11h.1M17 11h.1",
 "Joined Worlds":"M9 11a4 4 0 1 0 0-8 4 4 0 1 0 0 8M2 21v-2c0-7 14-7 14 0v2M16 3a4 4 0 0 1 0 8m2 3q4 1 4 7",
 Search:"M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6",
 Roleplays:"M4 20h4L21 7l-4-4L4 16z M14 6l4 4"
}
export type Page=Exclude<keyof typeof icons,"Search"|"Studio">
export function Icon({name}:{name:keyof typeof icons}){
 return <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={icons[name]}/></svg>
}
export function useWorldShelf(user:string,page?:Page){
 const key=stores.world+user
 function read():World[]{
  try{return JSON.parse(localStorage.getItem(key)||"[]").filter((x:unknown)=>validWorld(x)).sort((a:World,b:World)=>b.updated.localeCompare(a.updated))}catch{return []}
 }
 const [list,set]=useState(read)
 useEffect(()=>{set(read());return watchLibrary(key,()=>set(read()))},[key,page])
 return list
}
type Go=(page:Page,id?:string)=>void
type Item={id:string;name:string;art:string}
const pages:Page[]=["Home","Characters","Worlds","Roleplays","Templates","Showcase","Match","Messages","Joined Worlds"]
export function Navigation({current,go,count,actions,user}:{current:Page;go:Go;count:number;actions:ReactNode;user:string}){
 const [compact,collapse]=useState(()=>{try{return localStorage.getItem("alter-nav-compact")==="yes"}catch{return false}})
 const [studio,expand]=useState(true)
 const [open,show]=useState(false)
 const [query,search]=useState("")
 const [cursor,point]=useState(0)
 const input=useRef<HTMLInputElement>(null)
 useEffect(()=>{if(pages.slice(1,5).includes(current))expand(true)},[current])
 const worlds=useWorldShelf(user,current)
 const [people,set]=useState<Pick<Item,"id"|"name">[]>([])
 function refresh(){
  try{set(JSON.parse(localStorage.getItem("alter-characters-v3:"+user)||"[]").map((c:{id:string;fields:{name:string}})=>({id:c.id,name:String(c.fields.name||"Unnamed")})))}catch{set([])}
 }
 useEffect(()=>{
  function key(e:KeyboardEvent){
   if(e.key==="Escape"){show(false);point(0);search("")}
   if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"&&!document.querySelector("dialog[open]")){e.preventDefault();input.current?.focus()}
  }
  window.addEventListener("keydown",key);return ()=>window.removeEventListener("keydown",key)
 },[])
 const results:{page:Page;name:string;id?:string}[]=[
  ...pages.map(page=>({name:page,page})),
  ...people.map(c=>({...c,page:"Characters" as const})),
  ...worlds.map(w=>({name:w.name,page:"Worlds" as const,id:w.id}))
 ].filter(r=>r.name.toLowerCase().includes(query.toLowerCase().trim()))
 function jump(p:Page,id?:string){if(pages.slice(1,5).includes(p))expand(true);show(false);point(0);search("");input.current?.blur();go(p,id)}
 return <>
 <aside id="moon-nav" className="moon-nav" data-compact={compact} data-open={open}>
  <button className="moon-brand" aria-label="Alter home" onClick={()=>jump("Home")}><img src={logoUrl} width="46" height="46" alt=""/><span>Alter</span></button>
  <nav aria-label="Main navigation">{pages.map((p,index)=>{
    const nested=index>=1&&index<=4
    return <Fragment key={p}>
      {p==="Characters"&&<button className="studio-label" aria-expanded={studio} onClick={()=>expand(!studio)}><Icon name="Studio"/>Studio <span aria-hidden="true">{studio?"⌃":"⌄"}</span></button>}
      <button title={p} aria-label={p} aria-current={current===p?"page":undefined}
        className={nested?"moon-sub":""} data-folded={nested&&!studio} onClick={()=>jump(p)}>
        <Icon name={p}/><span>{p}</span>{p==="Messages"&&count>0&&<b className="msg-count">{count}</b>}
      </button>
    </Fragment>
  })}</nav>
 </aside>
 {open&&<button className="moon-scrim" aria-label="Close navigation" onClick={()=>show(false)}/>}
 <header className="moon-top">
 <button className="moon-fold" title={compact?"Expand navigation":"Collapse navigation"} aria-label={compact?"Expand navigation":"Collapse navigation"} aria-expanded={!compact} aria-controls="moon-nav" onClick={()=>{
   collapse(!compact)
   try{localStorage.setItem("alter-nav-compact",compact?"no":"yes")}catch{/* Use session state only. */}
 }}><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="3"/><path d="M9 4v16"/></svg></button>
 <button className="moon-menu" aria-label="Menu" aria-expanded={open} aria-controls="moon-nav" onClick={()=>show(!open)}>☰</button>
 <button className="moon-mobile-brand" aria-label="Alter home" onClick={()=>jump("Home")}><img src={logoUrl} width="36" height="36" alt=""/></button>
 <div className="moon-search" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget)){point(0);search("")}}}>
  <Icon name="Search"/><input ref={input} type="search" placeholder="Search Alter…" aria-label="Search pages and local library" value={query} onFocus={refresh} onChange={e=>{point(0);search(e.target.value)}} role="combobox" aria-autocomplete="list" aria-expanded={!!query.trim()} aria-controls={query.trim()?"alter-results":undefined} aria-activedescendant={query.trim()&&results[cursor]?"alter-result-"+cursor:undefined} onKeyDown={e=>{
   if(!query.trim()||!results.length||e.nativeEvent.isComposing)return
   if(e.key==="Enter"){const hit=results[cursor]??results[0];jump(hit.page,hit.id)}
   if(e.key==="ArrowDown"||e.key==="ArrowUp"){
    e.preventDefault()
    const next=(cursor+(e.key==="ArrowDown"?1:-1)+results.length)%results.length
    point(next);document.getElementById("alter-result-"+next)?.scrollIntoView({block:"nearest"})
   }
  }}/>{current==="Showcase"&&<button className="filter-toggle" onClick={()=>window.dispatchEvent(new Event("alter-show-filters"))}>Filters</button>}
  {query.trim()&&<div className="moon-results" id="alter-results" role="listbox" aria-label="Search results">{results.length?results.map((r,index)=><button id={"alter-result-"+index} role="option" aria-selected={index===cursor} tabIndex={-1} key={r.page+r.id} onMouseDown={e=>e.preventDefault()} onClick={()=>jump(r.page,r.id)}>{r.name}<small>{r.id?r.page:"Page"}</small></button>):"No pages or local creations found."}</div>}
 </div>
 <div className="moon-actions">{actions}</div>
 </header></>
}
export function Shelf({kind,items,go}:{kind:"Characters"|"Worlds";items:Item[];go:Go}){
 const isWorld=kind==="Worlds"
 return <section className="moon-card">
  <h2><Icon name={kind}/>Your {kind}<button onClick={()=>go(kind)}>View all →</button></h2>
  <div className="moon-strip" data-world={isWorld}>{items.map(item=><button key={item.id} title={item.name} aria-label={item.name} onClick={()=>go(kind,item.id)}>{!item.art?<span className="moon-initial">{item.name.charAt(0)}</span>:isWorld?<Picture src={item.art} alt=""/>:<ArtworkImage source={item.art} alt=""/>}<span className="moon-caption">{item.name}</span></button>)}
  {items.length<limits[isWorld?"world":"character"]&&<button className="moon-add" onClick={()=>go(kind,"new")} aria-label={isWorld?"Create world":"Create character"}>+</button>}
  {!items.length&&<small>{isWorld?"Build your first world":"Create your first character"}</small>}</div>
 </section>
}

