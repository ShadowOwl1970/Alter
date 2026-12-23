import {useEffect,useRef,useState} from "react"
import {supabase} from "../lib/supabase"
import type {Card} from "./social"

type Choice={id:string;kind:string;title:string}
export default function CharacterRequest({post,close}:{post:Card;close:()=>void}){
 const modal=useRef<HTMLDialogElement>(null)
 const [choices,set]=useState<Choice[]>([])
 const [note,write]=useState("")
 const [own,pick]=useState("")
 const [busy,wait]=useState(false)
 const [sent,done]=useState(false)
 const [error,fail]=useState("")
 useEffect(()=>{
  let live=true
  modal.current?.showModal()
  void supabase.rpc("alter_rp_api",{task:"choices",options:{}}).then(({data})=>{
   if(live&&Array.isArray(data))set(data.filter(c=>c.kind==="character"))
  })
  return ()=>{live=false}
 },[])
 async function submit(){
  if(sent||busy||!note.trim())return
  wait(true);fail("")
  try{
   const {data,error}=await supabase.rpc("alter_rp_api",{task:"character_request",options:{
    id:post.id,revision:post.revision,note:note.trim(),post:own||null
   }})
   if(error||data!==true){
    fail(error?.code==="P0001"?error.message:"Couldn’t confirm delivery. Check Sent before trying again.")
   }else done(true)
  }catch{fail("Couldn’t confirm delivery. Check Sent before trying again.")}
  finally{wait(false)}
 }
 return <dialog className="wall-compose" aria-label="Request a roleplay" ref={modal} onCancel={e=>{if(busy)e.preventDefault()}} onClose={close}>
  <h2>Roleplay with {post.title}</h2>
  {sent?<p role="status">Request sent to {post.byline}. Track it in Messages → Roleplay inquiries → Sent.</p>:<>
   <p>Pitch your idea to {post.byline}. A private chat opens if they accept.</p>
   <label>Your message<textarea style={{width:"100%"}} rows={5} maxLength={1000} disabled={busy} value={note} placeholder="What scene would you like to write together?" onChange={e=>write(e.target.value)}/></label>
   {!!choices.length&&<label>Your published character (optional)<select disabled={busy} value={own} onChange={e=>pick(e.target.value)}>
    <option value="">No character attached</option>
    {choices.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}
   </select></label>}
   {error&&<p role="alert">{error}</p>}
  </>}
  <div className="sc-tools">
   <button disabled={busy} onClick={()=>modal.current?.close()}>{sent?"Done":"Cancel"}</button>
   {!sent&&<button className="sc-main" disabled={busy||!note.trim()} onClick={submit}>{busy?"Sending…":"Send roleplay request"}</button>}
  </div>
 </dialog>
}
