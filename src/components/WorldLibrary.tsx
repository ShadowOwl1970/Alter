import {NightSky} from "./AuthPanel"
import {Card,GalleryHead,Mark,useGallery,useVisibility} from "./Gallery"
import {LibraryFiles} from "./LibraryFiles"
import {full,roomFor} from "./libraryFile"
import StudioTemplatePreview from "./StudioTemplatePreview"
import CommunityCopies from "./CommunityCopies"
import {worldArt} from "./showcaseArt"
import {Publish} from "./Showcase"
import {worldChoices} from "./worldPublishing"
import {queueWorldUpdate} from "./worldUpdateQueue"
import WorldSharing from "./WorldSharing"
import WorldRelationships from "./WorldRelationships"
import {tags,organize,initialFilters,keepBonds} from "./worldOrganization"
import {ArtInput,ArtView,Picture} from "./WorldArt"
import StoryPanel from "./StoryPanel"
import {keepLinks} from "./storyModel"
import LorePanel from "./LorePanel"
import {useEffect,useState,useCallback} from "react"
import {blankWorld,moveSection,saveExample,searchWorld,section,validWorld,type World} from "./worldModel"
import {stores,canonical} from "./vaultPlan"
import {noteChange,watchLibrary} from "./templateSync"
import "./worlds.css"

