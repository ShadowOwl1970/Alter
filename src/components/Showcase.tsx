import {NightSky} from "./AuthPanel"
import CharacterRequest from "./CharacterRequest"
import {WallBar,WallCard} from "./ShowcaseWall"
import {worldBlocks} from "./worldPublishing"
import {sharedSheetFields} from "./publicProfile"
import {Composer,FeedMedia,LeadCover} from "./CreativeFeed"
import {appendPosts,timeAgo} from "./liveFeed"
import {useContext} from "react"
import {PenName} from "./penName"
import {penValue} from "./creatorModel"
import {Discovery,Genre,Safety} from "./DiscoveryControls"
import {parseTags,explain} from "./discovery"
import {CreatorHeader,Discussion,Reactions} from "./SocialControls"
import {initial,selectFeed,type Feed,type Creator,type Full,type Card,type Stats} from "./social"
import {social} from "./showcaseApi"
import {canvasPlan,layerChoices,publishCanvas,type CanvasSource} from "./showcaseCanvas"
import {compress} from "./compressArtwork"
import {profilePresentation} from "./publicProfile"
import {type Presentation} from "./showcaseLayout"
import Article from "./ShowcaseArticle"
import ShowcaseArtPicker from "./ShowcaseArtPicker"
import {publishedArt,type SourceArt,type SharedArt} from "./showcaseArt"
import {useEffect,useRef,useState} from "react"
import {showcase,problem,unpublish} from "./showcaseApi"
import {initialSelection,snapshot,type Kind,type Post,type Snapshot} from "./showcaseModel"
import type {Excerpt} from "./worldShareModel"
import "./showcase.css"

function Cover({title,src}:{title:string;src?:string}){
 return <span className="sc-cover" aria-hidden="true">{src?<img loading="lazy" src={src} alt=""/>:Array.from(title.trim())[0]?.toUpperCase()}</span>
}

