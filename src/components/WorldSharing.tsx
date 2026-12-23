import WorldChannels from "./WorldChannels"
import {worldCall} from "./worldChannelApi"
import "./worlds.css"
import {useEffect,useState} from "react"
import {supabase} from "../lib/supabase"
import {makePreview,parts,states,validPreview,type Part,type Index,type Preview,type Room,type Submission} from "./worldShareModel"
import type {World} from "./worldModel"
import "./sharing.css"

type Character={id:string;name:string;portrait?:string}
type Send=(action:string,payload:Record<string,unknown>)=>Promise<boolean>
function Reader({preview}:{preview:Preview}){
 return <article className="invite-preview"><h3>{preview.name}</h3>
 {preview.entries.map((e,i)=><section key={i}><h4>{e.heading}</h4><p>{e.text}</p></section>)}</article>
}
function RequestCard({r,room,send}:{r:Submission;room:Room;send:Send}){
 const [issue,warn]=useState("")
 const [feedback,set]=useState("")
 const [pitch,write]=useState(r.pitch)
 const args={code:room.code,id:r.id,revision:r.revision}
 return <article className="invite-ticket">
  <strong>{r.name}</strong> <small>{states[r.state]}</small>
  <p>{r.pitch}</p>
  {room.owner&&r.accepted&&<button type="button" onClick={async()=>{
   if(!confirm("Revoke access for "+r.accepted?.name+"? Other approved characters retain access. Previous messages remain."))return
   try{
    await worldCall(room.code,"revoke",{request:r.id,revision:r.revision})
    await send("open",{code:room.code})
   }catch(e){warn(String(e))}
  }}>Revoke character access</button>}
  {issue&&<p role="alert">{issue}</p>}
  {r.feedback&&<p><strong>Feedback</strong> {r.feedback}</p>}
  {r.accepted&&r.state!=="approved"&&<details><summary>Previous approval still active</summary><p>{r.accepted.name} — {r.accepted.pitch}</p></details>}
  {room.owner&&r.state==="pending"&&<>
   <label>Private feedback<textarea maxLength={1500} rows={3} value={feedback} onChange={e=>set(e.target.value)}/></label>
   <div className="world-actions">{(["approved","changes","declined"] as const).map((state,i)=>
    <button type="button" key={state} disabled={state==="changes"&&!feedback.trim()} onClick={()=>void send("review",{...args,state,feedback})}>{["Approve","Request changes","Decline"][i]}</button>)}</div>
  </>}
  {!room.owner&&<>
   {room.interactive&&(r.state==="changes"||r.state==="approved")&&<details><summary>Revise introduction</summary>
    <textarea aria-label="Revised introduction" rows={4} maxLength={3000} value={pitch} onChange={e=>write(e.target.value)}/>
    <button type="button" disabled={!pitch.trim()||pitch.trim()===r.pitch} onClick={()=>void send("submit",{...args,character:r.character,name:r.name,pitch})}>Resubmit</button>
   </details>}
   <button type="button" onClick={()=>{if(confirm("Withdraw this submission and any previous approval?"))void send("withdraw",args)}}>Withdraw</button>
  </>}
 </article>
}

