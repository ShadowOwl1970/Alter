import {useRef,useState} from 'react'
import {clamp,counters,kitKey,parseKit,type Item,type Kit} from './profileKit'
import type {Character} from './creativeModel'

function Counter({item,change}:{item:Item;change:(v:number)=>void}){
 const {label,value,max}=item
 return <div className="alt-counter">
 <strong>{label}</strong>
 <div className="alt-row"><button type="button" aria-label={'Decrease '+label} disabled={value<=0} onClick={()=>change(clamp(value-1,max))}>−</button>
 <output aria-label={label+' value'}>{value} / {max}</output>
 <button type="button" aria-label={'Increase '+label} disabled={value>=max} onClick={()=>change(clamp(value+1,max))}>+</button></div>
 <progress value={clamp(value,max)} max={max} aria-label={label}/>
 </div>
}
export default function ProfileTools({character,characters,onSave,navigate,busy}:{character:Character;characters:Character[];onSave:(c:Character)=>boolean;navigate:(id:string)=>void;busy:boolean}){
 const modal=useRef<HTMLDialogElement>(null)
 const [fields,set]=useState(character.fields)
 const [entry,write]=useState('')
 const [label,name]=useState('')
 const [max,limit]=useState('10')
 const [target,choose]=useState('')
 const [relation,describe]=useState('')
 const [tab,select]=useState('Trackers')
 const [error,report]=useState('')
 const kit=parseKit(fields)
 if(!kit)return <p>Profile tools could not read this record. Its data has been preserved.</p>
 const inventory=fields.__guidedStarter==='dnd'?'dnd:Inventory':'__profileInventory'
 const linked=characters.filter(c=>c.id!==character.id&&!kit.links.some(l=>l.id===c.id))
 const dirty=fields!==character.fields||!!entry||!!label||!!relation||!!target
 function patch(k:Kit){set({...fields,[kitKey]:JSON.stringify(k)})}
 function discard(){return !dirty||window.confirm('Discard unsaved profile changes?')}
 function leave(){if(discard())modal.current?.close()}
 function open(){set(character.fields);write('');name('');limit('10');choose('');describe('');report('');select('Trackers');modal.current?.showModal()}
 const builtins=counters(fields)
 return <>
 <button type="button" className="settings-option alt-open" onClick={open} disabled={busy}>Profile tools</button>
 <dialog className="alt-tools" ref={modal} onCancel={e=>{e.preventDefault();leave()}} aria-label="Profile tools">
 <div className="alt-row"><h2>{character.fields.name} · Profile tools</h2><button type="button" aria-label="Close profile tools" onClick={leave}>×</button></div>
 <nav className="alt-row" aria-label="Profile tools pages">{['Trackers','Journal','Inventory','Connections'].map(t=><button key={t} type="button" aria-pressed={tab===t} onClick={()=>{select(t);report('')}}>{t}</button>)}</nav>
 {tab==='Trackers'&&<>
 {fields.__guidedStarter==='dnd'&&!builtins.some(x=>x.id==='dnd:Current HP')&&<p>Set maximum HP in Combat to enable hit point tracking.</p>}
 {builtins.map(x=><Counter item={x} key={x.id} change={v=>set({...fields,[x.id]:String(v)})}/>)}
 {kit.resources.map(x=><div key={x.id}><Counter item={x} change={v=>patch({...kit,resources:kit.resources.map(r=>r.id===x.id?{...r,value:v}:r)})}/>
 <button type="button" onClick={()=>{if(confirm('Remove '+x.label+'?'))patch({...kit,resources:kit.resources.filter(r=>r.id!==x.id)})}}>Remove {x.label}</button></div>)}
 <h3>New resource</h3><div className="alt-row"><label>Resource name<input value={label} onChange={e=>name(e.target.value)} maxLength={64} placeholder="Mana, energy, luck…"/></label>
 <label>Capacity<input type="number" min="1" max="99999" value={max} onChange={e=>limit(e.target.value)}/></label></div>
 <button type="button" disabled={!label.trim()||!Number.isInteger(+max)||+max<1||+max>99999} onClick={()=>{patch({...kit,resources:[...kit.resources,{label:label.trim(),id:crypto.randomUUID(),max:+max,value:+max}]});name('');limit('10');report('')}}>Add tracker</button>
 </>}
 {tab==='Journal'&&<>
 <label>New journal entry<textarea value={entry} onChange={e=>write(e.target.value)} rows={4}/></label>
 <button type="button" disabled={!entry.trim()} onClick={()=>{patch({...kit,notes:[{id:crypto.randomUUID(),date:new Date().toISOString(),body:entry.trim()},...kit.notes]});write('');report('')}}>Add entry</button>
 {kit.notes.map(x=><details key={x.id} open><summary>{new Date(x.date).toLocaleString()}</summary><p style={{whiteSpace:'pre-wrap'}}>{x.body}</p><button type="button" onClick={()=>{if(confirm('Delete this entry?'))patch({...kit,notes:kit.notes.filter(r=>r.id!==x.id)})}}>Delete entry</button></details>)}
 </>}
 {tab==='Inventory'&&<label>Inventory notes<textarea rows={10} value={String(fields[inventory]||'')} onChange={e=>set({...fields,[inventory]:e.target.value})}/></label>}
 {tab==='Connections'&&<>
 {kit.links.map(x=>{const c=characters.find(c=>c.id===x.id);return <div className="alt-row" key={x.id}><button type="button" disabled={!c} onClick={()=>{if(discard()){modal.current?.close();navigate(x.id)}}}>{c?c.fields.name:'Character unavailable'}</button><span>{x.label}</span><button type="button" onClick={()=>patch({...kit,links:kit.links.filter(r=>r.id!==x.id)})}>Unlink</button></div>})}
 {linked.length?<><label>Link another character<select value={target} onChange={e=>choose(e.target.value)}><option value="">Choose a character</option>{linked.map(c=><option key={c.id} value={c.id}>{c.fields.name}</option>)}</select></label><label>Relationship<input value={relation} onChange={e=>describe(e.target.value)} placeholder="Mentor, sibling, rival…"/></label>
 <button type="button" disabled={!target||!relation.trim()} onClick={()=>{patch({...kit,links:[...kit.links,{id:target,label:relation.trim()}]});choose('');describe('');report('')}}>Add link</button></>:<p>No more characters available to link.</p>}
 </>}
 {error&&<p role="alert">{error}</p>}
 <footer className="alt-row"><span>{dirty?'Unsaved changes':'Up to date'}</span>
 <button type="button" disabled={busy||!dirty} onClick={()=>{
 if(label||entry||target||relation){report('Add or clear unfinished inputs in Trackers, Journal or Connections first.');return}
 if(onSave({...character,fields}))modal.current?.close();else report('Could not save. Check local storage or finish your existing draft first.')
 }}>Save profile changes</button></footer></dialog></>
}