export function Publish({kind,source,title,choices:available,canvas,theme,mode,artwork=[]}:{mode?:string;canvas?:CanvasSource;theme?:Presentation;artwork?:SourceArt[];kind:Kind;source:string;title:string;choices:Excerpt[]}){
 const dialog=useRef<HTMLDialogElement>(null)
 const [genre,chooseGenre]=useState("")
 const [tagText,typeTags]=useState("")
 const [allowCopy,permit]=useState(false)
 const [images,selectImages]=useState<SharedArt[]>([])
 const [preparing,prepare]=useState(false)
 const [post,setPost]=useState<Post>()
 const byline=penValue(null,useContext(PenName))
 const [intro,write]=useState("")
 const [choices,setChoices]=useState<Excerpt[]>([])
 const [selected,choose]=useState<number[]>([])
 const [ready,enable]=useState(false)
 const [busy,wait]=useState(false)
 const [review,preview]=useState<Snapshot>()
 const [message,report]=useState("")
 const [plan,setPlan]=useState<ReturnType<typeof canvasPlan>>()
 async function buildPreview(){
  prepare(true);report("")
  try{
   if(mode==="dnd"&&!selected.length)throw Error("Select sheet details before publishing.")
   const art=publishedArt(images)
   const metadata={genre:genre.trim(),tags:parseTags(tagText)}
   if(plan){
    const canvas=await publishCanvas(plan,selected,compress)
    if(!canvas.pages.some(p=>p.layers.length))throw Error("Show at least one Canvas layer.")
    preview({...next,...metadata,entries:[],canvas,art})
   }else {
    const presentation=profilePresentation(theme,choices,selected,mode)
    if(kind==="world")presentation.blocks=await worldBlocks(source,choices.filter((_,i)=>selected.includes(i)))
    preview({...next,...metadata,presentation,art})
   }
   dialog.current?.scrollTo(0,0)
  }catch(e){report(problem(e))}finally{prepare(false)}
 }
 const missingStats=mode==="dnd"&&post?sharedSheetFields(choices,post).filter(i=>!selected.includes(i)):[]
 const next=snapshot(kind,title,byline,intro,choices,selected)
 async function open(){
  dialog.current?.showModal()
  wait(true);enable(false);report("");preview(undefined)
  try{
   const current=await showcase<Post>("mine",{source,kind})
   chooseGenre(current.genre||"");typeTags((current.tags||[]).join(", "))
   permit(current.allowCopy===true)
   selectImages(current.art||[])
   setPost(current.id?current:undefined)
   write(current.intro||"")
   const pages=canvas?canvasPlan(canvas):undefined
   setPlan(pages)
   const options=pages?layerChoices(pages):available
   setChoices(options)
   if(pages&&current.canvas){
    const old=layerChoices(current.canvas.pages)
    choose(options.flatMap((item,i)=>old.some(o=>o.heading===item.heading&&o.text===item.text)&&old.filter(o=>o.heading===item.heading).length===options.filter(o=>o.heading===item.heading).length?[i]:[]))
   }else if(pages&&current.id){
    choose(options.flatMap((item,i)=>current.entries.some(e=>item.heading.endsWith(" · "+e.heading)&&item.text===e.text)?[i]:[]))
   }else if(mode==="dnd"&&current.id&&current.presentation?.layout==="dnd"){
    const keys=new Set(current.entries.map((_,i)=>current.presentation?.blocks?.[i]?.field).filter(Boolean))
    const unchanged=initialSelection(kind,options,current)
    choose(available.flatMap((detail,i)=>{
     const key=(detail as {fieldKey?:string}).fieldKey
     return (key&&keys.size?keys.has(key):unchanged.includes(i))?[i]:[]
    }))
   }else choose(initialSelection(kind,options,current))
   enable(true)
  }catch(e){report(problem(e))}finally{wait(false)}
 }
 async function send(){
  if(!review)return
  wait(true);report("")
  try{
   const saved=await showcase<Post>(review.canvas?"publish_canvas":"publish_layout",{...review,allowCopy,source,id:post?.id,revision:post?.revision})
   setPost(saved);preview(undefined);report("Published. Open Showcase → My posts to find it.")
  }catch(e){report(problem(e))}finally{wait(false)}
 }
 async function remove(){
  if(!post)return
  wait(true)
  try{if(await unpublish(post)){setPost(undefined);permit(false);selectImages([]);choose([]);report("Removed from Showcase.")}}
  catch(e){report(problem(e))}finally{wait(false)}
 }
 return <>
  <button className="profile-primary sc-main" type="button" onClick={open} disabled={busy||preparing}>Share to Showcase</button>
  <dialog className="sc sc-modal reveal-publish" onCancel={e=>{if(preparing||busy)e.preventDefault()}} ref={dialog} aria-label="Publish to Showcase">
   <div className="sc-tools"><h2>{review?"Review post":"Share "+kind}</h2><button type="button" disabled={preparing||busy} onClick={()=>dialog.current?.close()}>Close</button></div>
   {busy&&<p role="status">Connecting…</p>}
   {message&&<p role="status">{message}</p>}
   {ready&&!busy&&(review?<><p>Anyone signed in to Alter can read the following post.</p>
    <div className="sc-tools sc-publish-actions"><button type="button" onClick={()=>preview(undefined)}>Back to editing</button>
    <button className="sc-main" type="button" onClick={send}>{post?"Replace published post":"Publish to Showcase"}</button></div>
    {review.art?.[0]&&<figure className="sc-preview"><figcaption>Gallery cover preview</figcaption><Cover title={review.title} src={review.art[0].thumb}/></figure>}
    {allowCopy&&<p>Template copying enabled · Saved examples include artwork.</p>}
    <Article post={review}/>
</>:
    <><h3>{title}</h3>
    <p>Your title, pen name, introduction, chosen images and {kind==="character"?"visible details":"checked text"} will be visible to signed-in writers. The post stays online until you remove it, even if you delete the Studio original.</p>
    {kind==="world"&&<p>Saving this world updates its name and shared entries in Showcase and linked inquiries. Select new entries here to share them.</p>}
    {kind==="character"&&<p>Saving edits in Studio updates the character name and shared details here and in linked roleplay inquiries. Review new fields and gallery images here before sharing them.</p>}
    {post&&<details><summary>Currently published</summary><Article post={post}/></details>}
    <label className="sc-option"><input type="checkbox" checked={allowCopy} onChange={e=>permit(e.target.checked)}/>
      <span><strong>Allow template copying</strong><span>Writers can keep a private copy of this published example, including its artwork and your pen name. Turning this off or unpublishing stops future saves. Existing copies stay in their libraries.</span></span>
    </label>
    <label>Pen name<input value={byline} maxLength={80} readOnly/></label>
    <small>Your public name comes from your creative preferences.</small>
    <label>Introduction (optional)<textarea rows={2} maxLength={1500} value={intro} onChange={e=>write(e.target.value)}/></label>
    <div className="sc-tools sc-publish-actions"><button type="button" className="sc-main" disabled={preparing||!next.title||next.title.length>150||!next.byline} onClick={buildPreview}>{preparing?"Preparing…":"Preview post"}</button>
    {post&&<button className="sc-remove" type="button" disabled={preparing} onClick={remove}>Unpublish</button>}</div>
    {plan&&<p><strong>Full Canvas · {plan.length} pages</strong> — All included layers, artwork and page names will be public. Review each page before publishing. The gallery below is optional.</p>}
    {plan&&post&&!post.canvas&&<p>This older post used text only for its layout. Choose Show full Canvas to include your full Canvas, then hide anything private.</p>}
    <details className="sc-visibility">
     <summary>Genre &amp; tags · {genre.trim()||"Optional"}</summary>
     <Genre value={genre} change={chooseGenre}/>
     <label>Public tags<input value={tagText} placeholder="slow burn, magic, found family" maxLength={350} onChange={e=>typeTags(e.target.value)}/></label>
     <small>Up to 8 comma-separated tags. Only add details you want others to find.</small>
    </details>
    <ShowcaseArtPicker items={images} change={selectImages} options={artwork} loading={preparing} working={prepare}/>
    {mode==="dnd"&&<div className="sc-tools">
     {!selected.length&&<p role="alert">No sheet details selected. Choose Show full sheet or select individual details before publishing.</p>}
     {!!missingStats.length&&<button type="button" onClick={()=>choose([...selected,...missingStats])}>Include previously shared stats ({missingStats.length})</button>}
     {selected.length<choices.length&&<button type="button" onClick={()=>choose(choices.map((_,i)=>i))}>Show full sheet</button>}
     <small>{selected.length} of {choices.length} visible · Player name stays private</small>
    </div>}
    {post&&<p>Review changed fields before sharing them again. Updating replaces the whole post.</p>}
    {!!choices.length&&<details className="sc-visibility" open={kind==="world"?true:undefined}>
    <summary>{kind==="world"?"World details":plan?"Canvas layers":"Character details"} · {selected.length} of {choices.length} visible</summary>
    {kind==="character"?<>

      <p>{post?"Previously shared details are visible if unchanged.":"All listed details are visible by default."} Check Hide to leave a detail out of this post.</p>
      <div className="sc-tools"><button type="button" onClick={()=>choose(choices.map((_,i)=>i))}>{plan?"Show full Canvas":"Show all"}</button>
      <button type="button" onClick={()=>choose([])}>Hide all</button></div>
    </>:null}
    {choices.map((entry,i)=><label key={i} className="sc-option">
      <span className="sc-toggle"><input type="checkbox" checked={kind==="character"?!selected.includes(i):selected.includes(i)} onChange={()=>choose(prev=>prev.includes(i)?prev.filter(v=>v!==i):[...prev,i])}/>{kind==="character"&&"Hide"}</span>
      <span><strong>{entry.heading}</strong><span>{entry.text.slice(0,140)}{entry.text.length>140?"…":""}</span></span>
    </label>)}
    </details>}
    {(!next.title||next.title.length>150)&&<p>Use a Studio name between 1 and 150 characters.</p>}
</>)}
  </dialog>
 </>
}


