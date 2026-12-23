import {useContext,useEffect,useRef,useState,type CSSProperties} from "react"
import {PenName,ProfilePhotoSaved} from "./penName"
import {supabase} from "../lib/supabase"
import {compress} from "./compressArtwork"
import {problem} from "./showcaseApi"
import {paint,fontFamily,fonts,penValue,profilePayload,toggleWork,type PublicStyle,type Identity,type Editable} from "./creatorModel"
import "./showcase.css"
import "./creatorProfiles.css"

async function creator<T>(task:string,options:object={}):Promise<T>{
 const {data,error}=await supabase.rpc("alter_creator_api",{task,options})
 if(error)throw Error(error.code==="PGRST202"?"Apply Alter-8.0.0.sql to enable creator profiles.":error.code==="P0001"?error.message:"Unable to load or save this profile. Check your connection.")
 return data as T
}

export function ProfileFace({profile,open,children}:{children?:React.ReactNode;profile:Identity&Partial<PublicStyle>;open?:(id:string)=>void}){
 const accent=profile.accent||"#8054c5"
 return <div className={children?"cp-face cp-public":"cp-face"} data-painted={!!profile.profileColor} style={{"--cp-color":accent,...paint(profile.profileColor),fontFamily:fontFamily(profile.profileFont)} as CSSProperties & {"--cp-color":string}}>
  <div className="cp-cover">{profile.banner&&<img src={profile.banner} alt=""/>}</div>
  <div className="cp-author">
   <span className="cp-photo">{profile.avatar?<img src={profile.avatar} alt=""/>:Array.from(profile.pen)[0]?.toUpperCase()}</span>
   <div><div className="cp-name"><h2 style={{fontFamily:fontFamily(profile.penFont)}}>{profile.pen}</h2><span>{profile.username?"@"+profile.username:"#"+profile.id.slice(0,8)}{profile.pronouns&&" · "+profile.pronouns}</span></div>
   {children}
   {children&&profile.headline&&<h3>{profile.headline}</h3>}
   {children&&profile.bio&&<p>{profile.bio}</p>}
   </div>
  </div>
  {!children&&profile.headline&&<h3>{profile.headline}</h3>}
  {!children&&profile.bio&&<p>{profile.bio}</p>}
  {!!profile.featured?.length&&<><h3>Featured work</h3><div className="cp-featured">
   {profile.featured.map(item=><button key={item.id} type="button" disabled={!open} onClick={()=>open?.(item.id)}>
    {item.thumbnail&&<img src={item.thumbnail} alt=""/>}
    <small>{item.kind}</small><strong>{item.title}</strong></button>)}
  </div></>}
 </div>
}

function AppearanceEditor({draft,patch}:{draft:Editable;patch:(changes:Partial<PublicStyle>)=>void}){
 const presets=[
  ["Lagoon","#133e4c","#abe7e4","#62dad4"],
  ["Orchid","#312441","#67429e","#d4aaff"],
  ["Rose","#492438","#f7cedf","#ffabc4"],
  ["Forest","#193931","#246859","#a6e5bc"],
  ["Dawn","#f9e9d7","#924446","#934935"]
 ]
 return <fieldset className="cp-appearance">
  <legend>Profile &amp; chat style</legend>
  <div className="cp-palettes">
   {presets.map(([name,profileColor,bubbleColor,accent])=>
    <button type="button" key={name} onClick={()=>patch({profileColor,bubbleColor,accent})}>
     <i aria-hidden="true" style={{background:'linear-gradient(130deg,'+profileColor+' 50%,'+bubbleColor+' 50%)'}}/>{name}
    </button>)}
  </div>
  <div className="cp-pickers">
   <label>Profile background<input type="color" value={draft.profileColor||"#221e31"} onChange={e=>patch({profileColor:e.target.value})}/></label>
   <label>Accent color<input type="color" value={draft.accent} onChange={e=>patch({accent:e.target.value})}/></label>
   <label>Chat bubble<input type="color" value={draft.bubbleColor||"#65429c"} onChange={e=>patch({bubbleColor:e.target.value})}/></label>
  </div>
  <div className="cp-pickers">
   {(["profileFont","penFont"] as const).map(key=><label key={key}>{key==="profileFont"?"Profile font":"Pen name font"}
    <select value={draft[key]||"Default"} onChange={e=>patch({[key]:e.target.value})}>
     {Object.keys(fonts).map(name=><option key={name} style={{fontFamily:fontFamily(name)}}>{name}</option>)}
    </select>
   </label>)}
   <label>Bubble style<select value={draft.bubbleStyle||"Solid"} onChange={e=>patch({bubbleStyle:e.target.value,bubbleColor:draft.bubbleColor||"#65429c"})}>
    <option>Solid</option><option>Gradient</option>
   </select></label>
  </div>
  <div className="cp-example" style={paint(draft.bubbleColor,draft.bubbleStyle==="Gradient")}>
   <strong>{draft.pen}</strong><div>Meet me by the old oak at dusk.</div>
  </div>
  <p>Everyone in your conversations sees this style on your past and future OOC messages.</p>
  <button type="button" onClick={()=>patch({profileColor:"",accent:"#8054c5",bubbleColor:"",bubbleStyle:"Solid",profileFont:"Default",penFont:"Default"})}>Reset appearance</button>
 </fieldset>
}

