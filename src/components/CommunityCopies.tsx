import StudioTemplatePreview from "./StudioTemplatePreview"
import {useEffect,useState} from "react"
import {showcase,problem} from "./showcaseApi"
import type {Post} from "./showcaseModel"
import type {Character} from "./creativeModel"
import type {World} from "./worldModel"
import {savedCharacter,characterCopy,fillCharacter,worldCopy} from "./communityCopy"
import Article from "./ShowcaseArticle"
import "./showcase.css"

type Props={kind:"character";start:(c:Character)=>void}|{kind:"world";start:(w:World)=>void}
type Card=Pick<Post,"id"|"title"|"byline"|"thumbnail">
export default function CommunityCopies(props:Props){
 const [cards,list]=useState<Card[]>([])
 const [offset,page]=useState(0)
 const [reload,refresh]=useState(0)
 const [busy,wait]=useState(true)
 const [message,report]=useState("")
 const [example,view]=useState<Post>()
 const [form,edit]=useState<ReturnType<typeof characterCopy>>()
 const [answers,set]=useState<Record<string,string>>({})
 const kind=props.kind
 useEffect(()=>{
  let active=true
  showcase<Card[]>("templates",{kind,offset}).then(items=>{if(active)list(items)})
   .catch(e=>{if(active)report(problem(e))}).finally(()=>{if(active)wait(false)})
  return ()=>{active=false}
 },[kind,offset,reload])
 function load(n:number){report("");wait(true);page(n);refresh(x=>x+1)}
 async function open(id:string,copy=false){
  wait(true);report("")
  try{
   const post=await showcase<Post>("template",{id})
   if(!copy)view(props.kind==="character"?savedCharacter(post):post)
   else if(props.kind==="world")props.start(worldCopy(post))
   else{
    const copy=characterCopy(post)
    if(copy.draft.fields.__guidedStarter==="dnd")props.start(copy.draft)
    else{set({});edit(copy)}
   }
  }catch(e){report(problem(e))}finally{wait(false)}
 }
 async function remove(card:Card){
  if(!confirm("Are you sure you want to delete “"+card.title+"” from your saved templates? Your creations will stay."))return
  wait(true)
  try{await showcase("delete_template",{id:card.id});load(cards.length===1?Math.max(0,offset-12):offset)}
  catch(e){report(problem(e));wait(false)}
 }
 if(form&&props.kind==="character")return <form className="sc sc-copy" onSubmit={e=>{e.preventDefault();if(answers.name?.trim())props.start(fillCharacter(form,answers))}}>
  <h3>Copy character template</h3>
  {form.prompts.map(q=><label key={q.key}>{q.page&&q.page+" · "}{q.label}
    <textarea required={q.key==="name"} rows={q.key==="name"?1:2} value={answers[q.key]||""} onChange={e=>set({...answers,[q.key]:e.target.value})}/>
  </label>)}
  <div className="sc-tools"><button className="sc-main" disabled={!answers.name?.trim()}>Continue to Studio</button><button type="button" onClick={()=>edit(undefined)}>Cancel</button></div>
 </form>
 if(example)return <section className="sc"><button onClick={()=>view(undefined)}>← Saved templates</button><Article post={example}/></section>
 if(busy)return <p role="status">Loading saved Showcase templates…</p>
 if(message)return <section className="sc"><p role="alert">{message}</p><button onClick={()=>load(offset)}>Retry</button></section>
 if(!cards.length&&!offset)return null
 return <section className="sc sc-saved"><h3>Saved from Showcase</h3>
  <div className="studio-grid">{cards.slice(0,12).map(c=>
   <StudioTemplatePreview key={c.id} title={c.title} meta={"By "+c.byline}
    preview={c.thumbnail&&<img alt="" loading="lazy" src={c.thumbnail}/>}
    open={()=>open(c.id)} copy={()=>open(c.id,true)} remove={()=>remove(c)}/>
  )}</div>
  <div className="sc-tools">{offset>0&&<button onClick={()=>load(offset-12)}>Previous</button>}{cards.length>12&&<button onClick={()=>load(offset+12)}>Next</button>}</div>
 </section>
}
