import {useEffect,useRef,useState} from "react"
import {supabase} from "../lib/supabase"
import Roleplays,{api,Inquiry,Work,type Item,type Choice} from "./Roleplays"
import {matchOptions,swipe,type Action} from "./matchLogic"
import {NightSky} from "./AuthPanel"
import {groups} from "./writingChoices"
import "./matchPage.css"

type Story=Item&{decision?:"draft"|"skip";token?:string;message?:string;attachment?:string;changed?:string}
const tabs={discover:"For you",all:"All",drafts:"Drafts"}
type Tab=keyof typeof tabs
type Context={visit:(id:string)=>void;inbox:()=>void}
async function match<T>(task:string,options:object){
 const {data,error}=await supabase.rpc("alter_match_api",{task,options})
 if(error)throw Error(error.code==="PGRST202"?"Install Alter-10.12.3-Match.sql in Supabase to enable Match.":error.code==="P0001"?error.message:"Couldn’t confirm the update. Refresh Match before trying again.")
 return data as T
}
const problem=(e:unknown)=>e instanceof Error?e.message:"Check your connection and retry."

function Application({item,close,success}:{item:Story;close:()=>void;success:(text:string)=>void}){
 const dialog=useRef<HTMLDialogElement>(null)
 const [note,write]=useState(item.message??"")
 const [post,pick]=useState(item.attachment??"")
 const [choices,set]=useState<Choice[]>([])
 const [warning,warn]=useState("")
 const [error,fail]=useState("")
 const [busy,wait]=useState(false)
 useEffect(()=>{
  let live=true
  const el=dialog.current!
  el.showModal()
  api<Choice[]>("choices").then(items=>{if(live)set(items.filter(c=>c.kind==="character"))}).catch(()=>{if(live)warn("Character list unavailable. You can still write a message.")})
  return ()=>{live=false;el.close()}
 },[])
 function cancel(){
  if(!busy&&((note===(item.message??"")&&post===(item.attachment??""))||confirm("Discard unsaved edits?")))close()
 }
 async function save(action:"draft"|"send"){
  wait(true);fail("")
  try{
   await match(action,matchOptions(item,action,note,post))
   success(action==="draft"?"Private draft saved.":"Application sent. Track it in Roleplay inquiries → Sent.")
  }catch(e){fail(problem(e));wait(false)}
 }
 return <dialog className="sc-modal match-editor" ref={dialog} aria-labelledby="match-title" onCancel={e=>{e.preventDefault();cancel()}}>
  <header className="mc-letter"><small>✦　Application to {item.pen}</small>
  <h2 id="match-title">{item.title}</h2></header>
  <details><summary>Review inquiry</summary><Inquiry item={item}/></details>
  <label>Your message<textarea rows={6} maxLength={1000} disabled={busy} placeholder="Introduce yourself and share a scene you’d love to write…" value={note} onChange={e=>write(e.target.value)}/></label>
  <small className="mc-count">{note.length} / 1,000</small>
  <label>Published character (optional)<select value={post} disabled={busy} onChange={e=>pick(e.target.value)}>
   <option value="">No character attached</option>
   {post&&!choices.some(c=>c.id===post)&&<option value={post}>Current character</option>}
   {choices.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}
  </select></label>
  {warning&&<p>{warning}</p>}
  <p>Only you can see saved drafts. Sending shares your message and any attached character with {item.pen}.</p>
  {error&&<p role="alert">{error}</p>}
  <div className="sc-tools"><button disabled={busy} onClick={cancel}>Cancel</button>
   <button disabled={busy} onClick={()=>save("draft")}>Save draft</button>
   <button className="sc-main" disabled={busy||!note.trim()} onClick={()=>save("send")}>Send application</button></div>
 </dialog>
}