export function ProfileManager({visit,editId}:{visit:(id:string)=>void;editId?:string}){
 const savedPhoto=useContext(ProfilePhotoSaved)
 const display=useContext(PenName)
 const dialog=useRef<HTMLDialogElement>(null)
 const [names,setNames]=useState<Identity[]>([])
 const pen=penValue(null,display)
 const [draft,set]=useState<Editable>()
 const [busy,wait]=useState(false)
 const [dirty,mark]=useState(false)
 const [error,report]=useState("")
 const [saved,notify]=useState(false)
 useEffect(()=>{if(saved&&draft)dialog.current?.scrollTo(0,0)},[saved,draft])
 async function action(task:string,id?:string){
  if(task==="mine"||(task==="edit"&&!dialog.current?.open)){
   dialog.current?.showModal();set(undefined);setNames([]);mark(false)
  }
  wait(true);report("");notify(false)
  try{
   if(task==="mine")setNames(await creator<Identity[]>("mine"))
   else{
    const data=await creator<Editable>(task,task==="save"&&draft?profilePayload(draft):{id,pen:pen.trim()})
    if(data.profileColor===undefined)throw Error("Run Alter-10.6.0.sql in Supabase to enable appearance settings.")
    if(task==="save")savedPhoto(data.avatar,data.version)
    set(data);mark(false);notify(task==="save")
   }
   dialog.current?.scrollTo(0,0)
  }catch(e){report(problem(e))}finally{wait(false)}
 }
 function patch(changes:Partial<PublicStyle>){
  set(d=>d?{...d,...changes}:d);mark(true);notify(false)
 }
 function leave(){
  if(busy||dirty&&!confirm("Discard unsaved profile changes?"))return false
  dialog.current?.close()
  if(saved&&draft&&editId)visit(draft.id)
  return true
 }
 async function upload(key:"avatar"|"banner",file:File){
  wait(true);report("")
  try{const art=await compress(file);patch({[key]:key==="avatar"?art.thumb:art.image})}
  catch{report("Use a JPG, PNG, WebP, GIF or AVIF image up to 12 MB.")}finally{wait(false)}
 }
 return <>
  <button type="button" className="sc-main" onClick={()=>action(editId?"edit":"mine",editId)}>{editId?"Edit profile":"My profile"}</button>
  <dialog className="sc sc-modal cp-manager" ref={dialog} onCancel={e=>{e.preventDefault();leave()}} aria-label="Creator profile">
   <div className="sc-tools"><h2>{draft?"Edit creator profile":"My creator profile"}</h2>
    <button disabled={busy} onClick={leave}>Close</button></div>
   {error&&<p role="alert">{error}</p>}
   {busy&&<p role="status">Working…</p>}
   {saved&&<p role="status">Public profile saved.</p>}
   {draft?<><ProfileFace profile={draft}/>
    <fieldset disabled={busy}>
     <legend>Visible to signed-in writers</legend>
     <AppearanceEditor draft={draft} patch={patch}/>
     <label>Headline<input maxLength={100} value={draft.headline} onChange={e=>patch({headline:e.target.value})}/></label>
     <label>Pronouns<input maxLength={50} value={draft.pronouns} onChange={e=>patch({pronouns:e.target.value})}/></label>
     <label>Bio<textarea rows={4} maxLength={1000} value={draft.bio} onChange={e=>patch({bio:e.target.value})}/></label>

     {(["avatar","banner"] as const).map(k=><div className="sc-tools" key={k}>
      <label>{k==="avatar"?"Profile picture":"Banner"}<input type="file" accept="image/png,image/jpeg,image/webp,image/avif,image/gif" onChange={e=>{const f=e.target.files?.[0];e.target.value="";if(f)void upload(k,f)}}/></label>
      {draft[k]&&<button className="sc-remove" onClick={()=>patch({[k]:""})}>Remove {k}</button>}
     </div>)}
     <p>Images are saved as stills. Square portraits and wide banners work best.</p>
     <h3>Featured work · {draft.featured.length}/6</h3>
     <p>Choose published work in the order you want it shown. All your other posts under this pen name remain visible below it.</p>
     {!draft.choices.length&&<p>Publish a character or world as {draft.pen} to feature it here.</p>}
     {draft.choices.map(item=>{
      const checked=draft.featured.some(p=>p.id===item.id)
      return <label className="sc-option" key={item.id}><input type="checkbox" checked={checked} disabled={!checked&&draft.featured.length>=6} onChange={()=>patch({featured:toggleWork(draft.featured,item)})}/>{item.title} · {item.kind}</label>
     })}
    </fieldset>
    <div className="sc-tools cp-footer">
     <button type="button" className="sc-main" disabled={busy||!dirty} onClick={()=>action("save")}>Save public profile</button>
     <button disabled={busy||dirty} onClick={()=>{dialog.current?.close();visit(draft.id)}}>View profile</button>
     <button onClick={()=>dialog.current?.scrollTo(0,0)}>Preview</button>
    </div>
   </>:!busy&&<>
    <p>Change your public pen name in Settings → Creative preferences.</p>
    {names.map(n=><div className="sc-tools" key={n.id}><strong>{n.pen}</strong><button onClick={()=>action("edit",n.id)}>Edit</button><button onClick={()=>{dialog.current?.close();visit(n.id)}}>View</button></div>)}
    <label>Pen name<input maxLength={80} value={pen} readOnly/></label>
   </>}
  </dialog>
 </>
}
