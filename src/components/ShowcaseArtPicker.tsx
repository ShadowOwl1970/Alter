import {useState} from "react"
import {compress} from "./compressArtwork"
import {ArtworkImage} from "./CloudArtwork"
import {maxArt,asCover,type SharedArt,type SourceArt} from "./showcaseArt"

export default function ShowcaseArtPicker({options,items,change,loading,working}:{options:SourceArt[];items:SharedArt[];change:(v:SharedArt[])=>void;loading:boolean;working:(v:boolean)=>void}){
 const [error,report]=useState("")
 async function add(input:string|File){
  if(loading||items.length>=maxArt)return
  working(true);report("")
  try{change([...items,await compress(input)])}
  catch{report("Could not copy this artwork. Some websites block image copying. Try a JPEG, PNG, WebP, GIF or AVIF file up to 12 MB.")}
  finally{working(false)}
 }
 return <fieldset className="sc-art" disabled={loading}>
  <legend>Artwork · {items.length} / {maxArt}</legend>
  <p>The first image is your cover. Only the selected still images and their captions appear in the post.</p>
  {items.map((a,i)=><div className="sc-selected" key={i}>
   <img src={a.image} alt={a.caption||"Selected artwork"}/>
   <div><strong>{i===0?"Cover":"Image "+(i+1)}</strong>
    <label>Caption or artist credit<input maxLength={240} value={a.caption} onChange={e=>change(items.map((v,j)=>j===i?{...v,caption:e.target.value}:v))}/></label>
    <div className="sc-tools">
     {i>0&&<button className="sc-main" type="button" onClick={()=>change(asCover(items,i))}>Make cover</button>}
     <button className="sc-remove" type="button" onClick={()=>change(items.filter((_,j)=>j!==i))}>Remove image</button>
    </div></div>
  </div>)}
  {items.length<maxArt&&<>
   {options.length>0&&<details><summary>Choose from Studio · {options.length}</summary><div className="sc-pick">
    {options.map((art,i)=><button className="sc-main" type="button" key={i} onClick={()=>void add(art.src)}><ArtworkImage source={art.src} alt=""/>{art.label}</button>)}
   </div></details>}
   <label>Add an image from this device<input type="file" accept="image/png,image/jpeg,image/webp,image/gif,image/avif" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void add(f)}}/></label>
  </>}
  {loading&&<p role="status">Preparing image…</p>}
  {error&&<p role="alert">{error}</p>}
 </fieldset>
}