function StoryCard({item:i,deck,busy,act,edit,visit,copy}:{item:Story;deck:boolean;busy:boolean;act:(a:Action)=>void;edit:()=>void;visit:Context["visit"];copy:()=>void}){
 const start=useRef<{id:number;x:number;y:number}|null>(null)
 const [dx,drag]=useState(0)
 const tags=Array.from(new Set([i.format==="1x1"?"1×1":i.format,i.details?.type,i.details?.rating,i.genre,...(i.traits?.genres??[]),...(i.traits?.writing_styles??[])].filter(Boolean)))
 const common=Array.from(new Set(Object.values(i.reasons??{}).flat()))
 const ready=i.state==="open"&&!i.response
 function reset(){start.current=null;drag(0)}
 return <article className={"mc-card"+(deck?" mc-deck":"")} style={dx?{transform:"translateX("+dx+"px) rotate("+dx/34+"deg)"}:undefined}
  onPointerDown={e=>{
   if(!deck||busy||!e.isPrimary||e.button!==0||(e.target as Element).closest("button,summary,details,a,input"))return
   start.current={id:e.pointerId,x:e.clientX,y:e.clientY}
   e.currentTarget.setPointerCapture(e.pointerId)
  }}
  onPointerMove={e=>{
   const s=start.current
   if(!s||e.pointerId!==s.id)return
   const x=e.clientX-s.x
   if(Math.abs(x)>10)drag(Math.max(-145,Math.min(145,x)))
  }}
  onPointerCancel={reset} onLostPointerCapture={reset}
  onPointerUp={e=>{
   const s=start.current
   if(!s||s.id!==e.pointerId)return
   const action=swipe(e.clientX-s.x,e.clientY-s.y,e.currentTarget.clientWidth)
   reset()
   if(action&&!busy&&ready)act(action)
  }}>
  <header className="mc-cover">
   <div className="mc-sky" aria-hidden="true"><NightSky/></div>
   <small>{i.response||i.state} {i.decision==="skip"?" · Skipped":i.decision==="draft"?" · Draft saved":""}</small>
   <h2>{i.title}</h2>
   <button className="mc-author" onClick={()=>visit(i.creator)}><b>{Array.from(i.pen||"✦")[0]}</b>{i.pen} {i.username&&<span>@{i.username}</span>}</button>
   {!!dx&&<strong className="mc-hint">{dx<0?"← Skip":"Save draft →"}</strong>}
  </header>
  <div className="mc-body">
   <div className="mc-story"><div className="mc-tags">{tags.map(t=><span key={t}>{t}</span>)}</div>
   {i.details?.warnings&&<p className="mc-warning">Content warnings · {i.details.warnings}</p>}
   <p className="mc-pitch">{i.pitch}</p>
   <details><summary>Full inquiry</summary><Inquiry item={i}/></details>
   <div className="mc-links">
    {i.linked?.map(c=><Work key={c.id} id={c.id} title={c.title}/>)}
    {i.post&&<Work id={i.post}/>}
    {i.copyable&&i.state!=="closed"&&<button disabled={busy} onClick={copy}>Save template</button>}
   </div>
   </div>
   <aside className="mc-fit">
    <h3>Writing together</h3>
    {common.length>0&&<div className="mc-common"><strong>✦ In common</strong><div className="mc-tags">{common.map(t=><span key={t}>{t}</span>)}</div></div>}
    {i.traits?.perspectives?.length?<p><strong>Perspective</strong>{i.traits.perspectives.join(" · ")}</p>:null}
    <p><strong>Partner preferences</strong>{i.preferences||"No preferences listed."}</p>
   </aside>
   {i.decision==="draft"&&<div className="mc-note"><small>YOUR PRIVATE DRAFT</small><p>{i.message||"No message written yet."}</p></div>}
   <footer>
    {deck&&<button disabled={busy} onClick={()=>act("skip")}>← Skip</button>}
    {i.decision&&<button disabled={busy} onClick={()=>{if(i.decision==="skip"||confirm("Delete this private application draft?"))act("clear")}}>{i.decision==="skip"?"Restore":"Discard draft"}</button>}
    {ready&&i.decision!=="draft"&&<button disabled={busy} className="sc-main" onClick={()=>act("draft")}>♡ Save draft</button>}
    {ready&&<button disabled={busy} className={i.decision==="draft"?"sc-main":""} onClick={edit}>{i.decision==="draft"?"Continue application":"Write application"}</button>}
    {!ready&&<small>{i.response?"Already submitted":"Applications paused"}</small>}
   </footer>
  </div>
 </article>
}

