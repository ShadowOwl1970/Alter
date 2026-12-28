import {categoryLabel} from "./worldModel"
import {Gallery,Picture,type ArtEditor} from "./WorldArt"
import {useState} from "react"
import {emptyLore,loreMatches,removeEntry,renameCategory,type Lore,type LoreEntry} from "./worldModel"

export default function LorePanel({lore=emptyLore(),change,editor}:{editor?:ArtEditor;lore?:Lore;change?:(next:Lore)=>void}){
 const [filter,setFilter]=useState("")
 const [query,search]=useState("")
 const [selected,select]=useState("")
 const [categoryName,setName]=useState("")
 const [renaming,rename]=useState("")
 const [error,report]=useState("")
 const [destination,target]=useState("")
 const [relation,describe]=useState("")
 const {entries,links,categories}=lore
 const results=loreMatches(lore,query,filter)
 const current=entries.find(e=>e.id===selected)
 const connections=links.filter(l=>l.from===selected||l.to===selected)
 const available=entries.filter(e=>e.id!==selected&&!connections.some(l=>l.to===e.id||l.from===e.id))
 function open(id:string){
  select(id);target("");describe("");report("")
 }
 function add(){
  const entry={id:crypto.randomUUID(),name:"",text:"",category:filter||categories[0]}
  change?.({...lore,entries:[entry,...entries]});search("");open(entry.id)
 }
 function patch(values:Partial<LoreEntry>){
  change?.({...lore,entries:entries.map(e=>e.id===selected?{...e,...values}:e)})
 }
 function saveCategory(){
  const value=categoryName.trim()
  if(!value)return report("Enter a category name.")
  if(categories.some(c=>c!==renaming&&c.toLowerCase()===value.toLowerCase()))return report("This category already exists.")
  change?.(renaming?renameCategory(lore,renaming,value):{...lore,categories:[...categories,value]})
  setName("");rename("");setFilter(value);search("");open("")
 }
 if(!change&&!entries.length)return null
 return <section className="lore-panel" aria-label="World lore" onKeyDown={e=>{if(e.key==="Enter"&&e.target instanceof HTMLInputElement)e.preventDefault()}}>
  <header><h3>World lore · {entries.length}</h3>
   {change&&<button type="button" className="alter-primary" onClick={add}>+ Add {filter==="NPCs"?"NPC":filter==="Locations & Regions"?"location":"entry"}</button>}
  </header>
  <div className="atlas-tabs">{["","Locations & Regions","NPCs"].map(key=>{
   const found=categories.find(c=>c.toLowerCase()===key.toLowerCase())
   if(key&&!found&&!change)return null
   return <button type="button" key={key} aria-pressed={filter===(found||key)} onClick={()=>{
    if(key&&!found)change?.({...lore,categories:[...categories,key]})
    setFilter(found||key);search("");open("")
   }}>{key&&!found?"+ ":""}{key==="Locations & Regions"?"Locations":key||"All lore"} · {entries.filter(e=>!key||e.category===found).length}</button>
  })}</div>
  {change&&<details><summary>Manage categories</summary>
   <div className="world-actions">
    <input aria-label="Category name" maxLength={80} value={categoryName} placeholder="New category, e.g. Languages" onChange={e=>setName(e.target.value)}
      onKeyDown={e=>{if(e.key==="Enter"){e.preventDefault();saveCategory()}}}/>
    <button className="alter-primary" type="button" onClick={saveCategory}>{renaming?"Save name":"Add category"}</button>
    {renaming&&<button type="button" onClick={()=>{rename("");setName("");report("")}}>Cancel rename</button>}
   </div>
   {categories.map(c=>{
    const occupied=entries.some(e=>e.category===c)
    return <div className="lore-line" key={c}><span>{categoryLabel(c)}</span>
     <button type="button" onClick={()=>{rename(c);setName(categoryLabel(c));report("")}}>Rename</button>
     <button className="world-delete" type="button" disabled={occupied||categories.length===1} onClick={()=>{
      if(!confirm("Remove the empty category “"+c+"”?"))return
      change({...lore,categories:categories.filter(v=>v!==c)})
      if(renaming===c){rename("");setName("")}
      if(filter===c)setFilter("")
     }}>Remove</button></div>
   })}
   <small>Move entries to another category before removing their category. Keep at least one category.</small>
  </details>}
  {error&&<p role="alert">{error}</p>}
  <div className="lore-browser">
   <div>
    <select aria-label="Filter lore by category" value={filter} onChange={e=>{setFilter(e.target.value);open("")}}>
     <option value="">All categories</option>
     {categories.map(c=><option key={c} value={c}>{categoryLabel(c)} ({entries.filter(e=>e.category===c).length})</option>)}
    </select>
    <input type="search" aria-label="Search lore" placeholder="Search lore" value={query} onChange={e=>{search(e.target.value);open("")}}/>
    <div className="lore-results">
     {results.map(e=><button key={e.id} type="button" aria-pressed={selected===e.id} onClick={()=>open(e.id)}>
      {e.images?.[0]&&<span className="wa-avatar"><Picture src={e.images[0].src} alt=""/></span>}
      <strong>{e.name.trim()||"Untitled entry"}</strong><small>{categoryLabel(e.category)}</small></button>)}
     {!results.length&&<p>{entries.length?"No entries match.":"Add your first entry to begin."}</p>}
    </div>
   </div>
   {current?<article key={current.id}>
    {change?<><label>Entry name<input autoFocus maxLength={140} value={current.name} onChange={e=>patch({name:e.target.value})}/></label>
     <label>Category<select value={current.category} onChange={e=>{patch({category:e.target.value});setFilter("");search("")}}>
      {categories.map(c=><option key={c} value={c}>{categoryLabel(c)}</option>)}
     </select></label>
     <label>Lore<textarea rows={7} value={current.text} placeholder="Describe this entry…" onChange={e=>patch({text:e.target.value})}/></label>
    </>:<><small>{categoryLabel(current.category)}</small><h3>{current.name}</h3><p>{current.text}</p></>}
    <Gallery images={current.images} title={current.name||"Entry artwork"} editor={editor} change={change?images=>patch({images}):undefined}/>
    <h4>Connections · {connections.length}</h4>
    {connections.map(l=>{
     const other=entries.find(e=>e.id===(l.from===selected?l.to:l.from))
     if(!other)return null
     return <div className="lore-line" key={other.id}>
      <button type="button" onClick={()=>{setFilter("");search("");open(other.id)}}>{other.name||"Untitled entry"} ↗</button>
      <span>{l.label}</span>
      {change&&<button className="world-delete" type="button" onClick={()=>change({...lore,links:links.filter(v=>v!==l)})}>Unlink</button>}
     </div>
    })}
    {change&&<>
     {available.length>0?<><select aria-label="Connect to another entry" value={destination} onChange={e=>target(e.target.value)}>
       <option value="">Choose another entry</option>
       {available.map(e=><option key={e.id} value={e.id}>{e.name||"Untitled entry"} · {categoryLabel(e.category)}</option>)}
      </select>
      <input aria-label="Connection label" placeholder="Shared connection, e.g. Trade route" maxLength={120} value={relation} onChange={e=>describe(e.target.value)}/>
      <button className="alter-primary" type="button" disabled={!destination} onClick={()=>{
       if(!available.some(e=>e.id===destination))return
       change({...lore,links:[...links,{from:selected,to:destination,label:relation.trim()}]});target("");describe("")
      }}>Link entries</button></>:entries.length<2&&<p>Add another entry to connect them.</p>}
     <div className="lore-line"><button type="button" onClick={()=>open("")}>Done editing entry</button>
      <button className="world-delete" type="button" onClick={()=>{
       if(confirm("Delete this lore entry and its connections? Other entries will stay intact.")){change(removeEntry(lore,selected));open("")}
      }}>Delete entry</button></div>
     <small>Save the world to sync your changes.</small>
    </>}
   </article>:<p>{change?"Choose an entry to edit or add a new one.":"Select an entry to read its lore and explore connections."}</p>}
  </div>
 </section>
}