export default function WorldSharing({world,characters,inbox=false}:{inbox?:boolean;world?:World;characters:Character[]}){
 const [visible,toggle]=useState(inbox)
 const [room,view]=useState<Room>()
 const [index,load]=useState<Index>()
 const [busy,wait]=useState(inbox)
 const [ready,enable]=useState(false)
 const [message,report]=useState("")
 const [code,enter]=useState("")
 const [interactive,allow]=useState(false)
 const [selected,choose]=useState<Part[]>(["Overview"])
 const [character,pick]=useState("")
 const [pitch,write]=useState("")
 const [filter,show]=useState("")
 const preview=world?makePreview(world,selected):undefined
 const person=characters.find(c=>c.id===character)
 const send:Send=async(action,args)=>{
  if(busy)return false
  wait(true);report("")
  try{
   const {data,error}=await supabase.rpc("alter_world_access",{action_name:action,args})
   if(error){
    report(error.code==="PGRST202"?"Run Alter-6.28.0.sql in Supabase to enable invitations.":error.code==="P0001"?error.message:"Could not connect to world sharing. Check your connection and database setup.")
    return false
   }
   if(action==="mine"){load(data);view(undefined)}
   else if(data?.code){
    if(!validPreview(data.preview)||!Array.isArray(data.requests))throw Error()
    view(data);load(undefined)
    if(action==="toggle"||action==="owner"||action==="save"||action==="open")allow(data.interactive)
    if(room?.code!==data.code){pick("");write("");show("")}
    if(action==="save")report("Snapshot shared. Later edits stay private until you update it.")
    if(action==="submit"){pick("");write("");report("Introduction submitted.")}
   }else{
    view(undefined);allow(false)
    if(action==="stop")report("Sharing stopped. The old code is no longer valid.")
   }
   enable(true)
   return true
  }catch{report("Could not read the invitation. Try refreshing.");return false}
  finally{wait(false)}
 }
 useEffect(()=>{
  if(!inbox)return
  let active=true
  void supabase.rpc("alter_world_access",{action_name:"mine",args:{}}).then(({data,error})=>{
   if(!active)return
   wait(false);enable(true)
   if(error)report("Could not load submissions. Refresh to try again.")
   else load(data)
  })
  return ()=>{active=false}
 },[inbox])
 function start(){
  if(!visible&&!ready)void send(world?"owner":"mine",world?{world:world.id}:{})
  toggle(!visible)
 }
 function open(value:string){
  if(!/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value.trim()))return report("Enter the full invite code.")
  void send("open",{code:value.trim()})
 }
 const shown=room?.requests.filter(r=>!filter||r.state===filter)||[]
 return <section className="world-invites">
  {!inbox&&<button type="button" aria-expanded={visible} onClick={start}>{world?"Share world":"World invites & my submissions"} {visible?"▴":"▾"}</button>}
  {visible&&<fieldset disabled={busy}>
   <legend>{world?"Owner tools":"Shared worlds"}</legend>
   {busy&&<p role="status">Updating…</p>}
   {message&&<p role="status">{message}</p>}
   {!ready&&!busy&&world&&<button type="button" onClick={()=>void send(world?"owner":"mine",world?{world:world.id}:{})}>Retry</button>}
   {world&&preview&&ready&&<>
    <h3>{room?"Update shared snapshot":"Choose what to share"}</h3>
    <p>Anyone signed into Alter with the code can read this text. Check for spoilers or personal details. Images, character links and relationship records stay private.</p>
    <div className="world-cast">{parts.map(part=><label key={part}><input type="checkbox" checked={selected.includes(part)} onChange={e=>choose(e.target.checked?[...selected,part]:selected.filter(v=>v!==part))}/>{part}</label>)}</div>
    <details open={!room}><summary>Review proposed snapshot</summary><Reader preview={preview}/></details>
    <label><input type="checkbox" checked={interactive} onChange={e=>allow(e.target.checked)}/> Interactive world · accept character submissions</label>
    {room&&<small> Updating replaces all shared text. Select every section you want to keep.</small>}
    <div className="world-actions"><button type="button" className="alter-primary" onClick={()=>{
     if(confirm(room?"Replace the shared text with the proposed snapshot and update submission settings?":"Create an invite for this snapshot?"))void send("save",{world:world.id,preview,interactive})
    }}>{room?"Update shared snapshot":"Create invite"}</button></div>
    {room&&interactive!==room.interactive&&<small>Submission settings change when you update the snapshot.</small>}
   </>}
   {!world&&!room&&<>
    {inbox&&index&&<><h3>Received · Choose a world to review</h3>
     {!index.rooms.length&&<p>No shared worlds yet. Enable submissions when sharing a world in Studio.</p>}
     {index.rooms.map(v=><button type="button" className="invite-item" key={v.code} onClick={()=>open(v.code)}>{v.name} · Review submissions →</button>)}</>}
    <label>Invite code<input value={code} onChange={e=>enter(e.target.value)} placeholder="Paste a world invite code"/></label>
    <div className="world-actions"><button type="button" onClick={()=>open(code)}>Open invite</button>
    <button type="button" onClick={()=>void send("mine",{})}>Refresh list</button></div>
    {index&&<><h3>My submissions</h3>
     {!index.sent.length&&<p>No submissions yet.</p>}
     {index.sent.map((v,i)=><button className="invite-item" type="button" key={i} onClick={()=>open(v.code)}>{v.name} · {v.character} · {states[v.state]}</button>)}
     {!inbox&&!!index.rooms.length&&<h3>Worlds I share</h3>}
     {!inbox&&index.rooms.map(v=><button className="invite-item" type="button" key={v.code} onClick={()=>open(v.code)}>{v.name} · {v.interactive?"Interactive":"Read only"}</button>)}
    </>}
   </>}
   {room&&<>
    <div className="world-actions">
     {!world&&<button type="button" onClick={()=>void send("mine",{})}>← All submissions</button>}
     <button type="button" onClick={()=>open(room.code)}>Refresh board</button>
    </div>
    <h3>{inbox&&room.preview.name+" · "}{room.interactive?"Interactive world":"Read-only world"}</h3>
    {room.owner&&!inbox&&<>
     <label>Invite code<input readOnly value={room.code} onFocus={e=>e.target.select()}/></label>
     <div className="world-actions">
      <button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(room.code);report("Invite code copied.")}catch{report("Select and copy the code above.")}}}>Copy code</button>
      <button type="button" onClick={()=>void send("toggle",{code:room.code})}>{room.interactive?"Pause submissions & posting":"Enable submissions & posting"}</button>
      <button type="button" onClick={()=>{if(confirm("Revoke this invite and permanently remove its channels, messages, submissions, feedback and approvals? The private world will stay intact."))void send("stop",{code:room.code})}}>Stop sharing</button>
     </div>
    </>}
    {world&&<p>Manage channels in Messages → Conversations. Review character submissions in Messages → Review submissions.</p>}
    {room.interactive&&!room.owner&&!room.requests.some(r=>r.accepted)&&<WorldChannels characters={characters} key={room.code} room={room}/>}
    {(!inbox||!room.owner)&&<details open={!room.owner}><summary>Currently shared text</summary><Reader preview={room.preview}/></details>}
    {!room.owner&&room.interactive&&<>
     <h3>Submit a character</h3>
     <p>The world owner receives only the character name and your introduction. Your profile and artwork stay private.</p>
     <select aria-label="Character to submit" value={character} onChange={e=>pick(e.target.value)}><option value="">Choose a saved character</option>
      {characters.filter(c=>!room.requests.some(r=>r.character===c.id)).map(c=><option key={c.id} value={c.id}>{c.name}</option>)}</select>
     <label>Introduction<textarea rows={4} maxLength={3000} value={pitch} onChange={e=>write(e.target.value)}/></label>
     <button type="button" disabled={!person||!pitch.trim()} onClick={()=>person&&void send("submit",{code:room.code,character:person.id,name:person.name,pitch})}>Submit for review</button>
    </>}
    {!world&&(room.interactive||!!room.requests.length)&&<>
     <h3>{room.owner?"Review board":"Your submissions"} · {room.requests.length}</h3>
     <select aria-label="Filter submissions" value={filter} onChange={e=>show(e.target.value)}><option value="">All statuses</option>{Object.entries(states).map(([v,label])=><option key={v} value={v}>{label} ({room.requests.filter(r=>r.state===v).length})</option>)}</select>
     {!shown.length&&<p>No submissions in this view.</p>}
     {shown.map(r=><RequestCard key={r.id+":"+r.revision} r={r} room={room} send={send}/>)}
    </>}
   </>}
  </fieldset>}
 </section>
}
