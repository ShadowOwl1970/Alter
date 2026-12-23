import {useContext,useEffect} from "react"
import {PenName} from "./penName"
import {penValue} from "./creatorModel"
import {ProfileManager,ProfileFace} from "./CreatorProfiles"
import {Safety} from "./DiscoveryControls"
import {useState} from "react"
import {social,problem} from "./showcaseApi"
import {commentInput,type Card,type Creator,type Full,type Stats,type Thread} from "./social"
import "./social.css"

export function Reactions({post,update,compact=false}:{compact?:boolean;post:Card;update:(s:Stats)=>void}){
 const [busy,wait]=useState(false)
 const [error,report]=useState("")
 async function toggle(task:"like"|"bookmark"){
  wait(true);report("")
  try{update(await social<Stats>(task,{id:post.id,enabled:task==="like"?!post.liked:!post.bookmarked}))}
  catch(e){report(problem(e))}finally{wait(false)}
 }
 return <div className="so-actions">
  <button type="button" disabled={busy} aria-label={"Like "+post.title+" · "+post.likes} aria-pressed={post.liked} onClick={()=>toggle("like")}>{post.liked?"♥":"♡"} {post.likes}</button>
  <button type="button" disabled={busy} aria-label={compact?(post.bookmarked?"Remove bookmark":"Bookmark"):undefined} title="Private to your account" aria-pressed={post.bookmarked} onClick={()=>toggle("bookmark")}>{compact?<svg width="16" height="18" viewBox="0 0 18 22" fill={post.bookmarked?"currentColor":"none"} stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M3 2h12v17l-6-4-6 4z"/></svg>:post.bookmarked?"Bookmarked":"Bookmark"}</button>
  {error&&<small role="alert">{error}</small>}
 </div>
}

export function CreatorHeader({profile,update,back,open,visit,drawer}:{drawer?:boolean;open:(id:string)=>void;visit:(id:string)=>void;profile:Creator;update:(c:Creator)=>void;back:()=>void}){
 const [error,report]=useState("")
 const [busy,wait]=useState(false)
 async function follow(){
  wait(true);report("")
  try{update(await social<Creator>("follow",{creator:profile.id,enabled:!profile.following}))}
  catch(e){report(problem(e))}finally{wait(false)}
 }
 return <div className="so-profile">
  {!drawer&&<button onClick={back}>← Back to Showcase</button>}
  <ProfileFace profile={profile} open={open}>
  <div className="cp-counts"><span><b>{profile.posts}</b> Posts</span><span><b>{profile.followers}</b> Followers</span></div>
  <div className="sc-tools cp-actions">
   {!drawer&&profile.mine&&<ProfileManager editId={profile.id} visit={visit}/>}
   {!profile.mine&&<Safety kind="creator" id={profile.id} creator={profile.id} refresh={back}/>}
   {!profile.mine&&<button disabled={busy} className={profile.following?"":"sc-main"} onClick={follow}>{profile.following?"Unfollow":"Follow"}</button>}
  </div>
  </ProfileFace>
  {error&&<p role="alert">{error}</p>}
 </div>
}

export function Discussion({post,visit,refresh,inline,onCount}:{inline?:boolean;onCount?:(n:number)=>void;refresh:()=>void;post:Full;visit:(id:string)=>void}){
 const [initializing,loading]=useState(!!inline)
 const [thread,show]=useState<Thread>(post)
 const [offset,page]=useState(0)
 const [busy,wait]=useState(false)
 const [error,report]=useState("")
 const pen=penValue(null,useContext(PenName))
 const [body,write]=useState("")
 useEffect(()=>{
  if(!inline)return
  let live=true
  social<Thread>("comments",{id:post.id,offset:0}).then(result=>{if(live)show(result)}).catch(e=>{if(live)report(problem(e))}).finally(()=>{if(live)loading(false)})
  return ()=>{live=false}
 },[inline,post.id])
 const input=commentInput(pen,body)
 const [updates,signal]=useState(false)
 useEffect(()=>{
  if(busy||offset)return
  let live=true,loading=false
  async function check(){
   if(loading||document.hidden)return
   loading=true
   try{
    const result=await social<Thread>("comments",{id:post.id,offset:0})
    if(live)signal(result.comments!==thread.comments||result.messages.some((item,i)=>item.id!==thread.messages[i]?.id))
   }catch{ /* Keep the current thread available during interruptions. */ }
   finally{loading=false}
  }
  const timer=setInterval(check,15000)
  window.addEventListener("focus",check)
  return ()=>{live=false;clearInterval(timer);window.removeEventListener("focus",check)}
 },[busy,offset,post.id,thread])
 async function request(task:string,start:number,comment?:string){
  if(initializing||task==="comment"&&!input)return
  if(task==="delete_comment"&&!window.confirm("Delete this comment permanently?"))return
  wait(true);report("")
  try{
   const result=await social<Thread>(task,{id:post.id,offset:start,comment,...(task==="comment"?{body:input?.body}:{})})
   show(result);onCount?.(result.comments);signal(false);page(start)
   if(task==="comment")write("")
  }catch(e){report(problem(e))}finally{wait(false)}
 }
 return <section className="so-thread" id="showcase-comments" aria-label="Comments">
  <div className="sc-tools"><h2>Comments · {thread.comments}</h2><button disabled={busy||initializing} onClick={()=>request("comments",0)} className={updates?"sc-main":""}>{updates?"Show updated comments":"Refresh comments"}</button></div>
  <form onSubmit={e=>{e.preventDefault();void request("comment",0)}}>
   <p>Commenting as <strong>{pen||"…"}</strong></p>
   <label>Comment<textarea disabled={busy} rows={3} required maxLength={1000} placeholder="Leave a comment for the creator…" value={body} onChange={e=>write(e.target.value)}/></label>
   <p>Change your pen name in Settings → Creative preferences.</p>
   <div className="sc-tools"><button className="sc-main" disabled={initializing||busy||!input}>Post comment</button><span>{body.length} / 1000</span></div>
  </form>
  {error&&<p role="alert">{error}</p>}
  {!thread.comments&&<p>No comments yet.</p>}
  {thread.messages.slice(0,20).map(m=><article key={m.id}>
   <div className="sc-tools"><button className="so-link" onClick={()=>visit(m.creator)}>{m.pen} · {m.username?"@"+m.username:"#"+m.creator.slice(0,8)}</button>
    {m.isAuthor&&<strong>Post author</strong>}<time dateTime={m.created}>{new Date(m.created).toLocaleString()}</time></div>
   <p>{m.body}</p>
   {!m.mine&&<Safety kind="comment" id={m.id} creator={m.creator} refresh={refresh}/>}
   {m.canDelete&&<button className="sc-remove" disabled={busy} onClick={()=>request("delete_comment",thread.messages.length===1?Math.max(0,offset-20):offset,m.id)}>Delete comment</button>}
  </article>)}
  <div className="sc-tools">
   {offset>0&&<button disabled={busy} onClick={()=>request("comments",offset-20)}>Newer comments</button>}
   {thread.messages.length>20&&<button disabled={busy} onClick={()=>request("comments",offset+20)}>Older comments</button>}
  </div>
 </section>
}
