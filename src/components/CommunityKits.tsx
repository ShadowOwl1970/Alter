import {useState} from 'react'
import {decode,type Template,type Prompt} from './questionnaire'
const make=(name:string,groups:Record<string,string[]>):Template=>({name,sections:Object.entries(groups).map(([name,labels])=>({name,prompts:labels.map((label,i):Prompt=>({label,format:i===0?'Short text':'Long text',required:i===0,options:''}))}))})
const packs=[
 make('World application',{'Role in the world':['Faction','Why are you here?','Goals and motivations'],History:['Place of origin','Background','Important connections'],'Writer preferences':['Availability','Boundaries','Preferred story hooks']}),
 make('Character interview',{'First impressions':['Nickname','What do strangers notice?','What do you hide?'],Memories:['Childhood home','A defining moment','A regret'],Bonds:['Closest ally','Who do you miss?']}),
 make('Story partner introduction',{Concept:['Genre','Short pitch','Character dynamics'],Collaboration:['Writing style','Reply pace','Boundaries']})
]
export default function CommunityKits({items,edit,start}:{items:Template[];edit:(t:Template)=>void;start:(t:Template)=>void}){
 const [chosen,set]=useState(packs[0]);const [message,report]=useState('')
 async function copy(){
 try{const raw=JSON.stringify(chosen)
 if(!decode(raw))throw new Error()
 await navigator.clipboard.writeText(raw);report('Template copied without answers. Send it to another writer to import.')}
 catch{report('Clipboard unavailable. Use JSON export instead.')}}
 return <details className="alt-kits"><summary>Starter questionnaires and sharing</summary>
 <p>Pick a starter or a saved questionnaire. Only the prompts and choices are shared. Review the text before sending it.</p>
 <label>Preview template<select value={[...packs,...items].indexOf(chosen)} onChange={e=>{set([...packs,...items][+e.target.value]);report('')}}>
 {[...packs,...items].map((t,i)=><option key={i} value={i}>{i<packs.length?'Starter':'Saved'} · {t.name}</option>)}</select></label>
 {chosen.sections.map(g=><details key={g.name}><summary>{g.name} · {g.prompts.length}</summary>{g.prompts.map(q=><p key={q.label}>{q.label}{q.required?' *':''} · {q.format}{q.options?' · '+q.options:''}</p>)}</details>)}
 <div className="qb-row"><button type="button" onClick={()=>start(chosen)}>Start character</button><button type="button" onClick={()=>edit({...chosen,name:chosen.name+' copy'})}>Customize a copy</button><button type="button" onClick={copy}>Copy sharing code</button></div>
 <label>Paste a shared template<textarea rows={3} id="alt-paste"/></label>
 <button type="button" onClick={()=>{const t=decode((document.getElementById('alt-paste') as HTMLTextAreaElement).value);if(!t)return report('Invalid template. Paste the entire Alter template.');edit(t)}}>Review import</button>
 <p role="status">{message}</p></details>
}
