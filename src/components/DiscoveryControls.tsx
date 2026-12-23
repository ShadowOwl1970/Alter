import {useId,useRef,useState} from "react"
import {genres,reasons} from "./discovery"
import {social,problem} from "./showcaseApi"
import type {Filters} from "./social"
import "./showcase.css"
import "./discovery.css"

export function Genre({value,change}:{value:string;change:(s:string)=>void}){
 const id=useId()
 return <label>Genre<input list={id} maxLength={48} value={value} placeholder="e.g. Fantasy" onChange={e=>change(e.target.value)}/>
  <datalist id={id}>{genres.map(g=><option value={g} key={g}/>)}</datalist></label>
}
export function Discovery({filters,apply}:{filters:Filters;apply:(v:Partial<Filters>)=>void}){
 const [genre,choose]=useState(filters.genre)
 const [tag,type]=useState(filters.tag)
 const [query,search]=useState(filters.query)
 return <>
  <div className="sc-tools sc-sort" role="group" aria-label="Discovery order">
   {Object.entries({recent:"Recent",popular:"Popular",personal:"For You"}).map(([sort,label])=>
    <button key={sort} aria-pressed={filters.sort===sort} onClick={()=>apply({sort})}>{label}</button>)}
  </div>
  {filters.sort==="personal"&&<p>Favorite genres, tags from likes and bookmarks, and creators you follow come first. Recent posts fill the rest.</p>}
  {filters.sort==="popular"&&<p>Ranked by likes and distinct commenters, with newer posts first on ties.</p>}
  <form className="sc-discover" onSubmit={e=>{e.preventDefault();apply({genre:genre.trim(),tag:tag.trim().replace(/^#+/,"").trim().toLowerCase(),query:query.trim()})}}>
   <label>Search Showcase<input type="search" maxLength={120} placeholder="Titles, writers, tags…" value={query} onChange={e=>search(e.target.value)}/></label>
   <Genre value={genre} change={choose}/>
   <label>Tag<input placeholder="Any tag" maxLength={33} value={tag} onChange={e=>type(e.target.value)}/></label>
   <button type="submit" className="sc-main">Search</button>
   <button type="button" onClick={()=>{search("");choose("");type("");apply({creator:filters.creator,genre:"",tag:"",query:"",kind:"",mine:false,following:false,bookmarks:false,templates:false,sort:"recent"})}}>Reset</button>
  </form>
 </>
}

export function Safety({kind,id,creator,refresh,dismiss}:{dismiss?:()=>void;kind:"creator"|"post"|"comment";id:string;creator:string;refresh:()=>void}){
 const modal=useRef<HTMLDialogElement>(null)
 const [reason,choose]=useState(reasons[0])
 const [details,write]=useState("")
 const [busy,wait]=useState(false)
 const [error,report]=useState("")
 const [sent,done]=useState(false)
 async function run(block:boolean){
  if(block&&!confirm("Block this account? Your Showcase posts and comments will be hidden from each other. Mutual follows and likes will be removed. Saved template copies stay private."))return
  wait(true);report("")
  try{
   if(block){await social("block",{creator});modal.current?.close();refresh()}
   else{await social("report",{kind,id,reason,details});done(true)}
  }catch(e){report(problem(e))}finally{wait(false)}
 }
 return <>
  {!dismiss&&<button type="button" className="so-link" onClick={()=>modal.current?.showModal()}>Report or block</button>}
  <dialog className="sc-modal sc-safety" onClose={dismiss} ref={el=>{modal.current=el;if(el&&dismiss&&!el.open)el.showModal()}} aria-label="Report or block" onCancel={e=>{if(busy)e.preventDefault()}}>
   <div className="sc-tools"><h2>Report {kind}</h2><button disabled={busy} onClick={()=>modal.current?.close()}>Close</button></div>
   {sent?<p role="status">Report saved for review.</p>:<form onSubmit={e=>{e.preventDefault();void run(false)}}>
    <label>Reason<select value={reason} onChange={e=>choose(e.target.value)}>{reasons.map(r=><option key={r}>{r}</option>)}</select></label>
    <label>Details (optional)<textarea rows={3} maxLength={1000} value={details} onChange={e=>write(e.target.value)}/></label>
    <p>Reports are private to Alter administrators. Reporting does not automatically hide the item.</p>
    <button className="sc-main" disabled={busy}>Submit report</button>
   </form>}
   {error&&<p role="alert">{error}</p>}
   <hr/><button disabled={busy} onClick={()=>run(true)}>Block account</button>
  </dialog>
 </>
}
export function Blocked(){
 const modal=useRef<HTMLDialogElement>(null)
 const [list,set]=useState<{id:string;pen:string}[]>([])
 const [busy,wait]=useState(false)
 const [error,report]=useState("")
 async function load(creator?:string){
  wait(true);report("")
  try{
   if(creator){await social("unblock",{creator})}
   set(await social("blocked",{}))
  }catch(e){report(problem(e))}finally{wait(false)}
 }
 return <>
  <button onClick={()=>{modal.current?.showModal();void load()}}>Blocked accounts</button>
  <dialog ref={modal} className="sc-modal" aria-label="Blocked accounts">
   <div className="sc-tools"><h2>Blocked accounts</h2><button onClick={()=>modal.current?.close()}>Close</button></div>
   {error&&<p role="alert">{error}</p>}
   {busy?<p>Loading…</p>:!error&&!list.length?<p>No blocked accounts.</p>:list.map(c=><div className="sc-tools" key={c.id}>{c.pen} · #{c.id.slice(0,8)}
    <button disabled={busy} onClick={()=>{if(confirm("Unblock "+c.pen+"? Previous likes and follows will not be restored."))void load(c.id)}}>Unblock</button></div>)}
  </dialog>
 </>
}
