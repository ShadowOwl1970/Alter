import {noteChange,watchLibrary} from "./templateSync"
import {useState,useEffect} from 'react'
import type {BlockStyle} from './creativeModel'
type Saved={label:string;kind:string;style:BlockStyle}
export default function ReusableBlocks({owner,selected,kind,appearance,add}:{owner:string;selected:string;kind:string;appearance:BlockStyle;add:(label:string,kind:string,content:string,st:BlockStyle)=>void}){
 const key='alter-blocks-v1:'+owner
 const [blocks,set]=useState<Saved[]>(()=>{try{const rows=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(rows)?rows.filter(x=>x?.label&&x?.kind&&x?.style):[]}catch{return []}})
 useEffect(()=>watchLibrary(key,()=>set(JSON.parse(localStorage.getItem(key)||"[]"))),[key])
 const [label,name]=useState('')
 const [error,report]=useState('')
 function save(next:Saved[]){
 try{localStorage.setItem(key,JSON.stringify(next));set(next);noteChange(owner,"block",blocks,next);name('');report('')}catch{report('Could not save on this device.')}
 }
 function snapshot(){
 const style={...appearance}
 delete style.x;delete style.y;delete style.z
 if(blocks.some(b=>b.label===label.trim())){report('Use another block name.');return}
 save([...blocks,{label:label.trim(),kind,style}])
 }
 return <section className="alt-stamps"><h3>Reusable blocks</h3>
 <small>Save the selected block’s style to your account. Text and images stay with the original character.</small>
 <input aria-label="Block preset name" placeholder="Block preset name" value={label} onChange={e=>name(e.target.value)}/>
 <button type="button" disabled={!owner||!selected||!label.trim()} onClick={snapshot}>Save block style</button>
 {error&&<p role="alert">{error}</p>}
 {blocks.map(b=><div className="alt-row" key={b.label}><button type="button" onClick={()=>add(b.label,b.kind,b.kind==='Module'?'[{"label":"Trait","value":50}]':b.kind==='Collection'?'[{"label":"Item","detail":"Details","color":"#9272bc"}]':'',b.style)}>Insert {b.label}</button><button type="button" aria-label={'Remove '+b.label} onClick={()=>save(blocks.filter(x=>x!==b))}>×</button></div>)}
 </section>
}
