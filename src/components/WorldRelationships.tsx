import type {Bond} from "./worldOrganization"

export default function WorldRelationships({cast,bonds=[],names,change}:{cast:string[];bonds?:Bond[];names:Map<string,string>;change?:(next:Bond[])=>void}){
 const name=(id:string)=>names.get(id)||"Unavailable character"
 if(!change&&!bonds.length)return null
 return <section className="world-bonds">
  <h3>Character relationships · {bonds.length}</h3>
  {change&&<small>{cast.length<2?"Link at least two characters to add a relationship.":"Relationships belong to this world. The same characters can have different roles in another world."}</small>}
  {bonds.map(b=>{
   function update(patch:Partial<Bond>){
    change?.(bonds.map(v=>v.id===b.id?{...b,...patch}:v))
   }
   return change?<fieldset key={b.id}>
    <legend>{name(b.from)} &amp; {name(b.to)}</legend>
    <div className="world-pair">
     <label>First character<select value={b.from} onChange={e=>update({from:e.target.value})}>{cast.map(id=><option key={id} disabled={id===b.to} value={id}>{name(id)}</option>)}</select></label>
     <label>Second character<select value={b.to} onChange={e=>update({to:e.target.value})}>{cast.map(id=><option key={id} disabled={id===b.from} value={id}>{name(id)}</option>)}</select></label>
     <label>{name(b.from)}’s role<input required placeholder="Mentor, sibling, rival…" value={b.label} onChange={e=>update({label:e.target.value})}/></label>
     <label>{name(b.to)}’s role<input placeholder={b.label||"Same role"} value={b.reverse} onChange={e=>update({reverse:e.target.value})}/></label>
    </div>
    <label>Relationship notes<textarea rows={2} value={b.notes} onChange={e=>update({notes:e.target.value})}/></label>
    <div className="world-actions">
     <button type="button" onClick={()=>update({from:b.to,to:b.from})}>Swap characters</button>
     <button className="world-delete" type="button" onClick={()=>{if(confirm("Remove this relationship? Both characters will remain linked."))change(bonds.filter(v=>v.id!==b.id))}}>Remove relationship</button>
    </div>
   </fieldset>:<article className="world-bond" key={b.id}>
    <div className="world-pair"><div><strong>{name(b.from)}</strong><small>{b.label}</small></div><div><strong>{name(b.to)}</strong><small>{b.reverse||b.label}</small></div></div>
    {b.notes&&<p>{b.notes}</p>}
   </article>
  })}
  {change&&cast.length>=2&&<button className="alter-primary" type="button" onClick={()=>change([...bonds,{id:crypto.randomUUID(),from:cast[0],to:cast[1],label:"",reverse:"",notes:""}])}>+ Add relationship</button>}
 </section>
}
