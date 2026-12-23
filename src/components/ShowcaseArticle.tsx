import {publicProfile} from "./publicProfile"
import {GuidedProfile} from "./GuidedCharacter"
import {CreativeProfile} from "./CreativeEditor"
import {restoreCanvas,type Publication} from "./showcaseCanvas"
function CanvasView({data}:{data:Publication}){
 let props
 try{props=restoreCanvas(data)}catch{return <p>Unable to display this Canvas.</p>}
 return <div className="sc-canvas"><CreativeProfile {...props}/></div>
}
import {useRef,useState} from "react"
import type {Snapshot} from "./showcaseModel"
import {readPresentation} from "./showcaseLayout"

function sheetProfile(post:Snapshot){
 const profile=publicProfile(post)
 // Guided publications store a cover and gallery, with no separate portrait key.
 if(profile&&!post.canvas&&post.art?.[0])profile.draft.fields.avatarUrl=post.art[0].image
 return profile
}

export function CharacterPreview({post}:{post:Snapshot}){
 if(post.canvas)return <CanvasView data={post.canvas}/>
 const profile=sheetProfile(post)
 if(profile&&post.entries.length>profile.extra.length)
  return <GuidedProfile draft={profile.draft} groups={profile.groups}/>
 if(post.entries.length)return <div className="preview-details"><h2>{post.title}</h2>
  {post.entries.map((e,i)=><div key={i}><strong>{e.heading}</strong><p>{e.text}</p></div>)}</div>
 return <div className="preview-details"><h2>{post.title}</h2>{post.intro||"No details shared"}</div>
}

export default function Article({post}:{post:Snapshot}){
 const profile=sheetProfile(post)
 const theme=readPresentation(post.presentation,post.entries.length)
 return <article className={"sc-story sc-"+theme.layout} style={{backgroundColor:theme.background,color:theme.text,fontFamily:theme.font,borderColor:theme.accent}}>
  <small>{post.kind==="creative"?"Creative post":post.kind==="world"?"World":"Character"}</small>
  <h2>{post.title}</h2><strong>By {post.byline}</strong>{post.intro&&<p style={{whiteSpace:"pre-wrap"}}>{post.intro}</p>}
  {(post.genre||!!post.tags?.length)&&<div className="sc-meta">{post.genre&&<span>{post.genre}</span>}{post.tags?.map(t=><span key={t}>#{t}</span>)}</div>}
  <PostMedia post={post}/>
  {profile&&post.presentation?.layout!=="dnd"&&<GuidedProfile draft={profile.draft} groups={profile.groups}/>}
  {!post.canvas&&<div className="sc-details">{(profile?.extra??post.entries).map((item,i)=>{
   const block=theme.blocks[i]
   return <section key={i} className={block.half?"sc-half":""} style={{backgroundColor:block.fill||theme.surface,color:block.color,borderColor:theme.accent,textAlign:block.align}}>
    {block.page&&block.page!==theme.blocks[i-1]?.page&&<small>Page {block.page}</small>}
    <h3>{item.heading}</h3><p style={{fontSize:block.size}}>{item.text}</p>
   </section>
  })}</div>}
 </article>
}

export function PostMedia({post}:{post:Snapshot}){
 const guided=sheetProfile(post)
 const sheet=post.presentation?.layout==="dnd"?guided:undefined
 const portrait=guided?.draft.fields.avatarUrl
 const gallery=useRef<HTMLDialogElement>(null)
 const [index,setIndex]=useState(0)
 const [zoom,setZoom]=useState(false)
 const canvasImages=new Set(post.canvas?.pages.flatMap(page=>page.layers.flatMap(layer=>
  layer?.kind==="Image"&&typeof layer.value==="string"&&layer.value?[layer.value]:[]
 ))??[])
 const galleryItems=post.art??[]
 const duplicates=new Set(galleryItems.filter(a=>a.image===portrait||canvasImages.has(a.image)||
  (canvasImages.size>0&&!!a.thumb&&a.thumb===post.canvas?.thumb)))
 const credits=[...new Set([...duplicates].map(a=>a.caption.trim()).filter(Boolean))]
 const art=galleryItems.filter(a=>!duplicates.has(a))
 const image=art[index]
 const step=(delta:number)=>setIndex(i=>(i+delta+art.length)%art.length)
 return <>
  {sheet&&(portrait||post.entries.length>sheet.extra.length
    ?<div style={{containerType:"inline-size",minWidth:0,width:"100%"}}><GuidedProfile draft={sheet.draft} groups={sheet.groups}/></div>
    :<p>No sheet details were shared with this post.</p>)}
  {post.canvas&&<CanvasView data={post.canvas}/>}
  {credits.map(credit=><p key={credit}>{credit}</p>)}
  {!!art.length&&<div className="sc-gallery">
   {art.map((a,i)=><button type="button" key={i} onClick={()=>{setZoom(false);setIndex(i);gallery.current?.showModal()}}>
    <img src={a.image} alt={"Expand "+(a.caption||post.title+" · "+(i+1))}/>{a.caption}
   </button>)}
   <dialog ref={gallery} className="sc-modal sc-lightbox" aria-label="Artwork viewer" onKeyDown={e=>{
    if(e.key==="ArrowLeft")step(-1)
    if(e.key==="ArrowRight")step(1)
   }}>
    <div className="sc-tools">
     <button type="button" onClick={()=>gallery.current?.close()}>Close</button>
     <button type="button" aria-pressed={zoom} onClick={()=>setZoom(!zoom)}>{zoom?"Fit image":"Zoom in"}</button>
     {art.length>1&&<><button type="button" onClick={()=>step(-1)}>Previous</button>
      <span aria-live="polite">{index+1} / {art.length}</span>
      <button type="button" onClick={()=>step(1)}>Next</button></>}
    </div>
    {image&&<>
     <div className={zoom?"sc-zoom":"sc-fit"}><img src={image.image} alt={image.caption||post.title}/></div>{image.caption}</>}
   </dialog>
  </div>}
 </>
}