type Props={initialId?:string;user:string;templates:boolean;characters:{id:string;name:string;portrait?:string}[];openCharacter:(id:string)=>void}
function read(key:string):World[]{
 const list=JSON.parse(localStorage.getItem(key)||"[]")
 if(!Array.isArray(list)||!list.every(w=>validWorld(w)))throw Error()
 return list
}
function useWorlds(key:string){
 const load=useCallback(()=>{try{return read(key)}catch{return null}},[key])
 const [list,set]=useState(load)
 useEffect(()=>watchLibrary(key,()=>set(load())),[key,load])
 return list
}
export default function WorldLibrary({initialId,user,templates,characters,openCharacter}:Props){
 const [page,turn]=useState("Overview")
 const pages=["Overview","Map","Lore","Stories","Sections","Cast","Interactive"]
 function nav(){
  return <nav className="atlas-tabs" aria-label="World sections">{pages.map(name=><button key={name} type="button" aria-pressed={page===name} onClick={()=>turn(name)}>{name}</button>)}</nav>
 }
 function title(w:World,mode:string){
  return <header className="atlas-title"><div className="cast-sky" aria-hidden="true"><NightSky/></div>
   <small>✦ {mode}</small><h2>{w.name.trim()||"Untitled world"}</h2>
   <span>{[w.genre,w.map?"Map":"",w.lore?.entries.length?w.lore.entries.length+" lore entries":"",w.cast.length?w.cast.length+" linked":"",w.collection].filter(Boolean).join(" · ")}</span>
  </header>
 }
 const [adding,setAdding]=useState(false)
 const [source,setSource]=useState("")
 const worlds=useWorlds(stores.world+user)
 const examples=useWorlds(stores.worldTemplate+user)
 const [uploading,setUploading]=useState(false)
 const [filters,setFilters]=useState(initialFilters)
 const [query,search]=useState("")
 const draftKey="alter-world-draft:"+user+(templates?":copy":":personal")
 const [recovery]=useState<{draft:World;base:World|null}|null>(()=>{
  try{
   const stored=JSON.parse(localStorage.getItem(draftKey)||"null")
   if(stored&&validWorld({...stored.draft,name:"Draft",sections:stored.draft.sections.map((s:World["sections"][number])=>({...s,label:"Draft"}))},true))return stored
  }catch{return null}
  return null
 })
 const [editing,setEditing]=useState(false)
 const [draft,edit]=useState<World|null>(recovery?.draft??null)
 const [base,original]=useState<World|null>(recovery?.base??null)
 const [selected,select]=useState(initialId==="new"?"":initialId??"")
 useEffect(()=>{if(initialId==="new"&&!recovery)start(blankWorld())},[])
 const [message,report]=useState("")
 useEffect(()=>{
  try{
   if(draft)localStorage.setItem(draftKey,JSON.stringify({draft,base}))
   else localStorage.removeItem(draftKey)
  }catch{if(draft)queueMicrotask(()=>report("Draft recovery unavailable. Save before leaving this page."))}
 },[draftKey,draft,base])
 const [castQuery,filter]=useState("")
 const list=templates?examples:worlds
 const active=list?.find(w=>w.id===selected)
 const gallery=useGallery(user,"worlds")
 const [scope,show]=useState("All Worlds")
 const status=useVisibility((list??[]).map(w=>w.id),!active&&!editing&&!templates)
 function visibility(id:string){
  const v=status[id]
  if(v?.interactive)return "Interactive"
  if(v?.published)return "Public"
  if(v?.published===false&&v.interactive===false)return "Private"
  return v?"Unverified":"Checking…"
 }
 const names=new Map(characters.map(c=>[c.id,c.name]))
 function start(w:World,existing=false){
  if(!existing&&worlds&&!roomFor("world",worlds.length)){report(full("world"));return}
  if(draft&&existing&&base?.id===w.id){setEditing(true);report("");return}
  if(draft&&!window.confirm("Replace the unfinished draft for "+(draft.name||"Untitled world")+"? Unsaved edits will be lost."))return
  if(!existing)turn("Overview");setEditing(true)
  original(existing?w:null);edit(structuredClone(w));filter("");report("")
 }
 function commit(kind:"world"|"worldTemplate",w:World,prior:World|null=null,remove=false){
  const key=stores[kind]+user
  try{
   const current=read(key)
   if(kind==="world"&&!prior&&!remove&&!roomFor("world",current.length)){report(full("world"));return false}
   const saved=current.find(v=>v.id===w.id)
   if(canonical(saved??null)!==canonical(prior)){
    report("This entry changed on another device. Save a separate copy or reopen the latest version.")
    return false
   }
   const next=current.filter(v=>v.id!==w.id)
   if(!remove)next.unshift({...w,name:w.name.trim(),updated:new Date().toISOString()})
   localStorage.setItem(key,JSON.stringify(next))
   if(!remove&&kind==="world"&&draft&&!editing&&base?.id===w.id&&canonical(base)===canonical(prior)){
    original(next[0]);edit({...draft,favorite:w.favorite})
   }
   window.dispatchEvent(new CustomEvent("alter-library-change",{detail:key}))
   if(kind==="world"&&prior&&!remove&&editing)queueWorldUpdate(user,prior,characters)
   noteChange(user,kind,current,next)
   return true
  }catch{report("Unable to save. Check browser storage before leaving.");return false}
 }
 function remove(w:World){
  if(base?.id===w.id&&draft){report("Continue editing and save or discard your draft before deleting this world.");return}
  if(!window.confirm("Are you sure you want to delete “"+w.name+"” on all synced devices? Deleting a shared world also removes its invite and submissions when synced. Characters and other saved copies stay intact."))return
  if(commit(templates?"worldTemplate":"world",w,w,true)){select("");report("Deleted.")}
 }
 function copy(w:World){start(blankWorld(w))}
 function submit(w:World,duplicate=false){
  if(!w.name.trim()){turn("Overview");report("Enter a world name.");return}
  if(w.sections.some(s=>!s.label.trim())){turn("Sections");report("Name every section.");return}
  if(w.lore?.entries.some(e=>!e.name.trim())){turn("Lore");report("Name every lore entry. Clear any lore filters to find untitled entries.");return}
  if(w.bonds?.some(b=>!b.label.trim())){report("Enter the first character’s role for each relationship.");return}
  if(!validWorld(w)){report("Name the world, every section and all lore entries, stories and timeline events before saving. Clear the lore filter to find untitled entries.");return}
  const next=duplicate?{...w,id:crypto.randomUUID()}:w
  if(commit("world",next,duplicate?null:base)){
   setEditing(false);if(page!=="Interactive")turn("Overview")
   edit(null);select(templates?"":next.id);search("");setFilters(initialFilters)
   report(templates?"Saved in Personal Library → Worlds.":"World saved.")
  }
 }
 if(!list)return <p role="alert">This library could not be read. Your saved data has been left untouched.</p>
 function avatar(id:string){
  const who=characters.find(c=>c.id===id)
  return <span className="wa-avatar">{who?.portrait?<Picture src={who.portrait} alt=""/>:who?.name.slice(0,1)||"?"}</span>
 }
 if(editing&&draft){
  const editor={worldId:draft.id,busy:setUploading}
  const update=(patch:Partial<World>)=>{
   const next={...draft,...patch}
   if(patch.cast){
    const bonds=keepBonds(draft.bonds||[],patch.cast)
    const affected=draft.chronicle?.events.some(e=>e.people.some(id=>!next.cast.includes(id)))
    if((affected||bonds.length!==(draft.bonds||[]).length)&&!confirm("Unlink this character? Their relationships and timeline links in this world will also be removed when you save."))return
    next.bonds=bonds
   }
   if(next.chronicle&&(patch.cast||patch.lore))next.chronicle=keepLinks(next.chronicle,next.cast,next.lore?.entries.map(e=>e.id)||[])
   edit(next)
  }
  return <form noValidate className="worlds world-sheet atlas" onSubmit={e=>{e.preventDefault();if(!uploading)submit(draft)}}>
   <fieldset className="wa-editor" disabled={uploading}>
   <button type="button" onClick={()=>{select("");setEditing(false);report("")}}>← Back to library · Keep draft</button>
   {title(draft,base?"Edit world":"Create world")}
   {nav()}
   <div hidden={page!=="Overview"}>
   <small>Unfinished drafts stay on this device. Save the world to sync it.</small>
   <label>World name<input required maxLength={120} value={draft.name} onChange={e=>update({name:e.target.value})}/></label>
   <label>Genre<input value={draft.genre} placeholder="Fantasy, mystery…" onChange={e=>update({genre:e.target.value})}/></label>
   <div className="world-pair">
    <label>Collection<input list="world-collections" placeholder="Series or setting" value={draft.collection||""} onChange={e=>update({collection:e.target.value})}/></label>
    <datalist id="world-collections">{[...new Set((worlds||[]).map(w=>w.collection?.trim()).filter(Boolean))].map(v=><option key={v} value={v}/>)}</datalist>
    <label>Tags<input placeholder="Fantasy, winter, political" value={draft.tags||""} onChange={e=>update({tags:e.target.value})}/></label>
   </div>
   <label>Overview<textarea rows={3} value={draft.summary} onChange={e=>update({summary:e.target.value})}/></label>
   <h3>World artwork</h3>
   <small>Upload JPEG, PNG, WebP or GIF up to 12 MB per image, or use a permanent HTTPS link.</small>
   <div>
    <div><h4>Cover image</h4><ArtInput editor={editor} title="World cover" variant="cover" art={draft.cover} change={cover=>update({cover})}/></div>
   </div></div>
   <div hidden={page!=="Map"}><h3>World map</h3><p>Upload a map or link an image. Expand it to zoom in. Record individual places in Lore under Locations.</p><ArtInput editor={editor} title="World map" art={draft.map} change={map=>update({map})}/></div>
   <div hidden={page!=="Lore"}>
   <LorePanel editor={editor} key={draft.id} lore={draft.lore} change={lore=>update({lore})}/>
   </div><div hidden={page!=="Stories"}>
   <StoryPanel world={draft} names={names} change={chronicle=>update({chronicle})}/>
   </div><div hidden={page!=="Sections"}>
   <h3>World details</h3>
   {draft.sections.map((s,i)=>{
    const change=(patch:Partial<typeof s>)=>update({sections:draft.sections.map(v=>v.id===s.id?{...v,...patch}:v)})
    return <fieldset key={s.id}><legend>Section {i+1}</legend>
     <label>Section name<input required value={s.label} onChange={e=>change({label:e.target.value})}/></label>
     <details className="wa-section"><summary>{s.image?"Edit section image":"Add section image"}</summary>
      <ArtInput editor={editor} title={s.label||"Section"} art={s.image} change={image=>change({image})}/>
     </details>
     <textarea aria-label={s.label+" content"} rows={4} value={s.text} onChange={e=>change({text:e.target.value})}/>
     <div className="world-actions">
      <button type="button" disabled={!i} onClick={()=>update({sections:moveSection(draft.sections,i,-1)})}>Move up</button>
      <button type="button" disabled={i===draft.sections.length-1} onClick={()=>update({sections:moveSection(draft.sections,i,1)})}>Move down</button>
      <button className="world-delete" type="button" onClick={()=>{if((!s.text&&!s.image)||confirm("Remove this section and its text?"))update({sections:draft.sections.filter(v=>v.id!==s.id)})}}>Remove section</button>
     </div>
    </fieldset>
   })}
   <button className="alter-primary" type="button" onClick={()=>update({sections:[...draft.sections,section("")]})}>+ Add section</button>
   </div><div hidden={page!=="Cast"}>
   <h3>Linked characters · {draft.cast.length}</h3>
   {characters.length>0&&<input type="search" aria-label="Find characters" placeholder="Find characters" value={castQuery} onChange={e=>filter(e.target.value)}/>}
   <div className="world-cast">{[...new Set([...characters.map(c=>c.id),...draft.cast])].map(id=>{
    const name=names.get(id)||"Unavailable character"
    return name.toLowerCase().includes(castQuery.toLowerCase())?<label key={id}><input type="checkbox" checked={draft.cast.includes(id)} onChange={e=>update({cast:e.target.checked?[...draft.cast,id]:draft.cast.filter(k=>k!==id)})}/>{avatar(id)}{name}</label>:null
   })}</div>
   <WorldRelationships cast={draft.cast} names={names} bonds={draft.bonds} change={bonds=>update({bonds})}/>
   {!characters.length&&<p>You can link characters later.</p>}
   </div>
   {page==="Interactive"&&<section><h3>Invite players into your world</h3><p>Save to review the text players can see. Open the invite controls to accept character submissions or share a read-only version.</p><p>Saving here creates no invite. Manage channels and review submissions in Messages.</p>{templates&&<small>After saving, open the world in your personal library.</small>}</section>}
   <p role="status">{message}</p>
   <div className="world-actions"><button className="alter-primary" type="submit">{page==="Interactive"&&!templates?"Save & review sharing":"Save world"}</button>
   {base&&<button type="button" onClick={()=>submit(draft,true)}>Save as copy</button>}
   <button className="world-delete" type="button" onClick={()=>{if(confirm("Discard unsaved changes?")){edit(null);report("")}}}>Discard draft</button></div>
   </fieldset>
  </form>
 }
 const matching=list.filter(w=>searchWorld(w,query)||w.cast.some(id=>names.get(id)?.toLowerCase().includes(query.trim().toLowerCase())))
 const results=templates?matching:organize(matching,filters).filter(w=>scope==="All Worlds"||scope==="Favorites"||(scope==="Public"?status[w.id]?.published:visibility(w.id)===scope))
 function favorite(w:World){
  if(commit("world",{...w,favorite:!w.favorite},w))report(w.favorite?"Removed from favorites.":"Added to favorites.")
 }
 function badges(w:World){
  return <div className="world-tags">{w.collection?.trim()&&<strong>{w.collection}</strong>}{tags(w).map(t=><span key={t}>#{t}</span>)}</div>
 }
 return <section className={templates||active?"worlds":"worlds ga-page ga-worlds cast-gallery"}>
 {message&&<p role="status">{message}</p>}
 {templates&&!active&&<CommunityCopies kind="world" start={w=>start(w)}/>}
 {active?<article className="world-sheet atlas">
  <button onClick={()=>{select("");report("")}}>← Back to library</button>
  {title(active,templates?"World template":"World studio")}
  {!templates&&nav()}
  <div hidden={!templates&&page!=="Overview"}><ArtView title="World cover" variant="cover" art={active.cover}/>
  {badges(active)}<p>{active.summary}</p></div>
  <div className="world-actions">
   {templates?<button className="alter-primary" onClick={()=>copy(active)}>Copy template</button>:<>
    <Publish artwork={[...worldArt(active),...characters.flatMap(c=>active.cast.includes(c.id)&&c.portrait?[{label:c.name,src:c.portrait}]:[])]} key={"post"+active.id} source={active.id} kind="world" title={active.name} choices={worldChoices(active,characters)}/>
    <button aria-pressed={!!active.favorite} onClick={()=>favorite(active)}>{active.favorite?"★ Favorite":"☆ Favorite"}</button>
    <button className="alter-primary" onClick={()=>start(active,true)}>{draft&&base?.id===active.id?"Continue editing":"Edit world"}</button>
    <button onClick={()=>{if(commit("worldTemplate",saveExample(active)))report("Example saved in World Templates. Linked characters were excluded.")}}>Save as template</button>
   </>}
   <button className="world-delete" onClick={()=>remove(active)}>Delete</button>
  </div>
  {!templates&&<div hidden={page!=="Interactive"}><h3>Interactive world</h3><p>Choose what to share, invite players and manage submissions. Review the shared text before making changes.</p><WorldSharing key={active.id} world={active} characters={characters}/></div>}
  <div hidden={!templates&&page!=="Map"}>{!active.map&&!templates&&<p>Edit this world to add a map.</p>}
  {active.map&&<><h3>World map</h3><ArtView title="World map" art={active.map}/></>}
  </div><div hidden={!templates&&page!=="Cast"}>{!templates&&!active.cast.length&&<p>Edit this world to link characters.</p>}
  {!templates&&active.cast.length>0&&<><h3>Linked characters</h3><div className="world-actions">{active.cast.map(id=><button className="wa-person" disabled={!names.has(id)} key={id} onClick={()=>openCharacter(id)}>{avatar(id)}{names.get(id)||"Unavailable character"}</button>)}</div></>}
  {!templates&&<WorldRelationships cast={active.cast} names={names} bonds={active.bonds}/>}
  </div><div hidden={!templates&&page!=="Stories"}>{!templates&&!active.chronicle?.events.length&&<p>No timeline events yet.</p>}<StoryPanel key={"story"+active.id} world={active} names={names}/>
  </div><div hidden={!templates&&page!=="Lore"}>{!templates&&!active.lore?.entries.length&&<p>Edit this world to add locations, NPCs and lore.</p>}<LorePanel key={active.id} lore={active.lore}/>
  </div><div hidden={!templates&&page!=="Sections"}>{!active.sections.length&&<p>No sections yet.</p>}{active.sections.map(s=><section key={s.id}><h3>{s.label}</h3><ArtView title={s.label} art={s.image}/><p>{s.text||"—"}</p></section>)}
 </div></article>:<>
 {templates&&<div className="qb">
  <div className="template-bar">
   <span>Copy a template to create a world.</span>
   <button type="button" aria-expanded={adding} onClick={()=>setAdding(!adding)}>{adding?"Close":"+ Add template"}</button>
  </div>
  {adding&&<div className="template-tools">
   {worlds===null?<p>Unable to load saved worlds on this device.</p>:worlds.length?<><p>Save a private example without linked characters. Copies start with blank answers.</p>
    <label>Source world<select value={source} onChange={e=>setSource(e.target.value)}>
     <option value="">Choose world</option>
     {worlds.map(w=><option key={w.id} value={w.id}>{w.name}</option>)}
    </select></label>
    <button type="button" disabled={!worlds.some(w=>w.id===source)} onClick={()=>{
     const w=worlds.find(w=>w.id===source)
     if(w&&commit("worldTemplate",saveExample(w))){
      setSource("");setAdding(false);search("");report("World template saved.")
     }
    }}>Save to library</button></>:<p>Create a world in Personal Library to save it as a template.</p>}
  </div>}
 </div>}
 {templates?(list.length>0&&<input type="search" aria-label="Search world templates" placeholder="Search templates…" value={query} onChange={e=>search(e.target.value)}/>):<>
 <div className="cast-banner"><div className="cast-sky" aria-hidden="true"><NightSky/></div><GalleryHead world disabled={!roomFor("world",list.length)} create={()=>start(blankWorld())} tools={<>
 <LibraryFiles kind="world" user={user} items={list} save={entry=>"cast" in entry&&commit("world",entry)}/>
   <select aria-label="Collection filter" value={filters.collection} onChange={e=>setFilters({...filters,collection:e.target.value})}><option value="">All collections</option>
   {[...new Set(list.map(w=>w.collection?.trim()).filter(Boolean))].sort().map(v=><option key={v}>{v}</option>)}</select>
  <select aria-label="Tag filter" value={filters.tag} onChange={e=>setFilters({...filters,tag:e.target.value})}><option value="">All tags</option>
   {[...new Set(list.flatMap(tags))].sort().map(v=><option key={v}>{v}</option>)}</select>
 </>}>
 {gallery.views}
   <select aria-label="Sort worlds" value={filters.sort} onChange={e=>setFilters({...filters,sort:e.target.value})}><option value="recent">Recently updated</option><option value="name">Name A–Z</option><option value="cast">Largest cast</option></select>
 </GalleryHead></div>
 <div className="ga-bar">
 {["All Worlds","Favorites","Public","Private","Interactive"].map(label=><button key={label} aria-pressed={scope===label} onClick={()=>{
  show(label);setFilters(label==="All Worlds"?initialFilters:{...filters,favorite:label==="Favorites"})
  if(label==="All Worlds")search("")
 }}>{label==="Favorites"?<Mark name="star"/>:label==="Private"?<Mark name="lock"/>:label==="Public"?<span aria-hidden="true">◎</span>:label==="Interactive"?<span aria-hidden="true">✧</span>:""}{label}</button>)}
 <input type="search" aria-label="Search worlds" placeholder="Filter worlds…" value={query} onChange={e=>search(e.target.value)}/>
 </div>
 {list.some(w=>visibility(w.id)==="Unverified")&&<small role="status">Some world sharing settings could not be verified. Open All Worlds to see every saved world.</small>}
 {(filters.collection||filters.tag)&&<button onClick={()=>setFilters({...filters,tag:"",collection:""})}>Clear {filters.collection} {filters.tag} ×</button>}
 </>}
 {draft&&<div className="world-resume"><span>Unfinished draft · <strong>{draft.name||"Untitled world"}</strong></span>
  <button className="alter-primary" onClick={()=>{report("");setEditing(true)}}>Continue editing</button></div>}

 {!results.length&&<p>{list.length?"No matching worlds.":templates?"No personal world templates yet.":"Create your first world to organize its lore and characters."}</p>}
 <div className={templates?"studio-grid":"ga-grid"} data-list={!templates&&gallery.list}>{results.map(w=>templates?
  <StudioTemplatePreview key={w.id} title={w.name} meta={w.sections.length+(w.sections.length===1?" section":" sections")}
   preview={w.cover&&<Picture src={w.cover.src} alt={w.cover.caption||w.name}/>}
   open={()=>{select(w.id);report("")}} copy={()=>copy(w)} remove={()=>remove(w)}>
   <details><summary>Preview sections</summary>
    {w.summary&&<p>{w.summary}</p>}
    {w.sections.length?<ol>{w.sections.map(s=><li key={s.id}>{s.label}</li>)}</ol>:<p>No sections yet.</p>}
   </details>
  </StudioTemplatePreview>
  :<Card key={w.id} chips={[w.genre,w.map?"Map":"",w.lore?.entries.length?w.lore.entries.length+" lore entries":"",w.cast.length?w.cast.length+" linked":""].filter(Boolean).map((text,i)=>({key:String(i),text}))} name={w.name} summary={w.summary||w.sections.find(s=>s.text)?.text||w.genre||"No overview yet."}
   art={w.cover&&<Picture src={w.cover.src} alt={w.cover.caption||w.name}/>}
   badge={<span className="ga-badge">{visibility(w.id)==="Private"?<Mark name="lock"/>:visibility(w.id)==="Interactive"?"✧":"◎"} {visibility(w.id)}</span>}
   star={<button aria-pressed={!!w.favorite} aria-label={"Favorite "+w.name} onClick={()=>favorite(w)}>{w.favorite?"★":"☆"}</button>}
   open={()=>{turn("Overview");select(w.id);report("")}} edit={()=>start(w,true)} remove={()=>remove(w)}/>)}</div>
 </>}
 </section>
}
