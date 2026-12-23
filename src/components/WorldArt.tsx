import {useEffect,useRef,useState} from "react"
import {uploadCharacterArtwork} from "../lib/characterArtwork"
import {useArtworkUrl} from "./useArtworkUrl"
import {validSource,type Illustration} from "./worldArtModel"
import "./worldArt.css"

export type ArtEditor={worldId:string;busy:(value:boolean)=>void}
export function Picture({src,alt}:{src:string;alt:string}){
 const url=useArtworkUrl(src)
 const [failed,fail]=useState("")
 const [expired,expire]=useState("")
 useEffect(()=>{if(url)return;const timer=setTimeout(()=>expire(src),12000);return ()=>clearTimeout(timer)},[src,url])
 return url&&url!==failed?<img loading="lazy" referrerPolicy="no-referrer" alt={alt} src={url} onError={()=>fail(url)}/>:<span className="wa-fallback" role="img" aria-label={alt}>{failed===url&&!!url||expired===src?"Image unavailable":"Loading…"}</span>
}
export function ArtView({art,title,variant="detail"}:{art?:Illustration;title:string;variant?:string}){
 const dialog=useRef<HTMLDialogElement>(null)
 const [zoom,setZoom]=useState(1)
 const [open,show]=useState(false)
 if(!art)return null
 return <figure className={"wa-art wa-"+variant}>
  <button type="button" className="wa-open" aria-label={"Enlarge "+title} onClick={()=>{setZoom(1);show(true);dialog.current?.showModal()}}>
   <Picture src={art.src} alt={art.caption||title}/><span>Expand ↗</span>
  </button>
  {art.caption&&<figcaption>{art.caption}</figcaption>}
  <dialog ref={dialog} className="wa-dialog" aria-label={title} onClose={()=>show(false)}>
   <div className="world-actions"><strong>{title}</strong>
    <button type="button" disabled={zoom<=1} onClick={()=>setZoom(zoom-.5)}>Zoom out</button>
    <button type="button" onClick={()=>setZoom(1)}>Fit</button>
    <button type="button" disabled={zoom>=5} onClick={()=>setZoom(zoom+.5)}>Zoom in</button>
    <button type="button" onClick={()=>dialog.current?.close()}>Close</button></div>
   {open&&<div className="wa-scroll"><div style={{width:zoom*100+"%",height:zoom*100+"%"}}><Picture src={art.src} alt={art.caption||title}/></div></div>}
   {art.caption&&<p>{art.caption}</p>}
  </dialog>
 </figure>
}
export function ArtInput({editor,art,title,change,variant}:{editor:ArtEditor;art?:Illustration;title:string;change:(value?:Illustration)=>void;variant?:string}){
 const [url,setUrl]=useState("")
 const [message,report]=useState("")
 const file=useRef<HTMLInputElement>(null)
 function attach(src:string){
  change({src,caption:art?.caption||""})
  setUrl("");report("")
 }
 function link(){
  const src=url.trim()
  if(!/^https:\/\//i.test(src)||!validSource(src))return report("Enter a permanent HTTPS image link.")
  attach(src)
 }
 async function upload(image:File){
  editor.busy(true);report("Uploading…")
  try{attach(await uploadCharacterArtwork(editor.worldId,variant==="cover"?"banner":"fullBody",image))}
  catch(error){report(error instanceof Error?error.message:"Image upload failed. Check your connection and artwork storage.")}
  finally{editor.busy(false)}
 }
 return <div className="wa-input">
  <ArtView title={title} art={art} variant={variant}/>
  {art&&<label>Caption<input maxLength={240} value={art.caption} onChange={e=>change({...art,caption:e.target.value})}/></label>}
  <div className="world-actions">
   <input ref={file} hidden type="file" accept="image/jpeg,image/png,image/webp,image/gif" aria-label={"Upload "+title} onChange={e=>{
    const selected=e.target.files?.[0];e.target.value="";if(selected)void upload(selected)
   }}/>
   <button className="alter-primary" type="button" onClick={()=>file.current?.click()}>{art?"Replace image":"Upload image"}</button>
   {art&&<button className="world-delete" type="button" onClick={()=>{if(confirm("Remove this image from the draft? Other copies will stay intact.")){change();report("")}}}>Remove image</button>}
  </div>
  <details><summary>Use an image link</summary>
   <input type="text" inputMode="url" aria-label={title+" image URL"} placeholder="https://…" value={url} onChange={e=>setUrl(e.target.value)} onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();link()}}}/>
   <button className="alter-primary" type="button" onClick={link}>Use link</button>
  </details>
  {message&&<p role="status">{message}</p>}
 </div>
}
export function Gallery({images=[],editor,change,title}:{images?:Illustration[];editor?:ArtEditor;change?:(items:Illustration[])=>void;title:string}){
 if(!editor||!change)return images.length?<div className="wa-grid">{images.map((a,i)=><ArtView key={i} title={title+" · "+(i+1)} art={a}/>)}</div>:null
 return <div className="wa-gallery"><h4>Artwork · {images.length}</h4>
  {images.map((art,i)=><ArtInput key={i} art={art} title={title+" · "+(i+1)} editor={editor} change={a=>change(a?images.map((v,j)=>i===j?a:v):images.filter((_,j)=>j!==i))}/>)}
  <ArtInput key={"add"+images.length} title={title} editor={editor} change={a=>{if(a)change([...images,a])}}/>
 </div>
}
