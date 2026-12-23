import {useState} from "react"
import {detachStory,emptyChronicle,newMoment,newStory,phases,shiftEvent,type Chronicle,type Moment,type Story} from "./storyModel"
import type {World} from "./worldModel"

type Props={world:World;names:Map<string,string>;change?:(value:Chronicle)=>void}
export default function StoryPanel({world,names,change}:Props){
 const c=world.chronicle??emptyChronicle()
 const {stories,events}=c
 const [filter,show]=useState("*")
 const [expanded,expand]=useState("")
 const [search,find]=useState("")
 const lore=world.lore?.entries??[]
 const people=world.cast.map(id=>({id,name:names.get(id)||"Unavailable character"}))
 const label=(id:string)=>stories.find(s=>s.id===id)?.title||"World event"
 const shown=events.filter(e=>(filter==="*"||filter===e.story)&&[e.title,e.body,e.when,label(e.story),...e.people.map(k=>names.get(k)),...e.places.map(k=>lore.find(l=>l.id===k)?.name)].join(" ").toLowerCase().includes(search.trim().toLowerCase()))
 function story(s:Story,patch:Partial<Story>){change?.({...c,stories:stories.map(v=>s.id===v.id?{...v,...patch}:v)})}
 function event(e:Moment,patch:Partial<Moment>){change?.({...c,events:events.map(v=>e.id===v.id?{...v,...patch}:v)})}
 function edit(id:string){expand(expanded===id?"":id)}
 function reset(){show("*");find("")}
 if(!change&&!stories.length&&!events.length)return null
 return <section className="chronicle" aria-label="Stories and timeline" onKeyDown={e=>{if(e.key==="Enter"&&e.target instanceof HTMLInputElement)e.preventDefault()}}>
  <div className="world-actions"><h3>Stories · {stories.length}</h3>
   {change&&<button className="alter-primary" type="button" onClick={()=>{const s=newStory();change({...c,stories:[...stories,s]});expand(s.id)}}>+ Add story</button>}</div>
  {stories.map(s=><article className="story-row" key={s.id}>
   <button type="button" className="story-heading" aria-expanded={expanded===s.id} onClick={()=>edit(s.id)}>
    <strong>{s.title||"Untitled story"}</strong><small>{s.phase} · {events.filter(e=>e.story===s.id).length} events {expanded===s.id?"▴":"▾"}</small>
   </button>
   {expanded===s.id&&<div className="story-body">
    {change?<><label>Story title<input required value={s.title} onChange={e=>story(s,{title:e.target.value})}/></label>
     <label>Status<select value={s.phase} onChange={e=>story(s,{phase:e.target.value as Story["phase"]})}>{phases.map(p=><option key={p}>{p}</option>)}</select></label>
     <label>Synopsis<textarea rows={4} value={s.summary} onChange={e=>story(s,{summary:e.target.value})}/></label></>:<p>{s.summary}</p>}
    <div className="world-actions">
     <button type="button" onClick={()=>{find("");show(s.id)}}>Show story timeline</button>
     {change&&<button className="world-delete" type="button" onClick={()=>{if(confirm("Delete this story? Its events will remain on the world timeline.")){change(detachStory(c,s.id));reset();expand("")}}}>Delete story</button>}
    </div>
   </div>}
  </article>)}
  <h3>Timeline</h3>
  <div className="world-actions">
   <select aria-label="Timeline filter" value={filter} onChange={e=>show(e.target.value)}>
    <option value="*">All events</option><option value="">World events only</option>
    {stories.map(s=><option key={s.id} value={s.id}>{s.title||"Untitled story"}</option>)}
   </select>
   <input type="search" aria-label="Search timeline" placeholder="Find events, dates or characters" value={search} onChange={e=>find(e.target.value)}/>
   {change&&<button type="button" className="alter-primary" onClick={()=>{
    const e=newMoment(filter==="*"?"":filter);find("");expand(e.id);change({...c,events:[...events,e]})
   }}>+ Add event</button>}
  </div>
  {change&&<p><small>Use any date or era. Arrange events manually in All events. Save the world to sync changes.</small></p>}
  {!shown.length&&<p>{events.length?"No matching events.":"No events yet."}</p>}
  <ol className="story-events">{shown.map(e=>{
   const index=events.indexOf(e)
   const links=(field:"people"|"places",group:string,options:{id:string;name:string}[])=>
    !change&&!e[field].length?null:<div><h4>{group}</h4>
    <div className="world-cast">{options.filter(o=>change||e[field].includes(o.id)).map(o=>change?
     <label key={o.id}><input type="checkbox" checked={e[field].includes(o.id)} onChange={v=>event(e,{[field]:v.target.checked?[...e[field],o.id]:e[field].filter(k=>k!==o.id)})}/>{o.name}</label>:
     <span key={o.id}>{o.name}</span>)}</div>
     {!options.length&&<small>{field==="people"?"Link characters below to include them.":"Add entries under World lore first."}</small>}</div>
   return <li key={e.id}>
    <button type="button" className="story-heading" aria-expanded={expanded===e.id} onClick={()=>edit(e.id)}>
     <strong>{e.title||"Untitled event"}</strong><small>{e.when&&e.when+" · "}{label(e.story)} {expanded===e.id?"▴":"▾"}</small>
    </button>
    {expanded===e.id&&<div className="story-body">
     {change?<><label>Event title<input required value={e.title} onChange={v=>event(e,{title:v.target.value})}/></label>
      <label>Date or era<input placeholder="Year 12, First Frost" value={e.when} onChange={v=>event(e,{when:v.target.value})}/></label>
      <label>Story<select value={e.story} onChange={v=>{event(e,{story:v.target.value});reset()}}><option value="">World event</option>
       {stories.map(s=><option key={s.id} value={s.id}>{s.title||"Untitled story"}</option>)}</select></label>
      <label>What happened?<textarea rows={5} value={e.body} onChange={v=>event(e,{body:v.target.value})}/></label></>:<p>{e.body}</p>}
     {links("people","Characters",people)}
     {links("places","Lore",lore)}
     {change&&<div className="world-actions">
      {filter==="*"&&!search?<><button type="button" disabled={!index} onClick={()=>change(shiftEvent(c,e.id,-1))}>Move earlier</button>
       <button type="button" disabled={index===events.length-1} onClick={()=>change(shiftEvent(c,e.id,1))}>Move later</button></>:<button type="button" onClick={reset}>Show all to reorder</button>}
      <button className="world-delete" type="button" onClick={()=>{if(confirm("Delete this timeline event?")){change({...c,events:events.filter(v=>v.id!==e.id)});expand("")}}}>Delete event</button>
     </div>}
    </div>}
   </li>
  })}</ol>
 </section>
}