export default function MatchPage({visit,inbox}:Context){
 const [mine,manage]=useState(false)
 const [tab,select]=useState<Tab>("discover")
 const [query,search]=useState("")
 const [format,filter]=useState("")
 const [offset,page]=useState(0)
 const [version,reload]=useState(0)
 const [rows,set]=useState<Story[]>()
 const [error,fail]=useState("")
 const [notice,tell]=useState("")
 const [last,undo]=useState<Story>()
 const [draft,edit]=useState<Story>()
 const [busy,wait]=useState(false)
 useEffect(()=>{
  let live=true
  const timer=setTimeout(()=>{
   match<Story[]>("list",{section:tab,query:query.trim(),format,offset}).then(items=>{
    if(!live)return
    if(!items.length&&offset)page(Math.max(0,offset-12))
    else set(items)
   }).catch(e=>{if(live)fail(problem(e))})
  },query?240:0)
  return ()=>{live=false;clearTimeout(timer)}
 },[tab,query,format,offset,version])
 function refresh(text="",reset=false){
  set(undefined);fail("");tell(text);undo(undefined)
  if(reset)page(0)
  reload(x=>x+1)
 }
 function go(next:Tab){select(next);filter("");search("");refresh("",true)}
 async function act(i:Story,a:Action|"copy"){
  if(busy)return
  wait(true);fail("");tell("");undo(undefined)
  try{
   if(a==="copy"){await api("copy",{id:i.id,revision:i.revision});tell("Template saved in Studio.");return}
   const token=await match<string>(a,matchOptions(i,a))
   refresh(a==="clear"?"Choice cleared.":a==="skip"?"Skipped. Still available in All.":"Saved to Drafts. Nothing sent.")
   if(a==="skip"||(a==="draft"&&!i.decision))undo({...i,token})
  }catch(e){fail(problem(e))}
  finally{wait(false)}
 }
 const deck=tab==="discover"
 if(mine)return <section className="sc match-page mc-mine"><button onClick={()=>{manage(false);refresh()}}>← Back to Match</button><Roleplays mode="studio"/></section>
 return <section className="sc rp match-page">
  <header className="mc-heading"><div><small>✦　Discovery</small><h1>Match</h1><p>Find your next writing partner.</p></div><div className="mc-shortcuts"><button onClick={inbox}>Applications →</button><button className="sc-main" disabled={busy} onClick={()=>manage(true)}>My roleplays</button></div></header>
  <div className="mc-bar">
   <nav aria-label="Match views">{(Object.keys(tabs) as Tab[]).map(t=><button key={t} disabled={busy} aria-pressed={t===tab} onClick={()=>go(t)}>{tabs[t]}</button>)}</nav>
   <input type="search" disabled={busy} aria-label="Search roleplays" placeholder="Search stories, genres or writers" value={query} onChange={e=>{search(e.target.value);refresh("",true)}}/>
   <select aria-label="Roleplay format" disabled={busy} value={format} onChange={e=>{filter(e.target.value);refresh("",true)}}>
    <option value="">All formats</option>{["1x1","Group","Either","World"].map(f=><option key={f}>{f}</option>)}
   </select>
   <button aria-label="Refresh Match" title="Refresh Match" disabled={busy} onClick={()=>refresh()}>↻</button>
  </div>
  <details className="mc-quick"><summary>Quick search by genre or writing style</summary>
   {["genres","writing_styles"].map(k=><div key={k}>{groups[k].map(t=><button key={t} disabled={busy} aria-pressed={query===t} onClick={()=>{search(query===t?"":t);refresh("",true)}}>{t}</button>)}</div>)}
  </details>
  <div className="mc-status" role="status">{busy?"Saving…":notice||(!rows&&!error?"Finding stories…":deck?"Swipe left to skip or right to save a private draft.":tab==="all"?"Newest first, including skipped inquiries.":"Only you can see these applications.")}
   {last&&!busy&&<button onClick={()=>act(last,"clear")}>Undo</button>}</div>
  {error&&<p role="alert">{error}</p>}
  {rows&&!rows.length&&<div className="mc-empty"><h2>{query||format?"No matching stories":deck?"You’re caught up":tab==="drafts"?"No drafts yet":"No inquiries yet"}</h2>
   {query||format?<button onClick={()=>go(tab)}>Clear filters</button>:<button onClick={()=>go(deck?"all":"discover")}>{deck?"Browse all inquiries":"Explore recommendations"}</button>}</div>}
  <div className={deck?"mc-stack":"mc-grid"}>
   {rows?.slice(0,deck?1:12).map(i=><StoryCard key={i.id} item={i} deck={deck} busy={busy} visit={visit} edit={()=>edit(i)} copy={()=>act(i,"copy")} act={a=>act(i,a)}/>)}
  </div>
  {!deck&&rows&&(offset>0||rows.length>12)&&<div className="sc-tools">
   <button disabled={busy||!offset} onClick={()=>{page(offset-12);refresh()}}>Previous</button>
   Page {offset/12+1}
   <button disabled={busy||rows.length<=12} onClick={()=>{page(offset+12);refresh()}}>Next</button>
  </div>}
  {draft&&<Application item={draft} close={()=>edit(undefined)} success={text=>{edit(undefined);refresh(text)}}/>}
 </section>
}