function SaveTemplate({post}:{post:Post}){
 const [busy,wait]=useState(false)
 const [saved,done]=useState(false)
 const [error,report]=useState("")
 async function save(){
  wait(true);report("")
  try{await showcase("save_template",{id:post.id,revision:post.revision});done(true)}
  catch(e){report(problem(e))}finally{wait(false)}
 }
 return <><button type="button" className="sc-main" onClick={save} disabled={busy||saved}>{busy?"Saving…":saved?"Template saved":"Save template"}</button>
 {saved&&<span role="status">Studio → Templates → {post.kind==="character"?"Character":"World"} Templates</span>}
 {error&&<span role="alert">{error}</span>}</>
}
import {supabase as wallClient} from "../lib/supabase"
function CreatorChat({post,close,openChat,findMatch}:{post:Card;close:()=>void;openChat:(id:string)=>void;findMatch:()=>void}){
 const modal=useRef<HTMLDialogElement>(null)
 const [state,set]=useState("loading")
 useEffect(()=>{
  let live=true
  modal.current?.showModal()
  async function lookup(){
   const {data,error}=await wallClient.rpc("alter_chat_api",{task:"list",options:{}})
   if(error||!Array.isArray(data))throw Error()
   const {profile}=await social<Feed>("browse",{...initial,creator:post.creator})
   if(!profile?.username||profile.mine||profile.id!==post.creator)throw Error()
   const room=data.find(r=>r.format==="1x1"&&r.members.length===2&&r.members.some((m:{mine:boolean;username:string})=>!m.mine&&m.username===profile.username))
   if(live&&modal.current?.open){
    if(room)openChat(room.id)
    else set("missing")
   }
  }
  lookup().catch(()=>{if(live)set("error")})
  return ()=>{live=false}
 },[post.creator])
 return <dialog className="sc-modal" ref={modal} onClose={close} aria-label="Message creator">
  <h2>Message {post.byline}</h2>
  <p role="status">{state==="loading"?"Checking your conversations…":state==="missing"?"You don’t have a private chat with this creator yet. A 1x1 conversation opens when a roleplay inquiry is accepted.":"Couldn’t verify this creator’s chat. Please try again."}</p>
  {state==="missing"&&<button className="sc-main" onClick={findMatch}>Go to Match</button>}
  <button onClick={()=>modal.current?.close()}>Close</button>
 </dialog>
}
export default function Showcase({initialCreator,initialPost,embedded=false,drawer=false,openChat,findMatch}:{openChat?:(id:string)=>void;findMatch?:()=>void;drawer?:boolean;initialPost?:string;initialCreator?:string;embedded?:boolean}={}){
 const [choice,chooseAction]=useState<{type:"report"|"message";post:Card}>()
 const composer=useRef<HTMLDialogElement>(null)
 const wall=!embedded&&!drawer
 const feedRoot=useRef<HTMLElement>(null)
 function showTop(){
  if(drawer)feedRoot.current?.closest("aside")?.scrollTo(0,0)
  else if(embedded)requestAnimationFrame(()=>feedRoot.current?.scrollIntoView({block:"start"}))
  else window.scrollTo(0,0)
 }
 const [gallery,showGallery]=useState(drawer||(!initialCreator&&!initialPost))
 const [stream,setStream]=useState(false)
 const filterPanel=useRef<HTMLDetailsElement>(null)
 const [filterRequest,requestFilters]=useState(0)
 useEffect(()=>{
  if(embedded||drawer)return
  function revealFilters(){
   if(filterPanel.current?.open){filterPanel.current.open=false;return}
   if(active)back()
   requestFilters(x=>x+1)
  }
  window.addEventListener("alter-show-filters",revealFilters)
  return ()=>window.removeEventListener("alter-show-filters",revealFilters)
 })
 useEffect(()=>{
  if(filterRequest&&filterPanel.current){
   filterPanel.current.open=true
   filterPanel.current.scrollIntoView({block:"center"})
   filterPanel.current.querySelector("input")?.focus({preventScroll:true})
  }
 },[filterRequest])
 const [comments,discuss]=useState("")
 const [editing,edit]=useState(false)

 const [filters,set]=useState({...initial,sort:wall&&!initialCreator?"personal":"recent",creator:initialCreator??null})

 const [list,fill]=useState<Card[]>([])
 const [profile,identify]=useState<Creator|null>(null)
 const [previous,remember]=useState(initial)
 const requestId=useRef(0)
 const [active,view]=useState<Full>()
 const [error,report]=useState("")
 const [busy,wait]=useState(true)
 const [next,advance]=useState(0)
 const [loadingMore,more]=useState(false)
 const [pending,announce]=useState<Card[]>([])
 const [offline,pause]=useState(false)
 const scroll=useRef(0)
 const grid=useRef<HTMLDivElement>(null)
 const reveal=useRef(false)
 const first=useRef<Card[]>([])
 const revision=useRef(0)
 useEffect(()=>{
  if(!initialPost)return
  let live=true
  const request=++requestId.current
  social<Full>("read",{id:initialPost}).then(item=>{
   if(live&&request===requestId.current){view(item);window.scrollTo(0,0)}
  }).catch(e=>{if(live&&request===requestId.current)report(problem(e))})
  return ()=>{live=false}
 },[initialPost])
 useEffect(()=>{
  let live=true
  social<Feed>("browse",filters).then(data=>{
   if(!live)return
   if(!drawer&&filters.creator&&data.profile?.mine){
    window.dispatchEvent(new Event("alter-my-profile"))
    refresh({...initial,creator:null})
    return
   }
   first.current=data.cards.slice(0,12)
   if(reveal.current){
    reveal.current=false
    requestAnimationFrame(()=>grid.current?.scrollIntoView({block:"start"}))
   }
   fill(first.current);advance(data.cards.length>12?12:0);identify(data.profile)
  }).catch(e=>{if(live)report(problem(e))}).finally(()=>{if(live)wait(false)})
  return ()=>{live=false}
 },[filters])
 useEffect(()=>{
  if(active||busy||loadingMore||error)return
  let live=true,running=false
  async function poll(){
   if(document.hidden||running)return
   running=true
   const token=revision.current
   try{
    const data=await social<Feed>("browse",{...filters,offset:0})
    if(!live||token!==revision.current)return
    pause(false)
    const head=data.cards.slice(0,12)
    const changed=head.some((p,i)=>p.id!==first.current[i]?.id||p.revision!==first.current[i]?.revision)||head.length!==first.current.length
    announce(changed?head:[])
    if(!changed||!head.length){
     first.current=head
     fill(old=>head.length?[...head,...old.slice(12)]:[])
     if(!head.length)advance(0)
    }else{
     fill(old=>old.map(p=>head.find(h=>h.id===p.id&&h.revision===p.revision)??p))
    }
   }catch{if(live)pause(true)}
   finally{running=false}
  }
  const timer=setInterval(poll,20000)
  window.addEventListener("focus",poll)
  return ()=>{live=false;clearInterval(timer);window.removeEventListener("focus",poll)}
 },[filters,active,busy,loadingMore,error])
 async function loadMore(){
  const token=++requestId.current
  report("");more(true)
  try{
   const page=await social<Feed>("browse",{...filters,offset:next})
   if(token!==requestId.current)return
   fill(old=>appendPosts(old,page.cards.slice(0,12)))
   advance(page.cards.length>12?next+12:0)
  }catch(e){if(token===requestId.current)report(problem(e))}
  finally{if(token===requestId.current)more(false)}
 }
 function back(){
  edit(false);view(undefined)
  requestAnimationFrame(()=>drawer?feedRoot.current?.closest("aside")?.scrollTo(0,scroll.current):window.scrollTo(0,scroll.current))
 }
 function refresh(patch:Partial<typeof initial>={}){
  edit(false);discuss("");announce([]);advance(0);more(false);pause(false);requestId.current++
  report("");view(undefined);wait(true);fill([]);identify(null);set({...filters,offset:0,...patch})
 }
 function visit(creator:string){
  if(!filters.creator)remember(filters)
  refresh({...initial,creator})
  showTop()
 }
 function updateCard(id:string,s:Stats){
  revision.current++
  fill(cards=>cards.map(c=>c.id===id?{...c,...s}:c))
  if(filters.bookmarks&&!s.bookmarked)refresh({offset:list.length===1?Math.max(0,filters.offset-12):filters.offset})
 }
 async function read(id:string,comments=false){
  scroll.current=drawer?feedRoot.current?.closest("aside")?.scrollTop??0:window.scrollY;more(false)
  const token=++requestId.current
  report("");wait(true)
  try{
   const current=await social<Full>("read",{id})
   if(token===requestId.current){view(current);if(comments)requestAnimationFrame(()=>document.getElementById("showcase-comments")?.scrollIntoView({block:"start"}));else showTop()}
  }catch(e){if(token===requestId.current)report(problem(e))}
  finally{if(token===requestId.current)wait(false)}
 }
 async function remove(post:Post){
  try{if(await unpublish(post))refresh()}catch(e){report(problem(e))}
 }
 const explore=wall&&!filters.creator&&!active
 return <section ref={feedRoot} className={active||(!gallery&&(filters.creator||stream))?"sc creative-feed":gallery?"sc creative-feed showcase-gallery":"sc creative-feed live-bento"}>
  {wall&&<>
   <header className="wall-heading exhibit">
    <aside className="cast-sky" aria-hidden="true"><NightSky/></aside><div><small>✦ Community</small><h1>Showcase</h1><p>Explore characters, worlds and works in progress.</p></div>
    {explore&&<button onClick={()=>composer.current?.showModal()}>＋ Create Post</button>}
   </header>
   <dialog aria-label="Create Post" ref={composer} className="wall-compose">
    <Composer cancel={()=>composer.current?.close()} finish={()=>{composer.current?.close();refresh(initial)}}/>
   </dialog>
  </>}
  {error&&<p role="alert">{error}</p>}
  {active?<><div className="sc-tools"><button onClick={back}>{filters.creator?"← Back to creator":"← Back to Showcase"}</button>
   {active.allowCopy&&<SaveTemplate key={active.id} post={active}/>}
   {active.mine&&active.kind==="creative"&&!editing&&<button onClick={()=>edit(true)}>Edit post</button>}
   {active.mine&&<button className="sc-remove" onClick={()=>remove(active)}>{active.kind==="creative"?"Delete":"Unpublish"}</button>}</div>
   <div className="so-post exhibit-author">
    <button className="so-link" onClick={()=>visit(active.creator)}>View {active.byline}’s profile</button>
    <Reactions post={active} update={s=>{view(old=>old&&old.id===active.id?{...old,...s}:old);fill(old=>old.map(p=>p.id===active.id?{...p,...s}:p))}}/>
    <button onClick={()=>document.getElementById("showcase-comments")?.scrollIntoView()}>Comments</button>
   </div>
   {!active.mine&&<Safety kind="post" id={active.id} creator={active.creator} refresh={()=>refresh(initial)}/>}
   {editing?<Composer post={active} finish={()=>refresh(initial)} cancel={()=>edit(false)}/>:<Article post={active}/>}
   <Discussion refresh={()=>refresh(initial)} key={active.id} post={active} visit={visit}/>{active.mine&&active.kind!=="creative"&&<p>{active.kind==="character"?"Saved character edits update shared details automatically. Use Share to Showcase to change visibility or gallery images.":"Saving your world updates shared entries automatically. Use Share to Showcase to change visibility or gallery images."}</p>}</>:
   <>{profile&&<CreatorHeader drawer={drawer} open={read} visit={visit} key={profile.id} profile={profile} update={c=>identify(current=>current?.id===c.id?c:current)} back={()=>{refresh(previous)}}/>}
   {explore&&<WallBar filters={filters} apply={refresh} grid={gallery} stream={stream} toggle={(grid,live=false)=>{showGallery(grid);setStream(live)}}/>}
   {!embedded&&!explore&&<div className="showcase-view" role="group" aria-label="Showcase view">
    <button type="button" aria-pressed={!gallery} onClick={()=>showGallery(false)}>
     <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M1 1h14v6H1zM1 9h14v6H1z"/></svg>Live feed
    </button>
    <button type="button" aria-pressed={gallery} onClick={()=>showGallery(true)}>
     <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor"><path d="M1 1h6v6H1zM9 1h6v6H9zM1 9h6v6H1zM9 9h6v6H9z"/></svg>Grid
    </button>
   </div>}
   <details ref={filterPanel} className={explore?"feed-filter wall-filters":"feed-filter"}><summary>Search and filters{[filters.query,filters.genre,filters.tag,filters.templates&&"Templates",filters.mine&&"My posts",filters.following&&"Following",filters.bookmarks&&"Bookmarks",filters.sort!=="recent"&&filters.sort].filter(Boolean).map(v=>" · "+v)}</summary>
   <Discovery key={JSON.stringify([filters.creator,filters.query,filters.genre,filters.tag])} filters={filters} apply={refresh}/>

   <div className="sc-tools">
    <button aria-pressed={filters.templates} onClick={()=>refresh({templates:!filters.templates,kind:filters.kind==="creative"?"":filters.kind})}>Templates only</button>
    {!filters.creator&&<>
     <button aria-pressed={filters.mine} onClick={()=>refresh(selectFeed("mine",filters))}>My posts</button>
     <button aria-pressed={filters.bookmarks} onClick={()=>refresh(selectFeed("bookmarks",filters))}>Bookmarks</button>
     <button aria-pressed={filters.following} onClick={()=>refresh(selectFeed("following",filters))}>Following</button>
    </>}
   </div>
   {explore&&<button aria-pressed={filters.kind==="creative"} onClick={()=>refresh({kind:filters.kind==="creative"?"":"creative",templates:false})}>Creative posts only</button>}</details>
   {explore?(offline||error)&&<button onClick={()=>refresh()}>Retry updates</button>:<div className="sc-tools feed-categories">
    {["","creative","character","world"].map((kind,i)=><button key={kind} aria-pressed={filters.kind===kind} onClick={()=>refresh({kind,templates:kind==="creative"?false:filters.templates})}>{["All","Creative posts","Characters","Worlds"][i]}</button>)}
    <small role="status" className="feed-status">{offline||error?"Updates paused":busy?"Loading…":"Auto-updating"}</small>
    {(offline||error)&&<button onClick={()=>refresh()}>Retry</button>}
   </div>}
   {busy?<p role="status">Opening Showcase…</p>:<>
    {!error&&!list.length&&<p>{filters.bookmarks?"No bookmarks match these filters. Bookmark a post to keep it here privately.":filters.following?"No matching posts. Open a creator’s profile to follow their work.":"No matching posts yet."}</p>}
    <div className="feed-notice">{!!pending.length&&<button className="feed-alert sc-main" onClick={()=>{reveal.current=true;refresh()}}>↑ {pending.some(p=>!list.some(x=>x.id===p.id))?"Show new posts":"Show feed updates"}</button>}</div>
    {choice?.type==="report"&&<Safety kind="post" id={choice.post.id} creator={choice.post.creator} dismiss={()=>chooseAction(undefined)} refresh={()=>{chooseAction(undefined);refresh(initial)}}/>}
    {choice?.type==="message"&&choice.post.kind==="character"&&<CharacterRequest post={choice.post} close={()=>chooseAction(undefined)}/>}
    {choice?.type==="message"&&choice.post.kind!=="character"&&openChat&&findMatch&&<CreatorChat post={choice.post} openChat={openChat} findMatch={findMatch} close={()=>chooseAction(undefined)}/>}
    <div ref={grid} className={stream&&explore&&!gallery?"feed-grid exhibit-stream":gallery?(explore?"wall-grid":"showcase-tiles"):"feed-grid"}>{list.map((p,i)=>gallery&&explore?
     <WallCard action={type=>chooseAction({type,post:p})} key={p.id+":"+p.revision} post={p} read={read} visit={visit} update={s=>updateCard(p.id,s)}/>
     :gallery?
     <button type="button" className="showcase-tile" key={p.id} onClick={()=>read(p.id)}>
      <span className="tile-preview">{p.thumbnail?
       <img loading="lazy" decoding="async" src={p.thumbnail} alt=""/>:
       <span>{p.intro?.trim().slice(0,180)||p.title}</span>}
      </span>
      <strong>{p.title}</strong>
      <small>{p.kind==="creative"?"Post":p.kind==="world"?"World":"Character"} · {p.byline}</small>
     </button>
     :filters.creator||stream?<article className="creative-post" key={p.id}>
     <header>
      <button className="feed-author" onClick={()=>visit(p.creator)}>
       {p.avatar?<img alt="" src={p.avatar}/>:<b>{Array.from(p.byline)[0]}</b>}
       <span><strong>{p.byline}</strong>{p.username&&<small> @{p.username}</small>}</span>
      </button>
      <small>{p.kind==="world"?"World":p.kind==="character"?"Character":"Creative post"} · <time dateTime={p.updated} title={new Date(p.updated).toLocaleString()}>{timeAgo(p.updated)}</time></small>
     </header>
     {!(p.kind==="creative"&&p.title==="Creative update")&&<h2><button className="feed-title" onClick={()=>read(p.id)}>{p.title}</button></h2>}
     {p.intro&&<p className="feed-writing">{p.intro.length>650?p.intro.slice(0,650)+"…":p.intro}{p.intro.length>650&&<button className="so-link" onClick={()=>read(p.id)}>Read more</button>}</p>}
     {p.allowCopy&&<span className="sc-available">Template available</span>}
     {(p.genre||!!p.tags?.length)&&<div className="sc-meta">
      {p.genre&&<button onClick={()=>refresh({genre:p.genre})}>{p.genre}</button>}
      {p.tags?.map(t=><button key={t} onClick={()=>refresh({tag:t})}>#{t}</button>)}
     </div>}
     {filters.sort==="personal"&&!!p.affinity&&<div className="sc-match">{explain(p.affinity)}</div>}
     {(p.kind==="character"||p.visual||p.thumbnail)&&<FeedMedia key={p.id+p.revision} card={p}/>}
     <footer className="sc-tools">
      <Reactions post={p} update={s=>updateCard(p.id,s)}/>
      <button aria-expanded={comments===p.id} onClick={()=>discuss(comments===p.id?"":p.id)}>Comments · {p.comments}</button>
      <button onClick={()=>read(p.id)}>{p.kind==="creative"?"Open post":"View "+p.kind}</button>
     </footer>
     {comments===p.id&&<Discussion post={{...p,messages:[]}} inline refresh={()=>refresh(initial)} visit={visit} onCount={n=>fill(old=>old.map(x=>x.id===p.id?{...x,comments:n}:x))}/>}
    </article>
     :<article className="bento-post" key={p.id}>
      <div className="bento-frame">
       {p.kind==="character"?<>
        <FeedMedia preview key={p.id+p.revision} card={p}/>
        <button className="bento-open sheet-open" aria-label={"Open "+p.title} onClick={()=>read(p.id)}/>
       </>:<button className="bento-open" aria-label={"Open "+p.title} onClick={()=>read(p.id)}>
        {p.thumbnail?(i===0?<LeadCover key={p.id+p.revision} card={p}/>:<img src={p.thumbnail} alt="" loading="lazy"/>)
          :<span className="bento-writing">{p.intro?.trim()||p.title}</span>}
       </button>}
       <Reactions compact post={p} update={s=>updateCard(p.id,s)}/>
      </div>
      <div className="bento-caption">
       <button className="bento-title" onClick={()=>read(p.id)}>{p.title==="Creative update"&&p.intro?p.intro:p.title}</button>
       <button className="bento-comments" aria-label={"Comments on "+p.title+" · "+p.comments} onClick={()=>read(p.id,true)}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M5 17a9 9 0 1 1 4 3l-6 1z"/></svg>{p.comments}
       </button>
      </div>
      <div className="bento-credit">
       <button onClick={()=>visit(p.creator)}>{p.avatar&&<img src={p.avatar} alt=""/>}<span>{p.byline}</span></button>
       <time dateTime={p.updated} title={new Date(p.updated).toLocaleString()}>{timeAgo(p.updated)}</time>
      </div>
    </article>)}</div>
    <div className="sc-tools">
     {!!next&&<button disabled={loadingMore} onClick={loadMore}>{loadingMore?"Loading…":"Load more posts"}</button>}
    </div>
   </>}
   </>}
 </section>
}
