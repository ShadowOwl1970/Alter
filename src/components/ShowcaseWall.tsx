import {useLayoutEffect,useRef,useState} from "react"
import type {Card,Filters,Stats} from "./social"
import {Reactions} from "./SocialControls"
import "./showcaseWall.css"

const paths={
 art:"M3 4h18v16H3zM3 16l6-6 5 5 3-3 4 4M15 8h.01",
 bento:"M3 4h11v10H3zM17 4h4v10h-4zM3 17h18v3H3z",
 grid:"M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
 list:"M8 5h13M8 12h13M8 19h13M3 5h.4M3 12h.4M3 19h.4",
 funnel:"M2 4h20l-8 9v6l-4 2v-8z",
 pen:"M4 20h4L21 7l-4-4L4 16zM14 6l4 4",
 chat:"M5 17a9 9 0 1 1 4 3l-6 1z"
}
function SymbolIcon({name}:{name:keyof typeof paths}){
 return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d={paths[name]}/></svg>
}
const tabs=["For You","Following","Characters","Worlds","Templates","Posts","Saved","All"]
export function WallBar({filters,apply,grid,stream,toggle}:{filters:Filters;apply:(next:Partial<Filters>)=>void;grid:boolean;stream?:boolean;toggle:(value:boolean,live?:boolean)=>void}){
 const selected=filters.bookmarks?"Saved":filters.mine?"":filters.templates?"Templates":filters.following?"Following":filters.kind==="character"?"Characters":filters.kind==="world"?"Worlds":filters.kind==="creative"?"Posts":filters.sort==="personal"?"For You":"All"
 function pick(label:string){
  apply({kind:label==="Characters"?"character":label==="Worlds"?"world":label==="Posts"?"creative":"",mine:false,bookmarks:label==="Saved",templates:label==="Templates",following:label==="Following",sort:label==="For You"?"personal":label==="All"?"recent":filters.sort})
 }
 const count=[filters.tag,filters.genre,filters.query,filters.mine,filters.bookmarks,filters.kind==="creative"].filter(Boolean).length
 return <div className="wall-bar">
  <nav aria-label="Showcase categories">{tabs.map(label=><button key={label} aria-pressed={selected===label} onClick={()=>pick(label)}>{label}</button>)}</nav>
  <div className="wall-options">
   <div role="group" aria-label="Showcase view">
    <button aria-label="Grid" title="Grid" aria-pressed={grid} onClick={()=>toggle(true)}><SymbolIcon name="grid"/></button>
    <button aria-label="Live feed" title="Live feed" aria-pressed={!grid&&stream} onClick={()=>toggle(false,true)}><SymbolIcon name="list"/></button>
    <button aria-label="Bento" title="Bento" aria-pressed={!grid&&!stream} onClick={()=>toggle(false)}><SymbolIcon name="bento"/></button>
   </div>
   <select aria-label="Sort Showcase" value={filters.sort} onChange={e=>apply({sort:e.target.value})}>
    <option value="personal">Sort: Relevant</option><option value="recent">Sort: Recent</option><option value="popular">Sort: Popular</option>
   </select>
   <button className="wall-filter" aria-label="Showcase filters" title="Search and filters" onClick={()=>window.dispatchEvent(new Event("alter-show-filters"))}><SymbolIcon name="funnel"/>{count||null}</button>
  </div>
 </div>
}
export function WallCard({post,read,visit,update,action}:{action:(type:"report"|"message")=>void;post:Card;read:(id:string,comments?:boolean)=>void;visit:(id:string)=>void;update:(stats:Stats)=>void}){
 const ref=useRef<HTMLElement>(null)
 const [failed,fail]=useState(false)
 const [more,menu]=useState(false)
 const art=!!post.thumbnail&&!failed
 const title=post.title==="Creative update"&&post.intro?"":post.title
 useLayoutEffect(()=>{
  const el=ref.current
  if(!el)return
  // The grid has 4px tracks. Keep natural artwork proportions and keyboard order.
  const size=()=>{el.style.gridRowEnd="span "+Math.ceil((el.getBoundingClientRect().height+16)/4)}
  size()
  const observer=new ResizeObserver(size)
  observer.observe(el)
  return ()=>observer.disconnect()
 },[])
 return <article className="wall-card" ref={ref} onKeyDown={e=>{if(e.key==="Escape")menu(false)}} onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))menu(false)}}>
  <button className="wall-open" aria-label={"Open "+post.title} onClick={()=>read(post.id)}>
   {art?<span className="wall-art"><img src={post.thumbnail} loading="lazy" decoding="async" alt="" onError={()=>fail(true)}/><i><SymbolIcon name="art"/></i></span>:<i className="wall-glyph"><SymbolIcon name={post.allowCopy?"grid":"pen"}/></i>}
   <span className="exhibit-kind">{post.kind==="creative"?"Post":post.kind==="character"?"Character":"World"}{post.allowCopy?" · Template":""}</span>
   {title&&<strong>{title}</strong>}
   {post.intro&&<span className="wall-excerpt">{post.intro}</span>}
  </button>
  <button className="wall-by" onClick={()=>visit(post.creator)}>{post.avatar?<img src={post.avatar} alt=""/>:<b>{post.byline?.[0]||"✦"}</b>}{post.byline}</button>
  <button className="wall-more" aria-expanded={more} aria-label={"Options for "+post.title} onClick={()=>menu(!more)}>•••</button>
  {more&&<div className="wall-pop">
   <button onClick={()=>read(post.id)}>View post</button>
   <button onClick={()=>visit(post.creator)}>View profile</button>
   {!post.mine&&<>
    <button onClick={()=>{menu(false);action("message")}}>Message creator</button>
    <button onClick={()=>{menu(false);action("report")}}>Report post</button>
   </>}
   {post.allowCopy&&<button onClick={()=>read(post.id)}>View template</button>}
  </div>}
  <footer><Reactions compact post={post} update={update}/><button className="wall-comments" aria-label={"Comments on "+post.title+" · "+post.comments} onClick={()=>read(post.id,true)}><SymbolIcon name="chat"/>{post.comments}</button></footer>
 </article>
}
